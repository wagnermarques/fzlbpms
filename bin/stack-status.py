#!/usr/bin/env python3
"""
Post-start status reporter and interactive application installer for fzlbpms.

Inspects Docker container states, on-disk installation markers, and database
state to group applications into:
  1. Installed and Running
  2. Installed / Installing, Not Running
  3. Not Installed (with optional interactive installation via existing installers)
"""

from __future__ import annotations

import argparse
import os
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

PROJECT_DIR = Path(__file__).resolve().parent.parent
EXPECTED_ORBEON_FORMS = 6


def read_env(env_path: Path) -> dict[str, str]:
    """Parse key=value pairs from .env without evaluating shell expressions."""
    env: dict[str, str] = {}
    if not env_path.is_file():
        return env
    for raw in env_path.read_text(encoding="utf-8", errors="replace").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip()
        if len(v) >= 2 and v[0] == v[-1] and v[0] in ("'", '"'):
            v = v[1:-1]
        env[k] = v
    return env


def fetch_containers() -> dict[str, tuple[str, str]]:
    """Return {container_name: (state, status)} from `docker ps -a`."""
    res = subprocess.run(
        ["docker", "ps", "-a", "--format", "{{.Names}}\t{{.State}}\t{{.Status}}"],
        capture_output=True,
        text=True,
    )
    if res.returncode != 0:
        msg = (res.stderr or res.stdout or "unable to reach Docker daemon").strip()
        raise RuntimeError(msg)

    containers: dict[str, tuple[str, str]] = {}
    for line in res.stdout.splitlines():
        parts = line.split("\t", 2)
        if len(parts) == 3:
            name, state, status = parts
            containers[name.strip()] = (state.strip(), status.strip())
    return containers


def query_orbeon_form_count(
    containers: dict[str, tuple[str, str]],
    pg_user: str,
    orbeon_db: str,
) -> int | None:
    """Count distinct published custom Orbeon forms if both DB & Orbeon are running."""
    orbeon = containers.get("fzl-orbeon")
    pg = containers.get("fzl-postgresql")
    if not orbeon or not pg:
        return None
    if orbeon[0].lower() != "running" or pg[0].lower() != "running":
        return None

    sql = (
        "SELECT COUNT(DISTINCT app || '/' || form) "
        "FROM orbeon_form_definition "
        "WHERE deleted = 'N' AND app IN ('etec-coord', 'fzlbpms');"
    )
    try:
        res = subprocess.run(
            [
                "docker",
                "compose",
                "exec",
                "-T",
                "fzl-postgresql",
                "psql",
                "-U",
                pg_user,
                "-d",
                orbeon_db,
                "-tAc",
                sql,
            ],
            cwd=PROJECT_DIR,
            capture_output=True,
            text=True,
            timeout=5,
        )
    except (subprocess.TimeoutExpired, OSError):
        return None

    if res.returncode != 0:
        return None
    out = res.stdout.strip()
    return int(out) if out.isdigit() else None


def _check_deps(
    containers: dict[str, tuple[str, str]],
    deps: list[str],
) -> tuple[bool, list[str], list[str], str | None]:
    missing: list[str] = []
    down: list[str] = []
    first_bad: str | None = None
    for dep in deps:
        info = containers.get(dep)
        if info is None:
            missing.append(dep)
        elif info[0].lower() != "running":
            down.append(f"{dep} ({info[1]})")
            if first_bad is None:
                first_bad = dep
    all_running = not missing and not down
    return all_running, missing, down, first_bad


def _format_issue(missing: list[str], down: list[str]) -> str:
    parts: list[str] = []
    if down:
        parts.append(", ".join(down))
    if missing:
        parts.append("not created: " + ", ".join(missing))
    return "; ".join(parts)


def evaluate_apps(
    containers: dict[str, tuple[str, str]],
    *,
    domain: str,
    proto: str = "https",
    moodle_installed: bool,
    theia_plugin_installed: bool,
    orbeon_form_count: int | None = None,
    ports: dict[str, str] | None = None,
) -> dict[str, list[dict[str, Any]]]:
    """Classify platform apps into running, not_running, and not_installed."""
    ports = ports or {}
    base = f"{proto}://{domain}"
    buckets: dict[str, list[dict[str, Any]]] = {
        "running": [],
        "not_running": [],
        "not_installed": [],
    }

    def add_container_app(
        name: str,
        deps: list[str],
        detail_ok: str,
    ) -> None:
        all_ok, missing, down, first_bad = _check_deps(containers, deps)
        if all_ok:
            buckets["running"].append({"name": name, "detail": detail_ok})
        elif len(missing) == len(deps):
            buckets["not_installed"].append(
                {
                    "name": name,
                    "detail": "containers not created for this stack",
                }
            )
        else:
            entry: dict[str, Any] = {
                "name": name,
                "detail": _format_issue(missing, down),
            }
            if first_bad:
                entry["log_container"] = first_bad
            buckets["not_running"].append(entry)

    # 1. Core web & BPM applications
    add_container_app(
        "Admin Portal (fzlbpmsadmin-web)",
        ["fzl-nginx"],
        f"{base}/fzlbpmsadmin/",
    )

    # 2. Moodle (has explicit installer + config.php presence check)
    moodle_deps = ["fzl-nginx", "fzl-php8.5-fpm", "fzl-postgresql"]
    moodle_all_ok, moodle_missing, moodle_down, moodle_bad = _check_deps(
        containers, moodle_deps
    )
    inst = containers.get("fzl-moodle-installer")
    if inst is not None and inst[0].lower() == "running":
        buckets["not_running"].append(
            {
                "name": "Moodle (LMS)",
                "detail": f"Installing now (fzl-moodle-installer: {inst[1]})",
                "log_container": "fzl-moodle-installer",
            }
        )
    elif not moodle_installed:
        if inst is not None:
            detail = f"Not installed (fzl-moodle-installer: {inst[1]})"
            log_target = "fzl-moodle-installer"
        else:
            detail = "config.php not found (moodle-installer has not completed)"
            log_target = None
        entry = {
            "name": "Moodle (LMS)",
            "detail": detail,
            "action": "moodle",
            "install_cmd": (
                "docker compose up moodle-installer && "
                "docker compose up moodle-webservice-configurator moodle-oauth2-configurator"
            ),
        }
        if log_target:
            entry["log_container"] = log_target
        buckets["not_installed"].append(entry)
    elif moodle_all_ok:
        buckets["running"].append({"name": "Moodle (LMS)", "detail": f"{base}/moodle/"})
    else:
        entry = {
            "name": "Moodle (LMS)",
            "detail": f"Installed on disk, {_format_issue(moodle_missing, moodle_down)}",
        }
        if moodle_bad:
            entry["log_container"] = moodle_bad
        buckets["not_running"].append(entry)

    add_container_app(
        "Keycloak SSO",
        ["fzl-keycloak", "fzl-keycloak-db", "fzl-nginx"],
        f"{base}/auth/",
    )
    add_container_app(
        "Flowable BPM Engine",
        ["fzl-flowable-ui", "fzl-flowable-db", "fzl-nginx"],
        f"{base}/flowable-ui/",
    )
    add_container_app(
        "Karaf / Camel (Felix & Hawtio)",
        ["fzl-karaf-camel-integration", "fzl-oauth2-proxy", "fzl-nginx"],
        f"{base}/system/console  (also /hawtio)",
    )
    add_container_app(
        "BPMN Drawer",
        ["fzl-bpmn-drawer", "fzl-oauth2-proxy", "fzl-nginx"],
        f"{base}/bpmndrawer/",
    )
    add_container_app(
        "Orbeon Forms",
        ["fzl-orbeon", "fzl-postgresql", "fzl-oauth2-proxy", "fzl-nginx"],
        f"{base}/orbeon/",
    )
    add_container_app(
        "Eclipse Theia IDE",
        ["fzl-theia", "fzl-oauth2-proxy", "fzl-nginx"],
        f"{base}/theia/",
    )

    # 3. Theia BPMN Editor Plugin
    theia_info = containers.get("fzl-theia")
    if not theia_plugin_installed:
        buckets["not_installed"].append(
            {
                "name": "Theia BPMN Editor Plugin",
                "detail": "Not built/unpacked under src-projects/fzl-theia-plugins-dist/",
                "action": "theia-plugins",
                "install_cmd": "./bin/theia/build-plugins.sh && docker compose restart fzl-theia",
            }
        )
    elif theia_info and theia_info[0].lower() == "running":
        buckets["running"].append(
            {
                "name": "Theia BPMN Editor Plugin",
                "detail": "Built in src-projects/fzl-theia-plugins-dist/theia-plugin-bpmn-editor/",
            }
        )
    elif theia_info:
        buckets["not_running"].append(
            {
                "name": "Theia BPMN Editor Plugin",
                "detail": f"Built on disk, waiting on fzl-theia ({theia_info[1]})",
                "log_container": "fzl-theia",
            }
        )
    else:
        buckets["not_running"].append(
            {
                "name": "Theia BPMN Editor Plugin",
                "detail": "Built on disk, fzl-theia container not created",
            }
        )

    # 4. Orbeon Custom Forms (checked only when Orbeon + Postgres are both up)
    if orbeon_form_count is not None:
        if orbeon_form_count >= EXPECTED_ORBEON_FORMS:
            buckets["running"].append(
                {
                    "name": "Orbeon Custom Forms",
                    "detail": f"{orbeon_form_count}/{EXPECTED_ORBEON_FORMS} forms published in PostgreSQL",
                }
            )
        else:
            buckets["not_installed"].append(
                {
                    "name": "Orbeon Custom Forms",
                    "detail": f"{orbeon_form_count}/{EXPECTED_ORBEON_FORMS} forms published in PostgreSQL",
                    "action": "orbeon-forms",
                    "install_cmd": "python3 src-projects/orbeon-forms/publish_forms.py",
                }
            )

    # 5. Cloudflare Tunnel (production domain or active container)
    cf_info = containers.get("fzl-cloudflared")
    if domain == "fzlbpms.com.br" or cf_info is not None:
        if cf_info and cf_info[0].lower() == "running":
            buckets["running"].append(
                {
                    "name": "Cloudflare Tunnel (fzl-cloudflared)",
                    "detail": f"Tunnel active -> https://{domain}",
                }
            )
        elif cf_info:
            buckets["not_running"].append(
                {
                    "name": "Cloudflare Tunnel (fzl-cloudflared)",
                    "detail": f"fzl-cloudflared ({cf_info[1]})",
                    "log_container": "fzl-cloudflared",
                }
            )
        else:
            buckets["not_running"].append(
                {
                    "name": "Cloudflare Tunnel (fzl-cloudflared)",
                    "detail": "fzl-cloudflared container not created (required for production)",
                }
            )

    # 6. Optional services (displayed when their container exists)
    optional_services = [
        ("Nexus 3", "fzl-nexus", f"http://localhost:{ports.get('FZL_NEXUS_PORT_HTTP', '8088')}"),
        ("GitLab CE", "gitlab-ce", f"http://localhost:{ports.get('FZL_GITLAB_PORT_HTTP', '8086')}"),
        ("Elasticsearch", "fzl-elasticsearch", f"http://localhost:{ports.get('FZL_ELASTICSEARCH_PORT', '9200')}"),
        ("Kibana", "fzl-kibana", f"http://localhost:{ports.get('FZL_KIBANA_PORT', '5601')}"),
        ("Portainer", "fzl-portainer", f"http://localhost:{ports.get('FZL_PORTAINER_PORT_HTTP', '9000')}"),
        ("phpMyAdmin", "fzl-phpmyadmin", f"http://localhost:{ports.get('FZL_PHPMYADMIN_PORT', '8889')}"),
        ("Fakemail SMTP UI", "fzl-fakemail", f"http://localhost:{ports.get('FZL_FAKEMAIL_WEB_PORT', '5080')}"),
        ("MySQL", "fzl-mysql", f"port {ports.get('FZL_MYSQL_PORT', '3316')}"),
        ("MongoDB", "fzl-mongodb", "internal"),
        ("Redis", "fzl-redis", "internal"),
        ("Angular Dev Server", "fzl-angular-dev", f"http://localhost:{ports.get('FZL_ANGULAR_DEV_PORT', '4200')}"),
    ]
    for label, cname, ok_detail in optional_services:
        info = containers.get(cname)
        if info is None:
            continue
        if info[0].lower() == "running":
            buckets["running"].append({"name": label, "detail": ok_detail})
        else:
            buckets["not_running"].append(
                {
                    "name": label,
                    "detail": f"{cname} ({info[1]})",
                    "log_container": cname,
                }
            )

    return buckets


def print_report(buckets: dict[str, list[dict[str, Any]]], domain: str) -> None:
    """Print the categorized application status report."""
    print("")
    print(f"=== fzlbpms Application Status ({domain}) ===")

    print("\n[Installed and Running]")
    if buckets["running"]:
        for item in buckets["running"]:
            print(f"  + {item['name']:<34} {item['detail']}")
    else:
        print("  (none)")

    print("\n[Installed / Installing, Not Running]")
    if buckets["not_running"]:
        for item in buckets["not_running"]:
            print(f"  ! {item['name']:<34} {item['detail']}")
            if item.get("log_container"):
                print(f"      -> Check logs: docker logs {item['log_container']}")
    else:
        print("  (none)")

    print("\n[Not Installed]")
    if buckets["not_installed"]:
        for item in buckets["not_installed"]:
            print(f"  - {item['name']:<34} {item['detail']}")
            if item.get("log_container"):
                print(f"      -> Check logs: docker logs {item['log_container']}")
    else:
        print("  (none)")


def run_installer(action: str) -> bool:
    """Invoke the repository's pre-existing installer for the requested app."""
    if action == "moodle":
        print("\n[stack-status] Running Moodle installer...")
        subprocess.run(["docker", "compose", "up", "-d", "fzl-postgresql"], cwd=PROJECT_DIR)
        subprocess.run(["docker", "compose", "up", "moodle-installer"], cwd=PROJECT_DIR)
        res = subprocess.run(
            ["docker", "inspect", "-f", "{{.State.ExitCode}}", "fzl-moodle-installer"],
            capture_output=True,
            text=True,
        )
        exit_code = res.stdout.strip()
        if exit_code != "0":
            print(
                f"[stack-status] ERROR: moodle-installer exited with code {exit_code or '?'}. "
                "See output above or run: docker logs fzl-moodle-installer",
                file=sys.stderr,
            )
            return False
        print("[stack-status] Wiring Moodle webservices and Keycloak OAuth2...")
        subprocess.run(
            [
                "docker",
                "compose",
                "up",
                "moodle-webservice-configurator",
                "moodle-oauth2-configurator",
            ],
            cwd=PROJECT_DIR,
            check=False,
        )
        subprocess.run(
            ["docker", "compose", "up", "-d", "fzl-nginx", "fzl-php8.5-fpm"],
            cwd=PROJECT_DIR,
            check=False,
        )
        return True

    if action == "theia-plugins":
        print("\n[stack-status] Building and installing Theia plugins...")
        res = subprocess.run(["./bin/theia/build-plugins.sh"], cwd=PROJECT_DIR)
        if res.returncode != 0:
            return False
        subprocess.run(["docker", "compose", "restart", "fzl-theia"], cwd=PROJECT_DIR)
        return True

    if action == "orbeon-forms":
        print("\n[stack-status] Publishing Orbeon custom forms...")
        res = subprocess.run(
            ["python3", "src-projects/orbeon-forms/publish_forms.py"],
            cwd=PROJECT_DIR,
        )
        return res.returncode == 0

    return False


def prompt_installers(
    installable: list[dict[str, Any]],
    *,
    no_prompt: bool,
) -> bool:
    """Offer interactive installation for apps with pre-existing installers."""
    if not installable:
        return False

    if no_prompt or not sys.stdin.isatty():
        print("\nAvailable installers for not-installed apps:")
        for item in installable:
            print(f"  * {item['name']}: {item['install_cmd']}")
        return False

    print("")
    installed_any = False
    for item in installable:
        try:
            ans = input(
                f"Would you like to install and run '{item['name']}' now? [y/N] "
            ).strip().lower()
        except EOFError:
            break
        if ans in ("y", "yes", "s", "sim"):
            if run_installer(item["action"]):
                installed_any = True
    return installed_any


def gather_state(env: dict[str, str], domain: str) -> dict[str, list[dict[str, Any]]]:
    containers = fetch_containers()
    moodle_installed = (PROJECT_DIR / "src-projects/var_www/html/moodle/config.php").is_file()
    theia_plugin_installed = (
        PROJECT_DIR
        / "src-projects/fzl-theia-plugins-dist/theia-plugin-bpmn-editor/package.json"
    ).is_file()
    pg_user = env.get("FZL_POSTGRES_USER", "postgres") or "postgres"
    orbeon_db = env.get("FZL_ORBEON_DB_NAME", "orbeon") or "orbeon"
    orbeon_count = query_orbeon_form_count(containers, pg_user, orbeon_db)
    proto = env.get("FZL_PUBLIC_PROTO", "https") or "https"
    return evaluate_apps(
        containers,
        domain=domain,
        proto=proto,
        moodle_installed=moodle_installed,
        theia_plugin_installed=theia_plugin_installed,
        orbeon_form_count=orbeon_count,
        ports=env,
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Report status of fzlbpms applications and offer installers."
    )
    parser.add_argument("--domain", help="Target domain (defaults to FZL_PUBLIC_HOSTNAME in .env)")
    parser.add_argument(
        "--no-prompt",
        action="store_true",
        help="Print status only without prompting to install missing apps",
    )
    parser.add_argument(
        "--wait",
        type=float,
        default=0.0,
        help="Optional seconds to wait before inspecting containers",
    )
    args = parser.parse_args(argv)

    if args.wait > 0:
        time.sleep(args.wait)

    env = read_env(PROJECT_DIR / ".env")
    domain = args.domain or env.get("FZL_PUBLIC_HOSTNAME") or "fzlbpms.local"

    try:
        buckets = gather_state(env, domain)
    except RuntimeError as exc:
        print(f"[stack-status] ERROR: {exc}", file=sys.stderr)
        return 1

    print_report(buckets, domain)

    installable = [item for item in buckets["not_installed"] if item.get("action")]
    if prompt_installers(installable, no_prompt=args.no_prompt):
        buckets = gather_state(env, domain)
        print_report(buckets, domain)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
