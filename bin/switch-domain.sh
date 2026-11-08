#!/usr/bin/env bash
# =============================================================================
# switch-domain.sh — switch the running fzlbpms stack between local
# development (fzlbpms.local) and production (fzlbpms.com.br).
#
# Both environments require HTTPS:
#   - In local development, HTTPS is enforced by Moodle OAuth2 and Keycloak SSO.
#     Certificates are generated via mkcert and trusted local root CA.
#   - In production, public SSL/TLS certificates protect fzlbpms.com.br.
#
# fzlbpmsadmin-web itself is domain-agnostic (the SPA derives its Keycloak
# issuer from window.location.origin). What can't be dynamic:
#
#   - Keycloak's own KC_HOSTNAME must be a single fixed value: every URL it
#     generates (login page, discovery document, token endpoint) needs to be
#     consistent for both browser-redirect flows AND direct container-to-
#     container calls (Moodle/Flowable call Keycloak's endpoints directly,
#     with no browser Host header to key off of) — see the KC_HOSTNAME
#     comment in docker-compose.yml.
#   - Moodle's $CFG->wwwroot and its OAuth2 issuer baseurl are single fixed
#     values by Moodle's own architecture (config.php, not per-request).
#   - Flowable UI's OIDC issuer URI is read once at JVM boot.
#
# This script updates .env, patches Moodle's already-installed config.php,
# and restarts/re-runs exactly the services that need it. Safe to re-run.
#
# Usage:
#   bin/switch-domain.sh fzlbpms.local
#   bin/switch-domain.sh fzlbpms.com.br
#   bin/switch-domain.sh -h | --help
# =============================================================================
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

log() { echo "[switch-domain] $*"; }

show_help() {
    cat << 'EOF'
Usage:
  bin/switch-domain.sh <environment_or_domain>
  bin/switch-domain.sh -h | --help

Description:
  Configures the running fzlbpms stack for either the local development
  environment (fzlbpms.local) or production (fzlbpms.com.br).

  Both environments strictly operate over HTTPS:
  - In local development, HTTPS is mandatory for Keycloak SSO and Moodle OAuth2
    token validation (plain http://localhost is rejected by Moodle).
    Local TLS certificates are provided via mkcert and trusted local root CA.
  - In production, HTTPS is provided via public domain certificates.

Actions performed by this script:
  1. Validates the environment / domain parameter.
  2. For 'fzlbpms.local', ensures /etc/hosts maps 127.0.0.1 to fzlbpms.local.
  3. Updates .env variables (FZL_PUBLIC_HOSTNAME, FZL_PUBLIC_PROTO,
     MOODLE_WWWROOT, MOODLE_WS_URL, FZL_OAUTH2_COOKIE_SECURE).
  4. Patches Moodle's installed config.php ($CFG->wwwroot) inside fzl-php8.5-fpm/8.3.
  5. Restarts fzl-keycloak to apply the updated KC_HOSTNAME.
  6. Re-registers SSO redirect URIs for clients (moodle, flowable,
     fzlbpmsadmin-web, theia) via Keycloak's Admin REST API.
  7. Restarts fzl-flowable-ui with the new OIDC issuer URI.
  8. Recreates fzl-oauth2-proxy with the new issuer and cookie settings.
  9. Re-runs moodle-oauth2-configurator to bind Moodle to Keycloak.
 10. Cloudflare tunnel (fzl-cloudflared): stopped for 'fzlbpms.local',
     started for 'fzlbpms.com.br'. Switch to fzlbpms.com.br ONLY on the
     production server — a second machine running the same tunnel gets
     public visitors split between it and production.

Accepted Parameters:
  fzlbpms.local        Configure stack for local development (https://fzlbpms.local)
                       Aliases: 'local', 'dev'
  fzlbpms.com.br       Configure stack for production (https://fzlbpms.com.br)
                       Aliases: 'prod', 'production'
  -h, --help           Show this help message and exit

Examples:
  ./bin/switch-domain.sh fzlbpms.local
  ./bin/switch-domain.sh fzlbpms.com.br
EOF
}

# Handle help flags before checking environment or files
if [ $# -eq 0 ]; then
    echo "[switch-domain] ERROR: Target domain or environment parameter is required." >&2
    echo "[switch-domain] Accepted parameters: 'fzlbpms.local' or 'fzlbpms.com.br'." >&2
    echo "[switch-domain] Run '$0 --help' for details." >&2
    exit 1
fi

case "${1}" in
    -h|--help|help)
        show_help
        exit 0
        ;;
    fzlbpms.local|local|dev|development)
        DOMAIN="fzlbpms.local"
        ;;
    fzlbpms.com.br|prod|production)
        DOMAIN="fzlbpms.com.br"
        ;;
    localhost|127.0.0.1)
        echo "[switch-domain] ERROR: '$1' is not accepted." >&2
        echo "[switch-domain] The fzlbpms stack strictly requires HTTPS for Keycloak SSO and Moodle OAuth2." >&2
        echo "[switch-domain] Please use 'fzlbpms.local' for local development." >&2
        echo "[switch-domain] Run '$0 --help' for details." >&2
        exit 1
        ;;
    *)
        echo "[switch-domain] ERROR: Invalid option '${1}'." >&2
        echo "[switch-domain] This script only accepts 'fzlbpms.local' (development) or 'fzlbpms.com.br' (production)." >&2
        echo "[switch-domain] Run '$0 --help' for details." >&2
        exit 1
        ;;
esac

ENV_FILE=".env"
CONFIG_PHP="src-projects/var_www/html/moodle/config.php"

if [ ! -f "$ENV_FILE" ]; then
    echo "[switch-domain] ERROR — ${ENV_FILE} not found. Copy .env.template to .env first." >&2
    exit 1
fi

ensure_etc_hosts() {
    local host="$1"
    if ! grep -qE "^\s*127\.0\.0\.1\s+.*(^|\s)${host}(\s|$)" /etc/hosts 2>/dev/null; then
        log "/etc/hosts does not have '${host}'. Adding entry..."
        if [ -w /etc/hosts ]; then
            echo "127.0.0.1  ${host}" >> /etc/hosts
            log "Added '127.0.0.1  ${host}' to /etc/hosts."
        elif command -v sudo >/dev/null 2>&1; then
            echo "127.0.0.1  ${host}" | sudo tee -a /etc/hosts >/dev/null
            log "Added '127.0.0.1  ${host}' to /etc/hosts via sudo."
        else
            log "WARNING — Cannot write to /etc/hosts (need root/sudo). Please add manually: 127.0.0.1 ${host}"
        fi
    fi
}

sync_mkcert_ca() {
    if command -v mkcert >/dev/null 2>&1; then
        local caroot
        caroot="$(mkcert -CAROOT 2>/dev/null || true)"
        if [ -n "$caroot" ] && [ -f "${caroot}/rootCA.pem" ]; then
            log "Syncing host mkcert root CA (${caroot}/rootCA.pem) into container cert stores..."
            for target in \
                "containers/fzl-php8.3-fpm/certs/mkcert-ca.crt" \
                "containers/fzl-php8.5-fpm/certs/mkcert-ca.crt" \
                "containers/fzl-flowable-ui/certs/mkcert-ca.pem" \
                "containers/fzl-karaf-camel-integration/certs/mkcert-ca.pem" \
                "containers/fzl-oauth2-proxy/certs/mkcert-ca.crt" \
                "containers/fzl-theia/certs/mkcert-ca.crt"; do
                mkdir -p "$(dirname "$target")"
                cp -f "${caroot}/rootCA.pem" "$target"
            done
        fi
    fi
}

if [ "$DOMAIN" = "fzlbpms.local" ]; then
    ensure_etc_hosts "$DOMAIN"
    sync_mkcert_ca
else
    ensure_etc_hosts "$DOMAIN"
fi

# Both fzlbpms.local and fzlbpms.com.br strictly use HTTPS.
# Local development uses local trusted certificates (mkcert), and production uses public TLS.
# HTTPS is mandatory for Moodle's OAuth2 issuer validation and Keycloak SSO cookies.
PROTO="https"
COOKIE_SECURE="true"
NEW_WWWROOT="${PROTO}://${DOMAIN}/moodle"
NEW_WS_URL="${PROTO}://${DOMAIN}/moodle/webservice/rest/server.php"

log "Domain: ${DOMAIN}  (proto: ${PROTO})"

log "Updating FZL_PUBLIC_HOSTNAME / FZL_PUBLIC_PROTO / MOODLE_WWWROOT / MOODLE_WS_URL / FZL_OAUTH2_COOKIE_SECURE in ${ENV_FILE}..."
sed -i \
    -e "s#^FZL_PUBLIC_HOSTNAME=.*#FZL_PUBLIC_HOSTNAME=${DOMAIN}#" \
    -e "s#^FZL_PUBLIC_PROTO=.*#FZL_PUBLIC_PROTO=${PROTO}#" \
    -e "s#^MOODLE_WWWROOT=.*#MOODLE_WWWROOT=${NEW_WWWROOT}#" \
    -e "s#^MOODLE_WS_URL=.*#MOODLE_WS_URL=${NEW_WS_URL}#" \
    -e "s#^FZL_OAUTH2_COOKIE_SECURE=.*#FZL_OAUTH2_COOKIE_SECURE=${COOKIE_SECURE}#" \
    "$ENV_FILE"

if [ -f "$CONFIG_PHP" ]; then
    # config.php is owned by www-data (uid 33, written by moodle-installer) —
    # the host user can't write it directly, so edit it from inside the running
    # PHP-FPM container, which shares the bind mount and runs as root.
    log "Patching Moodle's installed config.php wwwroot -> ${NEW_WWWROOT}..."
    PATCHED_CONFIG=0
    for php_svc in fzl-php8.5-fpm fzl-php8.3-fpm; do
        if [ -n "$(docker ps -q -f name="^${php_svc}$" 2>/dev/null || true)" ]; then
            if docker compose exec -T "$php_svc" sed -i \
                "s#^\(\\\$CFG->wwwroot *= *\)'.*';#\1'${NEW_WWWROOT}';#" \
                /var/www/html/moodle/config.php 2>/dev/null; then
                PATCHED_CONFIG=1
                break
            fi
        fi
    done
    if [ "$PATCHED_CONFIG" != "1" ]; then
        log "WARNING — couldn't patch config.php (is fzl-php8.5-fpm or fzl-php8.3-fpm running?). Run this script again once it's up."
    fi
else
    log "Moodle not installed yet (no ${CONFIG_PHP}) — wwwroot will be set correctly on first install."
fi

log "Restarting fzl-keycloak (picks up the new KC_HOSTNAME)..."
docker compose up -d fzl-keycloak

# --- Re-register the SSO clients' redirect URIs for the new domain ----------
# The Camel bootstrap (keycloak-admin-camel-context.xml) only CREATES these
# clients when missing — it never updates an existing one, so after a domain
# switch Keycloak still holds the old hostname's redirect URIs and every
# login dies with "Invalid parameter: redirect_uri". Fix them directly
# through Keycloak's admin REST API. localhost entries are always kept so a
# LAN/dev session keeps working alongside the public domain.

env_get() { grep -E "^$1=" "$ENV_FILE" | head -1 | cut -d= -f2-; }

KC_PORT="$(env_get FZL_KEYCLOAK_PORT)"
KC_ADMIN_USER="$(env_get FZL_KEYCLOAK_ADMIN_USER)"
KC_ADMIN_PASS="$(env_get FZL_KEYCLOAK_ADMIN_PASSWORD)"
WEBAPP_CLIENT="$(env_get FZL_WEBAPP_CLIENT_ID)"
MOODLE_CLIENT="$(env_get FZL_MOODLE_CLIENT_ID)"
FLOWABLE_CLIENT="$(env_get FZL_FLOWABLE_CLIENT_ID)"
THEIA_CLIENT="$(env_get FZL_THEIA_CLIENT_ID)"
KC_BASE="http://localhost:${KC_PORT}/auth"

log "Waiting for Keycloak on ${KC_BASE}..."
KC_READY=""
for _ in $(seq 1 60); do
    if curl -sf "${KC_BASE}/realms/master/.well-known/openid-configuration" -o /dev/null; then
        KC_READY=1
        break
    fi
    sleep 2
done

update_client() {
    # $1 = clientId, $2 = JSON array of redirectUris, $3 = JSON array of webOrigins ('' = leave as-is)
    local client_id="$1" redirects_json="$2" origins_json="$3" uuid resp
    # Capture the body first: 'curl -sf' prints nothing on a non-2xx (e.g. the
    # realm doesn't exist yet), and feeding that empty string straight into
    # json.load() throws a raw traceback. Parse defensively instead.
    resp=$(curl -sf -H "Authorization: Bearer ${KC_TOKEN}" \
        "${KC_BASE}/admin/realms/fzlbpms/clients?clientId=${client_id}") || resp=""
    uuid=$(printf '%s' "$resp" | python3 -c '
import sys, json
try:
    l = json.load(sys.stdin)
    print(l[0]["id"] if l else "")
except Exception:
    print("")')
    if [ -z "$uuid" ]; then
        log "WARNING — Keycloak client '${client_id}' not found (Camel bootstrap not run yet?); skipping."
        return 0
    fi
    curl -sf -H "Authorization: Bearer ${KC_TOKEN}" "${KC_BASE}/admin/realms/fzlbpms/clients/${uuid}" \
        | REDIRECTS="$redirects_json" ORIGINS="$origins_json" python3 -c '
import json, os, sys
rep = json.load(sys.stdin)
rep["redirectUris"] = json.loads(os.environ["REDIRECTS"])
if os.environ["ORIGINS"]:
    rep["webOrigins"] = json.loads(os.environ["ORIGINS"])
print(json.dumps(rep))' \
        | curl -sf -X PUT -H "Authorization: Bearer ${KC_TOKEN}" \
            -H "Content-Type: application/json" -d @- \
            "${KC_BASE}/admin/realms/fzlbpms/clients/${uuid}"
    log "Keycloak client '${client_id}' redirect URIs now include ${PROTO}://${DOMAIN}."
}

if [ -n "$KC_READY" ]; then
    KC_TOKEN=$(curl -sf -X POST "${KC_BASE}/realms/master/protocol/openid-connect/token" \
        -d grant_type=password -d client_id=admin-cli \
        --data-urlencode "username=${KC_ADMIN_USER}" \
        --data-urlencode "password=${KC_ADMIN_PASS}" \
        | python3 -c 'import sys,json;print(json.load(sys.stdin).get("access_token",""))') || KC_TOKEN=""
    # The realm is provisioned separately (by fzl-karaf-camel-integration), so
    # it may not exist when this runs. Probe it before touching clients: a
    # missing realm otherwise made every update_client below fail deep inside
    # a python json.load() with a raw traceback.
    if [ -n "$KC_TOKEN" ]; then
        REALM_CODE=$(curl -s -o /dev/null -w '%{http_code}' \
            -H "Authorization: Bearer ${KC_TOKEN}" "${KC_BASE}/admin/realms/fzlbpms")
    else
        REALM_CODE="no-token"
    fi
    if [ -z "$KC_TOKEN" ]; then
        log "WARNING — couldn't get a Keycloak admin token; redirect URIs NOT updated. Re-run this script once Keycloak is healthy."
    elif [ "$REALM_CODE" != "200" ]; then
        log "WARNING — the 'fzlbpms' realm does not exist yet (HTTP ${REALM_CODE}); redirect URIs NOT updated."
        log "          It is provisioned by fzl-karaf-camel-integration (the [KC-SETUP]"
        log "          route, ~40s after Karaf boots). Confirm that container is healthy"
        log "          and its blueprint deployed, then re-run this script."
    else
        update_client "$MOODLE_CLIENT" \
            "[\"${PROTO}://${DOMAIN}/moodle/admin/oauth2callback.php\",\"https://fzlbpms.local/moodle/admin/oauth2callback.php\",\"http://localhost/moodle/admin/oauth2callback.php\"]" \
            "[\"${PROTO}://${DOMAIN}\",\"https://fzlbpms.local\",\"http://localhost\",\"+\"]"
        update_client "$FLOWABLE_CLIENT" \
            "[\"${PROTO}://${DOMAIN}/flowable-ui/*\",\"https://fzlbpms.local/flowable-ui/*\",\"http://localhost/flowable-ui/*\",\"http://localhost:8080/flowable-ui/*\"]" \
            "[\"${PROTO}://${DOMAIN}\",\"https://fzlbpms.local\",\"http://localhost\",\"http://localhost:8080\",\"+\"]"
        update_client "$WEBAPP_CLIENT" \
            "[\"${PROTO}://${DOMAIN}/fzlbpmsadmin/*\",\"https://fzlbpms.local/fzlbpmsadmin/*\",\"http://localhost/fzlbpmsadmin/*\",\"http://localhost:4200/*\"]" \
            "[\"${PROTO}://${DOMAIN}\",\"https://fzlbpms.local\",\"http://localhost\",\"http://localhost:4200\",\"+\"]"
        # oauth2-proxy's callback, which gates the Theia IDE at /theia/.
        update_client "$THEIA_CLIENT" \
            "[\"${PROTO}://${DOMAIN}/oauth2/callback\",\"https://fzlbpms.local/oauth2/callback\",\"http://localhost/oauth2/callback\"]" \
            "[\"${PROTO}://${DOMAIN}\",\"https://fzlbpms.local\",\"http://localhost\",\"+\"]"
        update_client "fzl-chamadasonline" \
            "[\"https://wagnermarques.github.io/fzl-chamadasonline/*\",\"https://wagnermarques.github.io/fzl-chamadasonline\",\"http://localhost:5173/*\",\"${PROTO}://${DOMAIN}/*\",\"https://fzlbpms.local/*\"]" \
            "[\"${PROTO}://${DOMAIN}\",\"https://fzlbpms.local\",\"http://localhost:5173\",\"https://wagnermarques.github.io\",\"+\"]"
    fi
else
    log "WARNING — Keycloak never became ready; redirect URIs NOT updated. Re-run this script once it's up."
fi

log "Restarting fzl-flowable-ui (picks up the new OIDC issuer URI)..."
docker compose up -d fzl-flowable-ui

# The issuer URL, redirect URL and cookie-secure flag are all baked into this
# container's command line from .env, so it has to be recreated, not just
# restarted. Ignored if the ide stack isn't running.
log "Recreating fzl-oauth2-proxy (picks up the new issuer / cookie settings)..."
docker compose up -d fzl-oauth2-proxy 2>/dev/null \
    || log "  (fzl-oauth2-proxy not running — skipped.)"

# The public tunnel belongs to the production host only (bin/run-stack.sh
# applies the same rule on every start). A dev machine left running it
# shares https://fzlbpms.com.br's traffic with production.
#
# Must happen BEFORE the Moodle OAuth2 configurator below: that script's
# discover_endpoints() call fetches https://${DOMAIN}/.well-known/... over
# the PUBLIC internet (not the docker network), so for the production domain
# it can't succeed until the tunnel is actually proxying traffic to
# fzl-nginx. Doing it after left the configurator discovering against a
# domain nothing was serving yet, exhausting all retries and leaving
# Moodle's Keycloak issuer disabled (no SSO login button).
if [ "$DOMAIN" = "fzlbpms.local" ]; then
    if [ -n "$(docker ps -q -f name='^fzl-cloudflared$')" ]; then
        log "Stopping the Cloudflare tunnel (fzl-cloudflared) — development doesn't serve fzlbpms.com.br..."
        docker compose stop fzl-cloudflared
    fi
else
    log "Starting the Cloudflare tunnel (fzl-cloudflared) for https://${DOMAIN}..."
    log "  Do this ONLY on the production server: any other machine running this"
    log "  tunnel gets a share of the public visitors."
    docker compose up -d fzl-cloudflared
fi

log "Re-running the Moodle OAuth2 issuer configurator against the new domain..."
docker compose up moodle-oauth2-configurator

FZLBPMS_ADMIN_USER="$(env_get FZLBPMS_ADMIN_USERNAME)"
FZLBPMS_ADMIN_PASS="$(env_get FZLBPMS_ADMIN_PASSWORD)"
FLOWABLE_ADMIN_USER="$(env_get FZL_FLOWABLE_ADMIN_USERNAME)"
FLOWABLE_ADMIN_PASS="$(env_get FZL_FLOWABLE_ADMIN_PASSWORD)"
MOODLE_ADMIN_USER="$(env_get FZL_MOODLE_ADMIN_USERNAME)"
MOODLE_ADMIN_PASS="$(env_get FZL_MOODLE_ADMIN_PASSWORD)"

log "================================================================="
log "Stack is ready on: ${PROTO}://${DOMAIN}"
log "-----------------------------------------------------------------"
log "Apps & Portal (Realm: fzlbpms):"
log "  - Apps Home:  ${PROTO}://${DOMAIN}/fzlbpmsadmin"
log "  - Moodle:     ${PROTO}://${DOMAIN}/moodle"
log "  - Flowable:   ${PROTO}://${DOMAIN}/flowable-ui"
log "  Users:"
log "    * Stack Superadmin: ${FZLBPMS_ADMIN_USER} / ${FZLBPMS_ADMIN_PASS}"
log "    * Flowable Admin:   ${FLOWABLE_ADMIN_USER} / ${FLOWABLE_ADMIN_PASS}"
log "    * Moodle Admin:     ${MOODLE_ADMIN_USER} / ${MOODLE_ADMIN_PASS}"
log ""
log "Keycloak Master Administration (Realm: master):"
log "  - Master Console: ${PROTO}://${DOMAIN}/auth/admin/master/console/"
log "    * Master Admin: ${KC_ADMIN_USER} / ${KC_ADMIN_PASS}"
log "================================================================="
