#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
config_dir="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
live=false
case "${1:-}" in
  '') [[ $# == 0 ]] || exit 2 ;;
  --live) [[ $# == 1 ]] || exit 2; live=true ;;
  --config-dir) [[ $# == 2 ]] || exit 2; config_dir=$2 ;;
  *) echo 'Uso: bash arch/verify.sh [--live | --config-dir DIR]' >&2; exit 2 ;;
esac
for script in "$root"/arch/*.sh; do bash -n "$script"; done
node --check "$config_dir/plugins/engram/index.js"
node --check "$config_dir/plugins/ponytail-session/index.js"
for file in "$config_dir"/plugins/architect/*.js; do node --check "$file"; done
for file in "$config_dir"/plugins/account-quota/*.js; do node --check "$file"; done
# Con --live, diagnosticar también el servicio si el perfil instalado está desfasado.
profile_status=0
python -I - "$config_dir" "${1:-}" "$root/arch" <<'PY' || profile_status=$?
import hashlib, json, os, pathlib, shutil, subprocess, sys
sys.dont_write_bytecode = True
sys.path.insert(0, sys.argv[3])
import jsonc
root = pathlib.Path(sys.argv[1])
# opencode.jsonc admite comentarios y comas finales.
config = jsonc.loads((root / "opencode.jsonc").read_text())
servers = config["mcp"]["servers"]
assert set(servers) - {"browse"} == {"context7", "engram", "codegraph"}
if "browse" in servers:
    browse = servers["browse"]
    binary, action = browse["command"]
    path = pathlib.Path(binary)
    assert browse["type"] == "local" and action == "mcp" and path.name == "browse"
    assert path.is_absolute() and path.is_file() and os.access(path, os.X_OK), "Browse no ejecutable"
assert not servers["context7"].get("disabled")
assert not servers["engram"].get("disabled")
assert servers["codegraph"] == {"type": "local", "command": ["codegraph", "serve", "--mcp"], "disabled": True}
assert "agent" not in config
assert config["default_agent"] == "build"
assert config["agents"]["arch"]["mode"] == "primary"
assert all(config["agents"][role]["mode"] == "subagent" for role in ("worker", "advisor", "scout"))
assert any(isinstance(p, dict) and p.get("package") == "./plugins/architect" for p in config["plugins"])
assert (root / "plugins/architect/tui.tsx").is_file()
assert config["tool_output"]["max_bytes"] == 32768
expected_skill_source = pathlib.Path(os.environ.get("XDG_CONFIG_HOME", pathlib.Path.home() / ".config")) / "opencode/skills"
assert config["skills"] == [str(expected_skill_source)]
rules = config["permissions"]
for action, resource, effect in (
    ("shell", "sudo *", "deny"), ("read", "node_modules/*", "ask"),
    ("read", "*/node_modules/*", "ask"),
    ("engram_mem_save_prompt", "*", "deny"), ("engram_mem_capture_passive", "*", "deny"),
):
    assert {"action": action, "resource": resource, "effect": effect} in rules
expected_skills = {"document-files", "presentation-slides", "diagram-design", "frontend-design", "modern-web-guidance", "playwright-cli", "skill-governance"}
skill_rules = [rule for rule in rules if rule["action"] == "skill"]
assert skill_rules[0] == {"action": "skill", "resource": "*", "effect": "deny"}
mcp_skills = {"context7:context7-mcp", "browse:browse"}
allowed_skills = expected_skills | mcp_skills | {f"{name}@sha256:*" for name in mcp_skills} | {
    "opencode", "report", "ponytail", "ponytail-review", "ponytail-audit", "ponytail-debt", "ponytail-gain", "ponytail-help",
}
for skill_id in allowed_skills:
    assert {"action": "skill", "resource": skill_id, "effect": "allow"} in skill_rules, skill_id
assert "./plugins/engram" in config["plugins"]
assert "./plugins/ponytail-session" in config["plugins"]
assert not any(isinstance(p, str) and p.startswith("@dietrichgebert/ponytail") for p in config["plugins"])
assert json.loads((root / "plugins/ponytail-session/node_modules/@dietrichgebert/ponytail/package.json").read_text())["version"] == "5.3.3"
assert not (root / "plugins/ponytail").exists(), "Retira el adaptador antiguo para evitar dos Ponytail"
plugin = root / "plugins/engram"
manifest = json.loads((plugin / "package.json").read_text())
assert (plugin / manifest.get("exports", {}).get(".", "./index.js")).is_file()
cli = json.loads((root / "cli.json").read_text())
mode = cli["session"]["permissions"]
if sys.argv[2] != "--config-dir" and mode == "autoaccept":
    print("TUI instalada: autoaccept activo; la plantilla usa prompt.", file=sys.stderr)
else:
    assert mode == "prompt", f"session.permissions: se esperaba prompt, se recibió {mode!r}"
turn_tokens = cli.get("debug", {}).get("turn_tokens", False)
assert isinstance(turn_tokens, bool) or turn_tokens == "verbose", "debug.turn_tokens debe ser boolean o verbose"
service = json.loads((root / "service.json").read_text())
assert service["hostname"] == "127.0.0.1"
drift = []
if type(service.get("port")) is not int or not 0 < service["port"] <= 65535:
    drift.append("service.json necesita un puerto fijo")
for entry in ("./plugins/subagent-statusline.v2", "./plugins/open-editor", "./plugins/cliphop"):
    assert entry in cli["plugins"], entry
    plugin = root / entry
    tui = json.loads((plugin / "package.json").read_text())["exports"]["./tui"]
    assert (plugin / tui).is_file(), entry
assert "./plugins/image-preview" in config["plugins"]
preview = root / "plugins/image-preview"
for item in json.loads((preview / "package.json").read_text())["exports"].values():
    assert (preview / item).is_file(), item
# Account Quota: una sola entrada de servidor, que trae su TUI y su RPC; nunca en cli.json.
quota = [entry for entry in config["plugins"] if (entry.get("package") if isinstance(entry, dict) else entry) == "./plugins/account-quota"]
assert len(quota) == 1, "Account Quota debe registrarse una vez en opencode.jsonc"
assert not any("account-quota" in json.dumps(entry) for entry in cli["plugins"]), "Account Quota no se registra en cli.json"
plugin = root / "plugins/account-quota"
exports = json.loads((plugin / "package.json").read_text())["exports"]
for part in (".", "./tui", "./rpc"):
    assert (plugin / exports[part]).is_file(), f"Account Quota: falta {part}"

skills = root / "skills"
assert {path.name for path in skills.iterdir() if path.is_dir()} == expected_skills
assert not any(path.is_symlink() for path in skills.rglob("*")), "Las skills administradas no admiten symlinks"
lock = json.loads((root / "skills-lock.json").read_text())
assert lock["version"] == 1
entries = {entry["id"]: entry for entry in lock["skills"]}
assert set(entries) == expected_skills
def tree_sha256(directory):
    digest = hashlib.sha256()
    for path in sorted(path for path in directory.rglob("*") if path.is_file()):
        digest.update(path.relative_to(directory).as_posix().encode() + b"\0")
        digest.update(path.read_bytes())
        digest.update(b"\0")
    return digest.hexdigest()
for skill_id in expected_skills:
    text = (skills / skill_id / "SKILL.md").read_text()
    assert text.startswith("---\n") and "\ndescription:" in text.split("\n---\n", 1)[0], skill_id
    assert tree_sha256(skills / skill_id) == entries[skill_id]["content_sha256"], skill_id
assert "opencode/autoinvoke: false" in (skills / "skill-governance/SKILL.md").read_text()
assert entries["skill-governance"]["autoinvoke"] is False
assert (skills / "document-files/references/pdf.md").is_file()
assert (skills / "document-files/references/docx.md").is_file()
assert entries["document-files"]["runtime"]["type"] == "system"
for skill_id in ("document-files", "presentation-slides", "diagram-design"):
    for command in entries[skill_id]["runtime"]["required_commands"]:
        if command != "slides-node":  # Se verifica por ruta absoluta, incluso antes de abrir una shell nueva.
            assert shutil.which(command), f"Falta dependencia de {skill_id}: {command}"
for font in entries["document-files"]["runtime"]["required_fonts"]:
    assert subprocess.check_output(["fc-match", "-f", "%{family}", font], text=True) == font, f"Falta fuente: {font}"
assert (skills / "document-files/scripts/check_office.py").is_file()
assert (skills / "document-files/scripts/render.sh").is_file()

frontend = entries["frontend-design"]
assert frontend["source"]["commit"] == "34040c9c568585f6929bedeaad110ad08f079624"
assert frontend["license"] == "Apache-2.0"
assert (skills / "frontend-design/LICENSE.txt").is_file()
assert frontend["source"]["commit"] in (skills / "frontend-design/UPSTREAM.md").read_text()

playwright = entries["playwright-cli"]
assert playwright["source"]["commit"] == "74354ecc7a43da16d91a9bc54fa8db8283a3fcf5"
assert playwright["runtime"]["version"] == "0.1.21"
assert playwright["runtime"]["integrity"] == "sha512-FfxmVJj2wJlsxPksUO+4N7gqimPEQPajpocl2Mk97ENIGfAVZ4aElzPb5sDdGXHI9J/3Y8EtUiUTas0VsTm/sg=="
assert playwright["license"] == "Apache-2.0"
assert (skills / "playwright-cli/LICENSE").is_file()
assert len(list((skills / "playwright-cli/references").glob("*.md"))) == 10
playwright_text = (skills / "playwright-cli/SKILL.md").read_text()
assert "npm install -g" not in playwright_text and "allowed-tools:" not in playwright_text
assert playwright["source"]["commit"] in (skills / "playwright-cli/UPSTREAM.md").read_text()
data_home = pathlib.Path(os.environ.get("XDG_DATA_HOME", pathlib.Path.home() / ".local/share"))
web = entries["modern-web-guidance"]
assert web["source"]["commit"] in (skills / "modern-web-guidance/UPSTREAM.md").read_text()
for filename in web["files"]:
    assert (skills / "modern-web-guidance" / filename).is_file(), filename
web_cli = data_home / "opencode-dotfiles-v2/bin/modern-web-guidance"
def web_run(*args):
    return subprocess.check_output([web_cli, *args], text=True, timeout=30)
assert web_run("--version").strip() == web["runtime"]["version"]
assert "light-dismiss-a-dialog" in {result["id"] for result in json.loads(web_run("search", "light dismiss dialog"))}
assert "closedby" in web_run("retrieve", "light-dismiss-a-dialog")
playwright_wrapper = data_home / "opencode-dotfiles-v2/bin/playwright-cli"
assert playwright_wrapper.is_file() and os.access(playwright_wrapper, os.X_OK)
playwright_version = subprocess.check_output([playwright_wrapper, "--version"], text=True, timeout=30).strip()
assert "0.1.21" in playwright_version, playwright_version
slides_wrapper = data_home / "opencode-dotfiles-v2/bin/slides-node"
assert slides_wrapper.is_file() and os.access(slides_wrapper, os.X_OK)
slides_version = subprocess.check_output([slides_wrapper, "-p", 'new (require("pptxgenjs"))().version'], text=True, timeout=30).strip()
assert slides_version == entries["presentation-slides"]["runtime"]["version"], slides_version

binary, *args = servers["engram"]["command"]
assert pathlib.Path(binary).is_absolute() and args == ["mcp", "--tools=agent"], "Comando MCP Engram inválido"
version = subprocess.check_output([binary, "version"], text=True, timeout=15).strip()
if version != "engram 3.7.2":
    drift.append(f"se esperaba engram 3.7.2, instalado: {version}")
if servers["engram"].get("protocol") != "legacy":
    drift.append("falta protocol: legacy en el MCP Engram")
if drift:
    raise SystemExit("Diferencias con la plantilla: " + "; ".join(drift))
print(f"OK: configuración V2, {len(expected_skills)} skills fijadas, consulta web local, runtime PPTX, fuentes, Graphviz, Playwright CLI, Account Quota, Ponytail 5.3.3 y Engram 3.7.2.")
PY
if $live; then
  opencode service status
  python -I - <<'PY'
import json, subprocess, time
def api(path):
    result = json.loads(subprocess.check_output(["opencode", "api", "get", path], text=True, timeout=60))
    return result.get("data", result) if isinstance(result, dict) else result
info = api("/api/info")
print("OpenCode", info["version"])
managed_skills = {"document-files", "presentation-slides", "diagram-design", "frontend-design", "modern-web-guidance", "playwright-cli", "skill-governance"}
for attempt in range(30):
    plugins = {p.get("id", str(p["source"])): p["state"]["status"] for p in api("/api/plugin")}
    failed = [name for name, status in plugins.items() if status == "failed"]
    if failed:
        raise SystemExit("Plugins fallidos: " + ", ".join(failed))
    servers = {s["name"]: s["status"]["status"] for s in api("/api/mcp")}
    skills = {s["id"]: s for s in api("/api/skill")}
    ready = all(plugins.get(name) == "active" for name in ("engram", "ponytail", "account-quota", "architect"))
    required = {name: state for name, state in servers.items() if name != "browse"}
    ready = ready and required == {"context7": "connected", "engram": "connected", "codegraph": "disabled"}
    ready = ready and managed_skills <= set(skills)
    ready = ready and skills.get("modern-web-guidance", {}).get("autoinvoke", True) is True
    ready = ready and {"ponytail", "ponytail-review", "ponytail-audit", "ponytail-debt", "ponytail-gain", "ponytail-help"} <= set(skills)
    ready = ready and skills.get("skill-governance", {}).get("autoinvoke") is False
    if ready:
        break
    time.sleep(0.5)
print("Plugins servidor:", {name: plugins.get(name) for name in ("engram", "ponytail", "account-quota", "architect")})
print("MCP:", servers)
print("Skills administradas:", sorted(set(skills) & managed_skills))
if not ready:
    raise SystemExit("Integración pendiente. Revisa opencode api get /api/mcp; autentica Context7 en /mcps si lo solicita.")
print("OK: plugins Engram, Ponytail y Account Quota activos y conexiones MCP. Abre la TUI para ver la statusline y /quota.")
PY
fi
exit "$profile_status"
