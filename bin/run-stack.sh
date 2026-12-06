#!/bin/bash
# Starts a named subset of the docker compose services, as defined in
# run-stack.toml at the project root. See --help or run-stack.toml for usage.
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TOML_FILE="$PROJECT_DIR/run-stack.toml"
ENV_FILE="$PROJECT_DIR/.env"
ENV_TEMPLATE="$PROJECT_DIR/.env.template"

if [ ! -f "$TOML_FILE" ]; then
    echo "ERROR: $TOML_FILE not found" >&2
    exit 1
fi

show_help() {
    cat << 'EOF'
Usage:
  ./bin/run-stack.sh <domain> [stack ...] [options]
  ./bin/run-stack.sh --domain <domain> [stack ...] [options]
  ./bin/run-stack.sh --list
  ./bin/run-stack.sh --down [stack ...]

Starting a stack requires an explicit target domain so .env, Keycloak, Moodle,
Flowable, and the Cloudflare tunnel never silently start on the wrong host:
  fzlbpms.local    Local development over HTTPS (mkcert; Cloudflare tunnel off)
  fzlbpms.com.br   Production over HTTPS (Cloudflare tunnel enabled)

Options:
  -D, --domain <domain>   Target domain (also accepts local/dev or prod/production)
  -l, --list              Show defined stacks and their services
  -d, --down              Stop the services of the selected stack(s)
  -n, --dry-run           Print the resolved docker compose command only
  -b, --build             Build images before starting containers (default)
      --no-build          Start existing images without rebuilding
      --no-prompt         Skip post-start interactive install prompts
  -h, --help              Show this help message and exit

Examples:
  ./bin/run-stack.sh fzlbpms.local basic
  ./bin/run-stack.sh fzlbpms.com.br basic
  ./bin/run-stack.sh --domain fzlbpms.local bpm search
  ./bin/run-stack.sh --domain local basic --dry-run
  ./bin/run-stack.sh --list
  ./bin/run-stack.sh --down basic
EOF
}

MODE="up"
DRY_RUN=0
BUILD=1
NO_PROMPT=0
DOMAIN=""
STACKS=()

set_domain() {
    local raw="$1" allow_aliases="$2" normalized=""
    case "$raw" in
        fzlbpms.local)
            normalized="fzlbpms.local" ;;
        fzlbpms.com.br)
            normalized="fzlbpms.com.br" ;;
        local|dev|development)
            if [ "$allow_aliases" = "1" ]; then
                normalized="fzlbpms.local"
            else
                echo "ERROR: invalid domain '$raw' (use 'fzlbpms.local' or 'fzlbpms.com.br', or pass --domain $raw)." >&2
                exit 1
            fi ;;
        prod|production)
            if [ "$allow_aliases" = "1" ]; then
                normalized="fzlbpms.com.br"
            else
                echo "ERROR: invalid domain '$raw' (use 'fzlbpms.local' or 'fzlbpms.com.br', or pass --domain $raw)." >&2
                exit 1
            fi ;;
        localhost|127.0.0.1)
            echo "ERROR: '$raw' is not supported — fzlbpms requires HTTPS for Keycloak SSO and Moodle OAuth2." >&2
            echo "       Use 'fzlbpms.local' for local development or 'fzlbpms.com.br' for production." >&2
            exit 1 ;;
        *)
            echo "ERROR: unknown domain '$raw'. Accepted domains: 'fzlbpms.local' or 'fzlbpms.com.br'." >&2
            exit 1 ;;
    esac

    if [ -n "$DOMAIN" ] && [ "$DOMAIN" != "$normalized" ]; then
        echo "ERROR: conflicting domains specified ('$DOMAIN' and '$normalized')." >&2
        exit 1
    fi
    DOMAIN="$normalized"
}

while [ $# -gt 0 ]; do
    case "$1" in
        --list|-l)    MODE="list" ;;
        --down|-d)    MODE="down" ;;
        --dry-run|-n) DRY_RUN=1 ;;
        --build|-b)   BUILD=1 ;;
        --no-build)   BUILD=0 ;;
        --no-prompt)  NO_PROMPT=1 ;;
        --help|-h)
            show_help
            exit 0 ;;
        --domain|-D)
            if [ $# -lt 2 ]; then
                echo "ERROR: $1 requires a domain argument ('fzlbpms.local' or 'fzlbpms.com.br')." >&2
                exit 1
            fi
            set_domain "$2" 1
            shift ;;
        --domain=*)
            set_domain "${1#--domain=}" 1 ;;
        -*)
            echo "ERROR: unknown option: $1 (see --help)" >&2
            exit 1 ;;
        fzlbpms.local|fzlbpms.com.br)
            set_domain "$1" 0 ;;
        localhost|127.0.0.1)
            set_domain "$1" 0 ;;
        *)
            STACKS+=("$1") ;;
    esac
    shift
done

# Resolve stacks -> service list (python3 stdlib only; tomllib needs python >= 3.11)
resolve() {
    python3 - "$TOML_FILE" "$@" <<'PYEOF'
import sys, tomllib

toml_path, *wanted = sys.argv[1:]
with open(toml_path, "rb") as f:
    cfg = tomllib.load(f)
stacks = cfg.get("stacks", {})

if wanted == ["--list--"]:
    width = max(map(len, stacks), default=0)
    for name, st in stacks.items():
        print(f"{name:<{width}}  {st.get('description', '')}")
        deps = f" (+ {', '.join(st['includes'])})" if st.get("includes") else ""
        print(f"{'':<{width}}    -> {', '.join(st.get('services', [])) or '-'}{deps}")
    sys.exit(0)

if not wanted:
    if "default" not in cfg:
        sys.exit("ERROR: no stack given and no 'default' in run-stack.toml")
    wanted = [cfg["default"]]

services, seen = [], set()
def expand(name, trail):
    if name in trail:
        sys.exit(f"ERROR: circular 'includes' involving stack '{name}'")
    if name not in stacks:
        sys.exit(f"ERROR: unknown stack '{name}'. Available: {', '.join(stacks)}")
    for inc in stacks[name].get("includes", []):
        expand(inc, trail | {name})
    for svc in stacks[name].get("services", []):
        if svc not in seen:
            seen.add(svc)
            services.append(svc)

for name in wanted:
    expand(name, set())
print("\n".join(services))
PYEOF
}

if [ "$MODE" = "list" ]; then
    resolve "--list--"
    exit 0
fi

# Require an explicit target domain before creating/modifying .env when starting.
if [ "$MODE" = "up" ] && [ -z "$DOMAIN" ]; then
    CURRENT_DOMAIN="<not set (.env does not exist yet)>"
    if [ -f "$ENV_FILE" ]; then
        CURRENT_DOMAIN="$(grep -E '^FZL_PUBLIC_HOSTNAME=' "$ENV_FILE" | head -1 | cut -d= -f2- || true)"
        [ -n "$CURRENT_DOMAIN" ] || CURRENT_DOMAIN="<unset>"
    fi
    echo "ERROR: target domain is required when starting a stack (current .env FZL_PUBLIC_HOSTNAME=${CURRENT_DOMAIN})." >&2
    echo "" >&2
    echo "Specify 'fzlbpms.local' (local dev) or 'fzlbpms.com.br' (production):" >&2
    echo "  ./bin/run-stack.sh fzlbpms.local basic" >&2
    echo "  ./bin/run-stack.sh fzlbpms.com.br basic" >&2
    echo "  ./bin/run-stack.sh --domain fzlbpms.local basic" >&2
    echo "" >&2
    echo "Listing or stopping stacks does not require a domain:" >&2
    echo "  ./bin/run-stack.sh --list" >&2
    echo "  ./bin/run-stack.sh --down basic" >&2
    exit 1
fi

# A fresh clone has no .env — it is gitignored. Without it every compose command
# dies with "required variable FZL_NGINX_PORT_HTTP is missing a value", so seed
# it from the template instead of making each new clone fail first.
if [ ! -f "$ENV_FILE" ]; then
    if [ ! -f "$ENV_TEMPLATE" ]; then
        echo "ERROR: neither .env nor .env.template found in $PROJECT_DIR" >&2
        exit 1
    fi
    cp "$ENV_TEMPLATE" "$ENV_FILE"
    echo "NOTE: .env did not exist — created it from .env.template."
    echo "      Review domains, ports and secrets in $ENV_FILE before"
    echo "      exposing this stack outside your machine."
fi

env_get() {
    grep -E "^$1=" "$ENV_FILE" | head -1 | cut -d= -f2- || true
}

env_set() {
    local key="$1" val="$2"
    if grep -qE "^${key}=" "$ENV_FILE"; then
        sed -i "s#^${key}=.*#${key}=${val}#" "$ENV_FILE"
    else
        printf '%s=%s\n' "$key" "$val" >> "$ENV_FILE"
    fi
}

PREV_HOSTNAME="$(env_get FZL_PUBLIC_HOSTNAME)"
PREV_PROTO="$(env_get FZL_PUBLIC_PROTO)"
DOMAIN_CHANGED=0

if [ "$MODE" = "up" ]; then
    if [ "$DOMAIN" = "fzlbpms.local" ]; then
        echo "Target domain: https://fzlbpms.local (local development — Cloudflare tunnel disabled)"
    else
        echo "Target domain: https://fzlbpms.com.br (PRODUCTION — Cloudflare tunnel enabled)"
    fi

    if [ "$PREV_HOSTNAME" != "$DOMAIN" ] || [ "$PREV_PROTO" != "https" ]; then
        DOMAIN_CHANGED=1
    fi

    if [ "$DRY_RUN" != "1" ]; then
        env_set FZL_PUBLIC_HOSTNAME "$DOMAIN"
        env_set FZL_PUBLIC_PROTO "https"
        env_set MOODLE_WWWROOT "https://${DOMAIN}/moodle"
        env_set MOODLE_WS_URL "https://${DOMAIN}/moodle/webservice/rest/server.php"
        env_set FZL_OAUTH2_COOKIE_SECURE "true"
        if [ "$DOMAIN_CHANGED" = "1" ]; then
            echo "Updated .env domain: ${PREV_PROTO:-<unset>}://${PREV_HOSTNAME:-<unset>} -> https://${DOMAIN}"
        fi
    elif [ "$DOMAIN_CHANGED" = "1" ]; then
        echo "[dry-run] Would update .env domain: ${PREV_PROTO:-<unset>}://${PREV_HOSTNAME:-<unset>} -> https://${DOMAIN}"
    fi
fi

mapfile -t SERVICES < <(resolve "${STACKS[@]+"${STACKS[@]}"}")

has_service() {
    printf '%s\n' "${SERVICES[@]}" | grep -qx "$1"
}

# fzl-cloudflared (public Cloudflare Tunnel for fzlbpms.com.br) belongs to the
# production host only: only when the target domain is fzlbpms.com.br does it
# ride along with every stack — up whenever fzl-nginx is, down with it.
# Anywhere else (a dev machine on fzlbpms.local) it must stay off even if a
# stack lists it: two machines running the same tunnel get public visitors
# split between them, and dev would answer https://fzlbpms.com.br with dev
# data and dev passwords.
PUBLIC_HOSTNAME="$DOMAIN"
if [ "$MODE" = "down" ]; then
    PUBLIC_HOSTNAME="${DOMAIN:-$PREV_HOSTNAME}"
fi

STOP_TUNNEL=0
if [ "$PUBLIC_HOSTNAME" = "fzlbpms.com.br" ] || [ "$MODE" = "down" ]; then
    if ! has_service "fzl-cloudflared"; then
        SERVICES+=("fzl-cloudflared")
    fi
elif [ "$MODE" = "up" ]; then
    mapfile -t SERVICES < <(printf '%s\n' "${SERVICES[@]}" | grep -vx "fzl-cloudflared" || true)
    if [ "${#SERVICES[@]}" -eq 0 ] || [ -z "${SERVICES[0]}" ]; then
        echo "ERROR: target domain is ${DOMAIN} — the Cloudflare tunnel only runs on the" >&2
        echo "       production host (fzlbpms.com.br)." >&2
        exit 1
    fi
    if [ -n "$(docker ps -q -f name='^fzl-cloudflared$' 2>/dev/null || true)" ]; then
        STOP_TUNNEL=1
    fi
    echo "NOTE: Target domain is ${DOMAIN} — not starting the Cloudflare tunnel (fzl-cloudflared)."
fi

# Validate service names against docker-compose.yml before doing anything.
# 'docker compose config' also fails when .env is incomplete; capture its status
# so that surfaces as the real error instead of the misleading
# "service 'x' in run-stack.toml does not exist in docker-compose.yml".
if ! COMPOSE_OUTPUT="$(cd "$PROJECT_DIR" && docker compose config --services 2>&1)"; then
    echo "ERROR: 'docker compose config' failed — fix docker-compose.yml or .env first:" >&2
    echo "$COMPOSE_OUTPUT" >&2
    exit 1
fi
mapfile -t KNOWN <<< "$COMPOSE_OUTPUT"
for svc in "${SERVICES[@]}"; do
    if ! printf '%s\n' "${KNOWN[@]}" | grep -qx "$svc"; then
        echo "ERROR: service '$svc' in run-stack.toml does not exist in docker-compose.yml" >&2
        exit 1
    fi
done

if [ "$MODE" = "up" ] && has_service "fzl-nginx"; then
    APP_SERVER_CONF="$PROJECT_DIR/containers/fzl-nginx/nginx-shared/app-server.conf"
    if [ -f "$APP_SERVER_CONF" ]; then
        mapfile -t NGINX_PHP_UPSTREAMS < <(grep -vE '^\s*#' "$APP_SERVER_CONF" | grep -oE 'fzl-php[0-9.]+-fpm' | sort -u || true)
        for php_svc in "${NGINX_PHP_UPSTREAMS[@]}"; do
            if ! has_service "$php_svc"; then
                echo "ERROR: fzl-nginx proxies PHP/Moodle requests to '$php_svc' (containers/fzl-nginx/nginx-shared/app-server.conf)," >&2
                echo "       but '$php_svc' is not included in the selected stack (${SERVICES[*]})." >&2
                echo "       PHP and Moodle routes would answer 502 Bad Gateway. Add '$php_svc' to the stack in run-stack.toml." >&2
                exit 1
            fi
        done
    fi
fi

if [ "$MODE" = "up" ] && has_service "fzl-oauth2-proxy"; then
    COOKIE_SECRET="$(env_get FZL_OAUTH2_COOKIE_SECRET)"
    if ! COOKIE_SECRET="$COOKIE_SECRET" python3 - <<'PYEOF'
import base64, os, sys
val = os.environ.get("COOKIE_SECRET", "").strip()
if not val or "changeme" in val.lower():
    sys.exit(1)
if len(val.encode("utf-8")) in (16, 24, 32):
    sys.exit(0)
padded = val + "=" * (-len(val) % 4)
for alt in (None, b"-_"):
    try:
        if len(base64.b64decode(padded, altchars=alt, validate=True)) in (16, 24, 32):
            sys.exit(0)
    except Exception:
        pass
sys.exit(1)
PYEOF
    then
        if [ "$DRY_RUN" = "1" ]; then
            echo "WARNING (dry-run): FZL_OAUTH2_COOKIE_SECRET in .env is missing, a placeholder, or not 16/24/32 bytes — fzl-oauth2-proxy would crash-loop." >&2
        else
            echo "ERROR: FZL_OAUTH2_COOKIE_SECRET in .env is missing, still a placeholder, or does not decode to 16, 24, or 32 bytes." >&2
            echo "       fzl-oauth2-proxy will crash-loop without a valid key." >&2
            echo "       Fix automatically with: ansible-playbook -i ansible/inventory.ini ansible/setup-project.yml --tags secrets" >&2
            echo "       Or generate manually:   openssl rand -base64 32 | tr -- '+/' '-_'" >&2
            exit 1
        fi
    fi
fi

# fzl-gis owns a role in fzl-postgresql whose password lives only in .env.
# Generate it once (like the OAuth2 cookie secret) instead of shipping a
# shared default; the container re-syncs the role to this value on start.
if [ "$MODE" = "up" ] && has_service "fzl-gis"; then
    GIS_DB_PASS="$(env_get FZL_GIS_DB_PASS)"
    if [ -z "$GIS_DB_PASS" ] || [ "$GIS_DB_PASS" = "changeme" ]; then
        if [ "$DRY_RUN" = "1" ]; then
            echo "NOTE (dry-run): FZL_GIS_DB_PASS is empty or 'changeme' — a random one would be written to .env." >&2
        else
            env_set FZL_GIS_DB_PASS "$(python3 -c 'import secrets; print(secrets.token_hex(24))')"
            echo "NOTE: generated a random FZL_GIS_DB_PASS in .env for fzl-gis."
        fi
    fi
fi

if [ "$MODE" = "down" ]; then
    CMD=(docker compose stop "${SERVICES[@]}")
else
    # A bind mount whose source FILE does not exist yet makes Docker create it
    # as a root-owned *directory* — which then blocks the cert staging in
    # ansible/tasks/local-https.yml from writing the real CA there (it can't
    # overwrite a directory, and root owns it). Unlike the other services,
    # oauth2-proxy and theia mount the mkcert CA as a single file, so guarantee
    # those sources exist as (empty) files first; the playbook fills them with
    # the real CA later (--tags certs).
    if [ "$DRY_RUN" != "1" ]; then
        if command -v mkcert >/dev/null 2>&1; then
            caroot="$(mkcert -CAROOT 2>/dev/null || true)"
            if [ -n "$caroot" ] && [ -f "${caroot}/rootCA.pem" ]; then
                for target in \
                    "$PROJECT_DIR/containers/fzl-php8.3-fpm/certs/mkcert-ca.crt" \
                    "$PROJECT_DIR/containers/fzl-php8.5-fpm/certs/mkcert-ca.crt" \
                    "$PROJECT_DIR/containers/fzl-flowable-ui/certs/mkcert-ca.pem" \
                    "$PROJECT_DIR/containers/fzl-karaf-camel-integration/certs/mkcert-ca.pem" \
                    "$PROJECT_DIR/containers/fzl-oauth2-proxy/certs/mkcert-ca.crt" \
                    "$PROJECT_DIR/containers/fzl-theia/certs/mkcert-ca.crt"; do
                    mkdir -p "$(dirname "$target")"
                    cp -f "${caroot}/rootCA.pem" "$target"
                done
            fi
        fi
        for cert in \
            "$PROJECT_DIR/containers/fzl-oauth2-proxy/certs/mkcert-ca.crt" \
            "$PROJECT_DIR/containers/fzl-theia/certs/mkcert-ca.crt"; do
            if [ ! -e "$cert" ]; then
                mkdir -p "$(dirname "$cert")"
                : > "$cert"
            fi
        done
    fi

    # Images are built on a fresh clone, and every 'apt-get update' in those
    # builds uses the nameservers Docker copies from the host — with no
    # failover. Catch a dead first resolver here instead of after a 3-minute
    # build that ends in "Temporary failure resolving 'deb.debian.org'".
    if [ "$DRY_RUN" != "1" ] && [ -x "$PROJECT_DIR/bin/docker-dns-preflight.sh" ]; then
        "$PROJECT_DIR/bin/docker-dns-preflight.sh" || true
    fi

    # Check if fzlbpms.local is mapped in /etc/hosts (managed by ansible/setup-project.yml)
    if [ "$DRY_RUN" != "1" ] && [ "$DOMAIN" = "fzlbpms.local" ]; then
        if ! grep -qE '\bfzlbpms\.local\b' /etc/hosts 2>/dev/null; then
            echo "NOTE: 'fzlbpms.local' is not in /etc/hosts."
            echo "      Run 'ansible-playbook -i ansible/inventory.ini ansible/setup-project.yml -K' to configure host & SSL certs."
        fi
    fi

    # Rebuild by default: 'docker compose up' never rebuilds an existing image
    # on its own, so editing a Dockerfile/entrypoint/conf silently keeps the
    # OLD image running — which has repeatedly shipped stale nginx/karaf images
    # here. Docker's layer cache makes this near-free when nothing changed.
    # Pass --no-build to skip it (e.g. to start existing images while offline).
    CMD=(docker compose up -d "${SERVICES[@]}")
    if [ "$BUILD" = "1" ]; then
        CMD=(docker compose up -d --build "${SERVICES[@]}")
    fi
fi

if [ "$STOP_TUNNEL" = "1" ]; then
    echo " ==> docker compose stop fzl-cloudflared   (running, but target domain is ${DOMAIN})"
    if [ "$DRY_RUN" = "0" ]; then
        (cd "$PROJECT_DIR" && docker compose stop fzl-cloudflared)
    fi
fi

echo " ==> ${CMD[*]}"
if [ "$DRY_RUN" = "1" ]; then
    exit 0
fi
cd "$PROJECT_DIR" && "${CMD[@]}"

if [ "$MODE" = "up" ]; then
    CONFIG_PHP="$PROJECT_DIR/src-projects/var_www/html/moodle/config.php"
    MOODLE_WWWROOT_MISMATCH=0
    if [ -f "$CONFIG_PHP" ] && ! grep -qF "'https://${DOMAIN}/moodle'" "$CONFIG_PHP" 2>/dev/null; then
        MOODLE_WWWROOT_MISMATCH=1
    fi

    if [ "$DOMAIN_CHANGED" = "1" ] || [ "$MOODLE_WWWROOT_MISMATCH" = "1" ]; then
        if has_service "fzl-keycloak" && has_service "fzl-flowable-ui"; then
            echo "Synchronizing Keycloak, Moodle, and Flowable for https://${DOMAIN}..."
            "$PROJECT_DIR/bin/switch-domain.sh" "$DOMAIN"
        else
            if [ "$MOODLE_WWWROOT_MISMATCH" = "1" ]; then
                PHP_PATCH_SVC=""
                if has_service "fzl-php8.5-fpm"; then
                    PHP_PATCH_SVC="fzl-php8.5-fpm"
                elif has_service "fzl-php8.3-fpm"; then
                    PHP_PATCH_SVC="fzl-php8.3-fpm"
                fi
                if [ -n "$PHP_PATCH_SVC" ]; then
                    echo "Patching Moodle's config.php wwwroot -> https://${DOMAIN}/moodle..."
                    docker compose exec -T "$PHP_PATCH_SVC" sed -i \
                        "s#^\(\\\$CFG->wwwroot *= *\)'.*';#\1'https://${DOMAIN}/moodle';#" \
                        /var/www/html/moodle/config.php \
                        || echo "NOTE: Couldn't patch Moodle config.php in ${PHP_PATCH_SVC}." >&2
                fi
            fi
            echo "NOTE: Domain changed to https://${DOMAIN}. Run ./bin/switch-domain.sh ${DOMAIN} once Keycloak, Moodle, and Flowable are running to sync OIDC redirect URIs."
        fi
    else
        echo "Stack is up on https://${DOMAIN}."
    fi

    if [ -x "$PROJECT_DIR/bin/stack-status.sh" ]; then
        STATUS_ARGS=(--domain "$DOMAIN" --wait 2)
        if [ "$NO_PROMPT" = "1" ]; then
            STATUS_ARGS+=(--no-prompt)
        fi
        "$PROJECT_DIR/bin/stack-status.sh" "${STATUS_ARGS[@]}" || true
    fi
fi
