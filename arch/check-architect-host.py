"""OpenCode 2.5: exercise Architect with /goal and isolated local providers."""
import json
import os
import shutil
import socket
import subprocess
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

source = Path(__file__).resolve().parents[1] / "templates"
providers = ["lead", "first", "second", "third"]
calls = []
finished = threading.Event()


class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        name = self.path.split("/")[1]
        calls.append(name)
        if name in ("first", "second"):
            self.send_response(429 if name == "first" else 503)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(b'{"error":{"message":"fixture busy","type":"provider_error"}}')
            return
        delta = {"role": "assistant", "content": "fixture-result" if name == "third" else "OK"}
        review = "reviewer for the session's goal" in json.dumps(req["messages"])
        if review:
            delta["content"] = json.dumps({"verdict": "done", "reason": "Scout returned fixture-result"})
        finish = "stop"
        if name == "lead" and calls.count("lead") == 1:
            assert "fixture-request" in json.dumps(req["messages"])
            assert "work_contract" in [t["function"]["name"] for t in req["tools"]]
            args = {"agent": "scout", "description": "Map callers", "prompt": "fixture-mission"}
            delta = {"role": "assistant", "tool_calls": [{"index": 0, "type": "function", "id": "call_only",
                     "function": {"name": "subagent", "arguments": json.dumps(args)}}]}
            finish = "tool_calls"
        if name == "third":
            assert "fixture-mission" in json.dumps(req["messages"])
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream" if req.get("stream") else "application/json")
        self.end_headers()
        base = {"id": "chatcmpl-fixture", "created": 1, "model": "demo"}
        if req.get("stream"):
            for part, reason in [(delta, None), ({}, finish)]:
                chunk = {**base, "object": "chat.completion.chunk",
                         "choices": [{"index": 0, "delta": part, "finish_reason": reason}]}
                self.wfile.write(("data: " + json.dumps(chunk) + "\n\n").encode())
            self.wfile.write(b"data: [DONE]\n\n")
        else:
            self.wfile.write(json.dumps({**base, "object": "chat.completion",
                "choices": [{"index": 0, "message": delta, "finish_reason": finish}]}).encode())
        if name == "lead" and review and "fixture-result" in json.dumps(req["messages"]):
            finished.set()


with tempfile.TemporaryDirectory() as temp, ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as server:
    home = Path(temp)
    config = home / ".config/opencode"
    env = {"HOME": temp, "PATH": os.environ["PATH"]}
    for key, directory in {"CONFIG": ".config", "DATA": ".local/share", "STATE": ".local/state", "CACHE": ".cache"}.items():
        env[f"XDG_{key}_HOME"] = str(home / directory)
    for plugin in ("architect", "account-quota"):
        shutil.copytree(source / "plugins" / plugin, config / "plugins" / plugin)
    cfg = json.loads((source / "opencode.jsonc").read_text())
    cfg["plugins"] = [p for p in cfg["plugins"] if isinstance(p, dict) and p["package"] in
                      ("./plugins/account-quota", "./plugins/architect")]
    cfg.pop("skills")
    cfg.pop("mcp")
    cfg["providers"] = {
        name: {"package": "@opencode/ai/providers/openai-compatible",
               "settings": {"baseURL": f"http://127.0.0.1:{server.server_port}/{name}/v1", "apiKey": "fixture"},
               "models": {"demo": {}}} for name in providers
    }
    cfg["agents"]["title"]["model"] = "lead/demo"
    # Change only the child model IDs in the isolated copy.
    routing = config / "plugins/architect/routing.js"
    with routing.open("a") as file:
        file.write('\nroutes.scout = ["first/demo#low", "second/demo", "third/demo"];\n')
    (config / "opencode.jsonc").write_text(json.dumps(cfg))
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        (config / "service.json").write_text(json.dumps({"hostname": "127.0.0.1", "port": sock.getsockname()[1]}))
    threading.Thread(target=server.serve_forever, daemon=True).start()

    def cli(*args):
        result = subprocess.run(["opencode", *args], env=env, cwd=home, text=True, stdout=subprocess.PIPE, timeout=30)
        assert result.returncode == 0, result.stdout[:500]
        return result.stdout

    def api(path, body=None):
        raw = cli("api", "get", path) if body is None else cli("api", "post", path, "--data", json.dumps(body))
        result = json.loads(raw) if raw.strip() else {}
        return result.get("data", result) if isinstance(result, dict) else result

    try:
        for _ in range(15):
            commands = {c["name"] for c in api("/api/command")}
            if "goal" in commands:
                break
        else:
            raise RuntimeError("Goal command did not load")
        assert "architect" not in commands
        for _ in range(15):
            enabled = {m["providerID"] for m in api("/api/model") if m["id"] == "demo" and m["enabled"]}
            if enabled.issuperset(providers):
                break
        else:
            raise RuntimeError("Fixture models did not load")
        agents = {a["id"]: a["name"] for a in api("/api/agent")}
        assert agents.get("Arch") == "Arch" and "architect" not in agents, agents
        model = {"providerID": "lead", "id": "demo", "variant": "medium"}
        session = api("/api/session", {"title": "Arch fixture", "agent": "Arch", "model": model})["id"]
        api(f"/api/session/{session}/command", {"name": "goal", "text": "fixture-request"})
        assert finished.wait(15), calls
        info = api(f"/api/session/{session}")
        assert info["agent"] == "Arch" and info["model"] == model
        assert [name for name in calls if name != "lead"] == providers[1:], calls
        print("OK: Architect + /goal → one Scout → 429 → 503 → success → goal review; primary model preserved:", calls)
    finally:
        server.shutdown()
        cli("service", "stop")
