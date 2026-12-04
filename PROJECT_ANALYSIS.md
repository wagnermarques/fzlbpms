# fzlbpms — Project Analysis

*Last updated: 2026-12-04*

## 1. Purpose and Vision

**fzlbpms** (FZL Business Process Management System) is a container-based platform for
designing, deploying and running business processes and institutional applications. Its
main pillars are:

1. **Integration backbone** — an OSGi / Apache Karaf / Apache Camel runtime where
   integration bundles (Blueprint XML + Java OSGi bundles) serve as the nervous system
   between the BPM engine, identity provider, forms runner, LMS, and domain PWAs.
2. **BPM engine, visual modeler, and human-task forms** — **Flowable 6.7.2** paired with
   a custom **BPMN Drawer** (`fzl-bpmn-drawer` + `bpmndrawer` backend) and **Orbeon Forms
   CE** (`fzl-orbeon` + `orbeonforms` catalogue) so process tasks render rich XForms
   instead of Flowable's minimal built-in forms.
3. **Identity & gateway layer** — **Keycloak 26** (`fzlbpms` realm) for OIDC single
   sign-on across the web portal, Flowable, Moodle, Theia, Orbeon, and REST backends,
   fronted by `fzl-nginx` and `fzl-oauth2-proxy` with local `mkcert` HTTPS (`fzlbpms.local`)
   and optional Cloudflare Tunnel (`fzlbpms.com.br`).
4. **Maven templates for business processes** — parent POMs and archetypes
   (`src-projects/mvn-artifacts/`) targeting Flowable BAR deployment and `fzl-nexus`.
5. **Moodle & educational tooling** — automated Moodle provisioning (`fzl-php8.5-fpm` /
   `8.3` + `fzl-postgresql`), plus operational bundles (`chamadasonline`, `evasaoescolar`,
   `aproveitamento-docs`, `tasktoday`, `contatemeantes`).

## 2. Repository Layout

```
fzlbpms/
├── LICENSE                       # GNU AGPL-3.0-or-later (unmodified FSF text)
├── NOTICE                        # Copyright & license exceptions (EPL-2.0, Apache-2.0, etc.)
├── docker-compose.yml            # Orchestration of the container stack (~26 services)
├── run-stack.toml                # Named service profiles for bin/run-stack.sh
├── .env.template                 # Single source of truth template for ports & secrets
├── ansible/                      # Host onboarding (setup-project.yml), dev/prod & Keycloak playbooks
├── applications/moodle/          # Moodle provisioning tasks & clean CSV templates
├── bin/                          # Operational scripts (run-stack.sh, switch-domain.sh, dns preflight, moodle/, karaf, theia/)
├── containers/                   # Custom container images (nginx, php 8.1/8.3/8.5, karaf, orbeon, theia, bpmn-drawer, cloudflared, ...)
├── documentation/                # Org-mode / markdown docs (fresh-clone-first-run, licensing-review, bpmns, osgi-blueprint, ...)
├── src-projects/
│   ├── flowable-processes/       # Flowable BPMN 2.0 definitions (*.bpmn20.xml)
│   ├── orbeon-forms/             # Orbeon XForms definitions & publish_forms.py
│   ├── fzlbpmsadmin-web/         # Angular 20 web admin portal (built into fzl-nginx at /fzlbpmsadmin/)
│   ├── fzlbpmsadmin/             # Tauri v2 desktop admin GUI (Rust + Angular)
│   ├── fzl-theia-plugins/        # Custom VS Code/Theia plugins (theia-plugin-bpmn-editor)
│   ├── karaf_bundles/            # Java OSGi/Camel bundles (8) + Blueprint XML contexts (3)
│   ├── karaf_deploy_dir/         # Hot-deploy dir mounted at /opt/karaf/deploy
│   ├── karaf_input_dir/          # Input dir (mounted to Karaf & Flowable's CSV reader)
│   ├── mvn-artifacts/            # Maven parent POMs & process archetype
│   ├── var_www/html/             # Nginx web root (Moodle, Yii2/PHP apps)
│   └── moodledata/               # Moodle data root (mounted into nginx & php-fpm)
├── workspaces/                   # Eclipse Theia mounted workspace (local student/coord data gitignored)
└── uml/                          # Use-case and activity diagrams
```

## 3. Container Stack (`docker-compose.yml` & `run-stack.toml`)

Managed via `./bin/run-stack.sh <domain> <stack>` (`<domain>` is `fzlbpms.local` for local dev or `fzlbpms.com.br` for production; profiles: `basic`, `web`, `integration`,
`bpm`, `sso`, `ide`, `forms`, `search`, `devtools`, `gitlab`, `data-extra`, `tunnel`,
`fzlbpms`, `all`).

### Edge, Proxy & Identity
| Service | Image / Build | Ports / Routes | Notes |
|---|---|---|---|
| `fzl-nginx` | Custom (`nginx:stable-alpine` + `fzlbpmsadmin-web` build) | `80`, `443` | Serves `fzlbpms.local` (mkcert TLS) & `fzlbpms.com.br`; serves `/fzlbpmsadmin/` SPA, PHP apps, and proxies all platform UIs/APIs |
| `fzl-keycloak` + `fzl-keycloak-db` | `quay.io/keycloak/keycloak:26.0.0` + `postgres:16-alpine` | `8083`, `/auth/` | Realm `fzlbpms`; `/auth/admin/` & `/auth/realms/master/` internet access gated via `/internal/keycloak-admin-gate` toggle |
| `fzl-oauth2-proxy` | `quay.io/oauth2-proxy/oauth2-proxy:v7.15.3` | `/oauth2/` | OIDC PKCE gate (`theia-user` role) protecting `/theia/`, `/bpmndrawer/`, `/api/bpmndrawer/`, `/orbeon/`, `/api/orbeon/`, `/bpms/`, `/system/console`, and `/hawtio` |
| `fzl-cloudflared` | `cloudflare/cloudflared:latest` (`--protocol http2`) | — | Production-only Cloudflare Tunnel (`fzlbpms.com.br`); auto-skipped by `run-stack.sh` on dev hosts |

### Integration Backbone (`fzl-karaf-camel-integration`)
Custom image (`eclipse-temurin:21-jdk-jammy` + Apache Karaf `4.4.7` + Apache Camel
`3.21`), with Python 3, `ffmpeg`, build tools, Docker CLI (docker-outside-of-docker),
`tz=America/Sao_Paulo`, hot-deploy (`karaf_deploy_dir`), and mounted `mkcert` CA.

* **Blueprint XML contexts** (`src-projects/karaf_bundles/blueprint-xmls-bundles/`):
  * `keycloak-admin-camel-context.xml` (`9090`, `/fzlbpms/`) — realm/client/user bootstrap, admin token introspection (`kc-authorize-admin`), org provisioning bridge, and `/internal/keycloak-admin-gate` toggle persisted in `fzlbpms-settings`.
  * `moodle-admin-camel-context.xml` (`9091`, `/fzlbpms/bpms/`, `/fzlbpms/diagrams/`, `/bpms/`) — Moodle REST webservice bridge, Flowable diagram XML & task inbox API.
  * `dir_input_file_processor_blueprint_camel_context.xml` — file-drop route on `karaf_input_dir`.
* **Java OSGi / Camel bundles** (`src-projects/karaf_bundles/blueprint-osgi-camel-bundles/`):

| Bundle (`artifactId`) | Port | Nginx Route | Purpose |
|---|---|---|---|
| `aproveitamento-docs` | `9092` | `/fzlbpms/aproveitamento/` | Generates Doc 13.1/13.2 `.docx`/`.odt` `.zip` archives for course credit transfers |
| `contatemeantes` | `9093` | `/contatemeantes/` | Family GPS location tracking API (dedicated `contatemeantes` PostgreSQL DB) |
| `chamadasonline` | `9094` | `/chamadas/` | Attendance PWA backend with rotating codes, Keycloak PKCE, and HS256 device session tokens |
| `tasktoday` | `9095` | `/api/tasktoday/` | Tasks, categories, and Web Push alarms PWA backend (Keycloak JWKS RS256 + PostgreSQL `fzldb`) |
| `evasaoescolar` | `9096` | `/api/evasaoescolar/` | Student dropout-risk & pedagogical intervention backend (Keycloak JWKS + `evasao_*` tables) |
| `bpmndrawer` | `9097` | `/api/bpmndrawer/` | PostgreSQL persistence (`bpmndrawer_diagrams`) and published Orbeon form listing for the modeler |
| `orbeonforms` | `9098` | `/api/orbeon/` | Shared Orbeon form catalogue, definition reader, and runtime publisher |
| `processadordearquivos` | — | — | Sample OSGi Camel file processor bundle |

### BPM Engine, Modeler & Forms
| Service | Image / Build | Ports / Routes | Notes |
|---|---|---|---|
| `fzl-flowable-ui` + `fzl-flowable-db` | `flowable/flowable-ui:6.7.2` + `postgres:15-alpine` | `8080`, db `5435`, `/flowable-ui/` | **Pinned to 6.7.2** (6.8.0 `DefaultAsyncTaskExecutor` NPE). OIDC SSO via Keycloak (`flowable_authorities` claim grants admin; default users get `access-task`). |
| `fzl-bpmn-drawer` | Custom build | `8085`, `/bpmndrawer/` | `bpmn-js` modeler with PostgreSQL save API and Orbeon form picker/preview for `flowable:formKey` |
| `fzl-orbeon` | Custom (Orbeon CE `2025.1` WAR on Tomcat 9 + Java 17) | `8890`, `/orbeon/` | Visual Form Builder & Form Runner backed by `orbeon` DB in `fzl-postgresql`; bridges to Camel via `FZL_ORBEON_BRIDGE_SECRET` |

Sample processes in `src-projects/flowable-processes/`: `chamadas-importar-alunos`,
`create-moodle-user`, `create-organization`, `exemplo-tarefa-orbeon`, and
`moodle-provision-courses` (reads `disciplinas_modulos_desenvolvimento_sistemas.csv` from
`src-projects/karaf_input_dir`).

### Web / PHP Layer & Moodle
| Service | Notes |
|---|---|
| `fzl-php8.5-fpm` | Active PHP-FPM target for `/moodle` and root `.php` requests in `app-server.conf` |
| `fzl-php8.3-fpm` | Legacy/provisioner PHP-FPM image (used by Moodle one-shot configurators) |
| `fzl-php8.1-fpm` | Legacy PHP apps (Yii2 / `ava211`) |
| `moodle-installer` | Idempotent one-shot Moodle download/install + GitHub Releases plugin installer |
| `moodle-oauth2-configurator` | Idempotent one-shot Keycloak OIDC issuer configuration for Moodle |
| `moodle-webservice-configurator` | Idempotent one-shot REST webservice + `fzlbpms_ws` token binding |
| `fzl-postgresql` | `fzldb`, `moodle`, `orbeon`, `contatemeantes` (`pt_BR.UTF-8` locale, `5432`) |
| `fzl-mysql` (8.4.6) + `fzl-phpmyadmin` | MySQL (`3316`) + phpMyAdmin (`8889`) |

### IDE, Dev & Platform Services
| Service | Ports / Routes | Purpose |
|---|---|---|
| `fzl-theia` | `3000`, `/theia/` | Eclipse Theia browser IDE (`./workspaces` mounted; custom `theia-plugin-bpmn-editor` under `src-projects/fzl-theia-plugins/`) |
| `fzl-nexus` | `8088` (HTTP), `8082` (Docker) | Maven artifact repository |
| `gitlab` (`16.11.2-ce.0`) | `8086`, SSH `2222` | Local Git hosting / issue tracking |
| `fzl-angular-dev` | `4200` | Angular dev container |
| `fzl-elasticsearch` + `fzl-kibana` | `9200` / `5601` | Search & dashboards |
| `fzl-mongodb` (4.4) + `fzl-redis` (7-alpine) | Internal | MongoDB (Overleaf config) + Redis (AOF enabled) |
| `fzl-fakemail` | Host network (`5080`/`5081`/`8025`) | SMTP testing |
| `fzl-portainer` | `9000` / `9043` | Docker management UI |

Additional container definitions in `containers/` not in `docker-compose.yml`:
`emacs`, `fzl-ia-sdks-python`, `fzl-maven`, `fzl-rust-restservices`, `fzl-superset`.

## 4. Admin UIs (`fzlbpmsadmin-web` & `fzlbpmsadmin`)

- **Web Portal (`src-projects/fzlbpmsadmin-web/`)**: Angular 20 SPA compiled into the
  `fzl-nginx` image and served at `/fzlbpmsadmin/`. Authenticates via Keycloak PKCE and
  provides views for Home/Apps (`/appshomeview`), Process Diagrams & Instances
  (`/process-diagram`, `/process-instances`), Orbeon-rendered Task Inbox (`/tasks`),
  plus admin-guarded Keycloak User management (`/users`), Organization creation
  (`/organizations`), and Settings (`/settings`, including the live internet-exposure
  toggle for Keycloak admin).
- **Desktop GUI (`src-projects/fzlbpmsadmin/`)**: Tauri v2 desktop app (Rust + Angular)
  exposing `bollard`-based Docker control, project listing, and Moodle REST helpers.

## 5. Maven Templates (`src-projects/mvn-artifacts/`)

`fzlparent` (`br.com.fzlbpms:fzlparent:1.0-SNAPSHOT`) → `fzlflowable-parent` (BAR
assembly + `deploy-flowable` profile targeting Flowable 6.7.2 REST API) →
`fzlprocess-archetype`, alongside `fzlparent_m2t`, `fzlparent_oo`, and `fzloo_extension`.

## 6. Host Onboarding, Scripts & Licensing

- **Host setup (`ansible/setup-project.yml`)**: Installs Docker/Compose v2, sets native
  `btrfs` storage driver on Fedora, configures SELinux `container_file_t` contexts, adds
  `127.0.0.1 fzlbpms.local` to `/etc/hosts`, generates `FZL_KARAF_PASSWORD` in `.env`,
  and generates/stages `mkcert` CA & TLS certs for nginx, PHP-FPM, Karaf, Flowable,
  oauth2-proxy, and Theia.
- **Stack runner (`bin/run-stack.sh`)**, **status & installer (`bin/stack-status.sh`)**,
  & **domain switcher (`bin/switch-domain.sh`)**:
  Compose profile expansion requiring an explicit target domain (`fzlbpms.local` or
  `fzlbpms.com.br`), automatic `.env` creation from `.env.template` and domain sync,
  DNS preflight check (`bin/docker-dns-preflight.sh`), post-start application status
  reporting + interactive installer prompts (`bin/stack-status.py`), and
  `fzlbpms.local` ↔ `fzlbpms.com.br` switching.
- **Licensing (`LICENSE`, `NOTICE`, `documentation/licensing-review.org`)**:
  * **AGPL-3.0-or-later** for the repository overall, with documented exceptions in
    `NOTICE` (`containers/fzl-theia/` EPL-2.0, `src-projects/fzl-theia-plugins*/`
    Apache-2.0, `fzlparent_m2t` EPL-1.0, and third-party Centro Paula Souza / ETEC
    templates and school calendar PDF).
  * `bpmn-js` attribution watermark (`.bjs-powered-by`) is preserved across
    `theia-plugin-bpmn-editor`, `fzl-bpmn-drawer`, and `fzlbpmsadmin-web`.

## 7. Current Gaps & Next Steps

1. **Orbeon dedicated OAuth2 role**: `/orbeon/` currently reuses the `theia-user` role on
   `fzl-oauth2-proxy`; split into a dedicated `orbeon-admin` / client gate when ready.
2. **Contatemeantes auth**: `/contatemeantes/` (port 9093) is intentionally open for
   Android prototype testing — add JWT/OIDC verification before exposing beyond dev.
3. **Maven templates**: Add an OSGi/Camel Blueprint archetype alongside
   `fzlprocess-archetype` for faster backend bundle scaffolding.
4. **Moodle math stack**: Enable MathJax and evaluate a Maxima/STACK container if
   automated symbolic math grading is needed.
5. **Cleanup of auxiliary containers**: Evaluate whether unused definitions in
   `containers/` (`fzl-superset`, `fzl-ia-sdks-python`, `fzl-rust-restservices`) should
   be wired into `docker-compose.yml` or archived.
