#!/bin/bash
set -e # Encerra o script se um comando falhar

echo "==== INSPECIONANDO PERMISS�ES ANTES DO CHOWN ===="
ls -la /opt/karaf

# ---------------------------------------------------------------------------
# Karaf JAAS realm (etc/users.properties) — generated here, never committed.
#
# This one file guards the SSH console (8101), JMX/RMI (1099, 44444) and the
# HTTP Basic realm in front of the Felix web console and Hawtio (8181). It
# used to ship in git with a default password, which meant rotating the
# credential required a commit — and the old value stayed in the history of a
# public repository forever.
#
# Now it is written at container start from FZL_KARAF_USER / FZL_KARAF_PASSWORD,
# which docker-compose.yml passes from .env (gitignored), exactly like the 15
# other secrets this service already consumes. nginx reads the SAME two
# variables to build the Authorization header it presents towards
# /system/console and /hawtio (containers/fzl-nginx/docker-entrypoint.d/
# 11-karaf-basic-auth.sh), so the two can never drift apart.
#
# To rotate: change FZL_KARAF_PASSWORD in .env, then
#   docker compose up -d --force-recreate fzl-karaf-camel-integration fzl-nginx
#
# Runs as root, before the gosu below, so it can write into $KARAF_HOME/etc;
# the chown that follows hands the file to appuser.
# ---------------------------------------------------------------------------
echo "==== GENERATING KARAF JAAS REALM (etc/users.properties) ===="
if [ -n "${FZL_KARAF_USER:-}" ] && [ -n "${FZL_KARAF_PASSWORD:-}" ]; then
  cat > "$KARAF_HOME/etc/users.properties" <<USERS_EOF
# GENERATED AT CONTAINER START by entrypoint.sh — do not edit, do not commit.
# Source of truth: FZL_KARAF_USER / FZL_KARAF_PASSWORD in .env
${FZL_KARAF_USER} = ${FZL_KARAF_PASSWORD},_g_:admingroup
_g_\\:admingroup = group,admin,manager,viewer,systembundles,ssh
USERS_EOF
  chmod 600 "$KARAF_HOME/etc/users.properties"
  echo "  Wrote etc/users.properties for user '${FZL_KARAF_USER}'."

  # Precomputed "user:pass" Basic-auth value for Camel routes that call
  # Karaf's OWN local Hawtio/Jolokia endpoint (8181) — same credential,
  # same base64(user:pass) nginx's 11-karaf-basic-auth.sh already computes
  # for the SAME purpose from the outside. Computed here (plain shell),
  # not inside a Camel route, because this Karaf's camel-base64 dataformat
  # feature isn't installed — a route depending on it never starts
  # ("waiting for dependencies [...dataformat=base64...]"), confirmed the
  # hard way. `export` survives the `exec gosu appuser` below, so Camel's
  # env:* PropertyPlaceholder sees it as {{FZL_KARAF_BASIC_AUTH_B64}}.
  export FZL_KARAF_BASIC_AUTH_B64=$(printf '%s:%s' "$FZL_KARAF_USER" "$FZL_KARAF_PASSWORD" | base64 | tr -d '\n')
else
  echo "  FATAL: FZL_KARAF_USER / FZL_KARAF_PASSWORD are unset."
  echo "  Set them in .env — see .env.template. Refusing to start with no"
  echo "  credential rather than falling back to a default one."
  exit 1
fi

echo "==== EXECUTANDO CHOWN EM $KARAF_HOME ===="
# Hand Karaf's own tree (etc, data, input/output dirs, ...) to appuser, but
# NOT the two bind mounts whose files the HOST user authors:
#   deploy_bundles = src-projects/karaf_bundles    (git-tracked bundle sources)
#   deploy         = src-projects/karaf_deploy_dir (jars written by host mvn install)
# A recursive chown there used to hand every source file and jar to uid 999
# on each container start, leaving them read-only for the developer.
# appuser only needs to READ those; the deploy dir itself is made writable so
# Karaf's fileinstall can still drop state files next to the jars.
find "$KARAF_HOME" \( -path "$KARAF_HOME/deploy_bundles" -o -path "$KARAF_HOME/deploy" \) -prune \
  -o -exec chown appuser:appuser {} +
chmod a+rwx "$KARAF_HOME/deploy"

# /opt/fzlbpms-settings (host bind mount, see docker-compose.yml) is where
# keycloak-admin-camel-context.xml persists its small settings.json blob.
# Same host-authored-directory-vs-container-uid problem as $KARAF_HOME/deploy
# above — appuser (uid 999) can't write into a dir the host user owns, so
# same fix: world-writable rather than chown, since the host side
# (mkdir -p containers/fzl-karaf-camel-integration/fzlbpms-settings) never
# runs as uid 999 either.
chmod a+rwx /opt/fzlbpms-settings

echo "==== INSPECIONANDO PERMISS�ES DEPOIS DO CHOWN ===="
ls -la /opt/karaf

# O comando abaixo mant�m o cont�iner rodando para debug.
# Comente a linha 'exec' por enquanto.
#echo "==== MODO DE DEBUG ATIVADO. CONTAINER EM ESPERA. ===="
#sleep infinity

# Trust the local mkcert CA so Camel routes can call https://fzlbpms.local
# (Moodle web services) with TLS verification. Runs as root (we're still
# root here, before gosu) so it can write the JDK's cacerts directly. The CA
# is bind-mounted from containers/fzl-karaf-camel-integration/certs, staged
# by ansible/setup-project.yml (--tags certs). Safe no-op when absent.
MKCERT_CA="/run/mkcert-certs/mkcert-ca.pem"
if [ -f "$MKCERT_CA" ]; then
  echo "==== TRUSTING LOCAL mkcert CA IN THE JVM ===="
  if "${JAVA_HOME}/bin/keytool" -importcert -noprompt -trustcacerts \
       -alias mkcert-local-ca -file "$MKCERT_CA" \
       -keystore "${JAVA_HOME}/lib/security/cacerts" -storepass changeit 2>/dev/null; then
    echo "  Imported mkcert CA into ${JAVA_HOME}/lib/security/cacerts."
  else
    echo "  mkcert CA already present (or import skipped)."
  fi
else
  echo "==== No mkcert CA at $MKCERT_CA — https://fzlbpms.local calls will fail TLS verification. Run: ansible-playbook -i ansible/inventory.ini ansible/setup-project.yml --tags certs -K ===="
fi

echo "==== DEPLOYING BLUEPRINT XML BUNDLES ===="
# Copy every Blueprint XML from the git-tracked source directory into
# Karaf's hot-deploy folder.  Karaf picks them up automatically on startup.
# Source: src-projects/karaf_bundles/blueprint-xmls-bundles (host)
#         → /opt/karaf/deploy_bundles/blueprint-xmls-bundles (container, read-only mount)
# Target: /opt/karaf/deploy  (Karaf's hot-deploy folder)
BLUEPRINT_SRC="/opt/karaf/deploy_bundles/blueprint-xmls-bundles"
if [ -d "$BLUEPRINT_SRC" ]; then
  xml_count=0
  copied_count=0
  for src_xml in "$BLUEPRINT_SRC"/*.xml; do
    [ -f "$src_xml" ] || continue
    xml_count=$((xml_count + 1))
    dst_xml="/opt/karaf/deploy/$(basename "$src_xml")"
    if [ ! -f "$dst_xml" ] || ! cmp -s "$src_xml" "$dst_xml"; then
      cp "$src_xml" "$dst_xml"
      copied_count=$((copied_count + 1))
    fi
  done
  if [ "$xml_count" -gt 0 ]; then
    echo "  Blueprint XML(s) checked: $xml_count, updated: $copied_count (from $BLUEPRINT_SRC)"
  else
    echo "  No *.xml files found in $BLUEPRINT_SRC — skipping"
  fi
else
  echo "  WARNING: $BLUEPRINT_SRC not mounted — no blueprint XMLs deployed"
fi

echo "=== STARTING KARAF ===="
exec gosu appuser "$@"

