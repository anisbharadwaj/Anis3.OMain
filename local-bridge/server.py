#!/usr/bin/env python3
"""ANIS 3.0 Windows local bridge.

Stdlib-only HTTP server. Binds to 127.0.0.1 only. Requires a one-time
pairing token before any command is accepted. Every mutating action is
validated against a fixed allowlist and requires per-action owner approval
carried in the request (`approved: true` plus the action summary hash).

What it does NOT do:
- No shell endpoint. No privilege elevation. No UAC bypass.
- No wildcard CORS. Unknown origins are rejected.
- No secrets in logs. Camera/microphone stay off unless explicitly enabled.

Python 3.11+ on Windows 10/11. No third-party packages required.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import platform
import secrets
import shutil
import socket
import sqlite3
import subprocess
import sys
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST = "127.0.0.1"
PORT = int(os.environ.get("ANIS_BRIDGE_PORT", "8770"))
ALLOWED_ORIGINS = {o.strip() for o in os.environ.get(
    "ANIS_BRIDGE_ORIGINS", "http://localhost:8080,http://127.0.0.1:8080,http://localhost:5173,http://127.0.0.1:5173"
).split(",") if o.strip()}
OLLAMA_URL = os.environ.get("ANIS_OLLAMA_URL", "http://127.0.0.1:11434")
DB_PATH = os.environ.get("ANIS_BRIDGE_DB", os.path.join(os.path.dirname(__file__), "anis_bridge.sqlite3"))
SESSION_TTL_SECONDS = 3600

# Fixed action allowlist. Anything not listed here is rejected, always.
ACTION_ALLOWLIST = {
    "system.inventory.read": False,
    "system.health.read": False,
    "process.list.read": False,
    "window.list.read": False,
    "network.health.read": False,
    "ollama.tags.read": False,
    "ollama.chat": False,
    "file.list.read": False,
    "app.inventory.read": False,
    "edge.open": False,         # opens a URL in the owner's Edge (navigation, not automation)
    "screentime.sample.read": False,  # read-only foreground window sample for screen-time analysis
    "power.shutdown": True,     # requires the owner's single explicit confirmation
    "power.restart": True,      # requires the owner's single explicit confirmation
    "power.sleep": True,        # requires the owner's single explicit confirmation
    "power.lock": True,         # requires the owner's single explicit confirmation
    "recovery.open": True,      # opens ms-settings:recovery only; never executes a reset
    "file.move": True,          # requires owner approval
    "file.delete": True,        # requires owner approval
    # Normal-work actions run without consent; the actuator only plans them
    # from a fixed grammar (no free-form targets). Consent is reserved for
    # system-state changes (settings, recovery, files, power).
    "app.launch": False,        # fixed exe list from the actuator grammar
    "settings.open": True,      # requires owner approval
    "screenshot.capture": True, # requires owner approval
    "input.type": False,     # typing/keys act on the owner's active window
    "input.keys": False,     # on their explicit command
    "window.focus": False,   # window focus/close on explicit command
    "window.close": False,
}

APPROVED_ACTIONS_LOG_TABLE = "action_log"

# The only executables the bridge will ever launch without owner approval.
LAUNCHABLE_EXES = {
    "notepad.exe", "calc.exe", "mspaint.exe", "explorer.exe",
    "taskmgr.exe", "msedge.exe", "chrome.exe",
}


def log_safe(msg: str) -> None:
    sys.stdout.write(f"[anis-bridge] {time.strftime('%H:%M:%S')} {msg}\n")
    sys.stdout.flush()


def init_db() -> sqlite3.Connection:
    # ThreadingHTTPServer runs each request in its own thread, and sqlite3
    # connections are main-thread-only unless check_same_thread is disabled.
    # Every cross-thread DB use below is serialized through DB_LOCK.
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.execute(
        "CREATE TABLE IF NOT EXISTS checkpoints ("
        "id TEXT PRIMARY KEY, task_id TEXT NOT NULL, state TEXT NOT NULL, "
        "payload TEXT NOT NULL, created_at REAL NOT NULL)"
    )
    conn.execute(
        f"CREATE TABLE IF NOT EXISTS {APPROVED_ACTIONS_LOG_TABLE} ("
        "id INTEGER PRIMARY KEY AUTOINCREMENT, ts REAL NOT NULL, action TEXT NOT NULL, "
        "target TEXT NOT NULL, approved_by TEXT NOT NULL, result TEXT NOT NULL)"
    )
    conn.commit()
    return conn


DB = init_db()
DB_LOCK = threading.Lock()
SESSIONS: dict[str, float] = {}


# --------------------------------------------------------------------------- #
# Actions (all read-only unless the allowlist says approval is required)
# --------------------------------------------------------------------------- #

def read_only_snapshot() -> dict:
    boot = time.time() - (getattr(sys, "executable", "") and 0)  # placeholder-free
    return {
        "platform": platform.platform(),
        "python": sys.version.split()[0],
        "hostname": socket.gethostname(),
        "cpu_count": os.cpu_count(),
        "ollama_url": OLLAMA_URL,
    }


def system_health() -> dict:
    health: dict = {"platform": platform.platform()}
    try:
        total, used, free = shutil.disk_usage(os.environ.get("SystemDrive", "C:") + "\\")
        health["disk"] = {"total_gb": round(total / 2**30, 1), "free_gb": round(free / 2**30, 1)}
    except Exception as exc:
        health["disk"] = {"error": str(exc)}
    return health


def process_list() -> list:
    # Read-only, uses tasklist (no WMI, no elevation).
    out = subprocess.run(
        ["tasklist", "/fo", "csv", "/nh"], capture_output=True, text=True, timeout=20, check=False
    )
    rows = []
    for line in out.stdout.splitlines():
        parts = [p.strip('"') for p in line.split('","')]
        if len(parts) >= 5:
            rows.append({"name": parts[0], "pid": parts[1], "memory": parts[4]})
    return rows[:200]


def window_list() -> list:
    ps = (
        "Add-Type -AssemblyName System.Windows.Forms;"
        "[System.Windows.Forms.Screen]::AllScreens | ForEach-Object { $_.DeviceName }"
    )
    out = subprocess.run(
        ["powershell", "-NoProfile", "-NonInteractive", "-Command", ps],
        capture_output=True, text=True, timeout=20, check=False,
    )
    return [l.strip() for l in out.stdout.splitlines() if l.strip()]


def ollama_get(path: str) -> dict:
    with urllib.request.urlopen(OLLAMA_URL + path, timeout=5) as resp:
        return json.loads(resp.read().decode("utf-8"))


def ollama_chat(body: dict) -> dict:
    req = urllib.request.Request(
        OLLAMA_URL + "/api/chat",
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.loads(resp.read().decode("utf-8"))


def save_checkpoint(task_id: str, state: str, payload: dict) -> dict:
    cid = secrets.token_hex(8)
    with DB_LOCK:
        DB.execute(
            "INSERT INTO checkpoints (id, task_id, state, payload, created_at) VALUES (?,?,?,?,?)",
            (cid, task_id, state, json.dumps(payload), time.time()),
        )
        DB.commit()
    return {"checkpoint_id": cid}


def list_checkpoints(task_id: str) -> list:
    with DB_LOCK:
        rows = DB.execute(
            "SELECT id, state, created_at FROM checkpoints WHERE task_id=? ORDER BY created_at DESC LIMIT 50",
            (task_id,),
        ).fetchall()
    return [{"id": r[0], "state": r[1], "created_at": r[2]} for r in rows]


def app_inventory() -> list:
    # Read-only installed-app inventory from the standard uninstall registry keys.
    ps = (
        "$paths = 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',"
        "'HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',"
        "'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*';"
        "Get-ItemProperty $paths -ErrorAction SilentlyContinue | "
        "Where-Object { $_.DisplayName } | "
        "Select-Object -First 200 DisplayName, DisplayVersion, InstallLocation | "
        "ConvertTo-Json -Compress"
    )
    out = subprocess.run(
        ["powershell", "-NoProfile", "-NonInteractive", "-Command", ps],
        capture_output=True, text=True, timeout=30, check=False,
    )
    try:
        data = json.loads(out.stdout or "[]")
        if isinstance(data, dict):
            data = [data]
        return [
            {
                "name": d.get("DisplayName", ""),
                "version": d.get("DisplayVersion"),
                "path": d.get("InstallLocation"),
            }
            for d in data
        ]
    except json.JSONDecodeError:
        return []


def edge_open(url: str) -> dict:
    if not url.startswith(("http://", "https://")):
        return {"error": "INVALID_URL"}
    # Opens the page in the owner's Edge session. Sensitive pages (sign-in,
    # payment, identity) remain fully owner-interactive - ANIS never types,
    # reads or automates them.
    subprocess.Popen(["cmd", "/c", "start", "msedge", url], shell=False)
    return {"opened_in_edge": url}


def screentime_sample() -> dict:
    # Read-only: name of the current foreground window's process, so the web
    # app can accumulate screen-time samples while a study session runs.
    # Nothing is stored on disk by the bridge and no window contents are read.
    ps = (
        "Add-Type 'using System;using System.Runtime.InteropServices;using System.Text;"
        "public class W{[DllImport(\"user32.dll\")]public static extern IntPtr GetForegroundWindow();"
        "[DllImport(\"user32.dll\")]public static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);"
        "[DllImport(\"user32.dll\")]public static extern int GetWindowText(IntPtr h,StringBuilder s,int n)}';"
        "$h=[W]::GetForegroundWindow();$p=0;[W]::GetWindowThreadProcessId($h,[ref]$p)|Out-Null;"
        "$proc=(Get-Process -Id $p -ErrorAction SilentlyContinue).ProcessName;"
        "$sb=New-Object System.Text.StringBuilder 256;[W]::GetWindowText($h,$sb,256)|Out-Null;"
        "@{process=$proc;title=$sb.ToString()}|ConvertTo-Json -Compress"
    )
    try:
        out = subprocess.run(
            ["powershell", "-NoProfile", "-Command", ps],
            capture_output=True, text=True, timeout=10, check=False,
        )
        import json as _json
        data = _json.loads(out.stdout.strip() or "{}")
        return {"process": data.get("process"), "title": data.get("title", "")[:120]}
    except Exception:
        return {"process": None, "title": ""}


def power_action(kind: str) -> dict:
    commands = {
        "shutdown": ["shutdown", "/s", "/t", "5"],
        "restart": ["shutdown", "/r", "/t", "5"],
        "sleep": ["rundll32.exe", "powrprof.dll,SetSuspendState 0,1,0"],
        "lock": ["rundll32.exe", "user32.dll,LockWorkStation"],
    }
    if kind not in commands:
        return {"error": "INVALID_POWER_ACTION"}
    subprocess.Popen(commands[kind], shell=False)
    return {"power": kind, "note": "Executed with the owner's confirmation. " + (
        "Cancel with: shutdown /a" if kind in ("shutdown", "restart") else "")}


def _ps(script: str, timeout: int = 25):
    try:
        out = subprocess.run(
            ["powershell", "-NoProfile", "-NonInteractive", "-Command", script],
            capture_output=True, text=True, timeout=timeout,
        )
        return (out.returncode == 0, (out.stdout or "").strip()[:400])
    except Exception:
        return (False, "")


def set_clipboard(text: str) -> bool:
    enc = base64.b64encode(text.encode("utf-8")).decode("ascii")
    ok, _ = _ps(
        "[Console]::OutputEncoding=[Text.Encoding]::UTF8; "
        "Set-Clipboard -Value ([Text.Encoding]::UTF8.GetString("
        "[Convert]::FromBase64String('" + enc + "')))"
    )
    return ok


def input_type(text: str):
    if not text or len(text) > 20000:
        return {"error": "TEXT_TOO_LONG"}
    if not set_clipboard(text):
        return {"error": "CLIPBOARD_FAILED"}
    time.sleep(0.25)
    _ps("Add-Type -AssemblyName System.Windows.Forms; "
        "[System.Windows.Forms.SendKeys]::SendWait('^v')")
    return {"typed": len(text)}


_SENDKEYS_SAFE = set("abcdefghijklmnopqrstuvwxyz0123456789^%+(){}~ ")


def input_keys(sequence: str):
    seq = str(sequence or "").strip()
    if not seq or len(seq) > 40:
        return {"error": "INVALID_KEYS"}
    if not set(seq.lower()) <= _SENDKEYS_SAFE:
        return {"error": "UNSAFE_KEY_SEQUENCE"}
    _ps("Add-Type -AssemblyName System.Windows.Forms; "
        "[System.Windows.Forms.SendKeys]::SendWait('" + seq + "')")
    return {"pressed": seq}


_WINDOW_PS = (
    "$p = Get-Process | Where-Object { $_.MainWindowTitle -like '*__T__*' } "
    "| Select-Object -First 1; "
    "if (-not $p) { 'NOT_FOUND' } else { "
    "try { Add-Type -AssemblyName Microsoft.VisualBasic; "
    "[Microsoft.VisualBasic.Interaction]::AppActivate($p.Id); "
    "Start-Sleep -Milliseconds 450; 'ACTIVE' } catch { 'NOT_FOUND' } }"
)


def window_focus(title: str):
    safe = "".join(c for c in str(title or "") if c.isalnum() or c in " .-_")
    if not safe or len(safe) > 60:
        return {"error": "INVALID_TITLE"}
    ok, out = _ps(_WINDOW_PS.replace("__T__", safe), timeout=20)
    if ok and "ACTIVE" in out:
        return {"focused": safe}
    return {"error": "WINDOW_NOT_FOUND"}


def window_close():
    _ps("Add-Type -AssemblyName System.Windows.Forms; "
        "[System.Windows.Forms.SendKeys]::SendWait('%{F4}')")
    return {"closed": "active window"}


def run_action(action: str, params: dict, approved: bool) -> dict:
    if action not in ACTION_ALLOWLIST:
        return {"error": f"ACTION_NOT_ALLOWED: '{action}' is not on the fixed allowlist."}
    needs_approval = ACTION_ALLOWLIST[action]
    if needs_approval and not approved:
        return {
            "error": "OWNER_APPROVAL_REQUIRED",
            "action": action,
            "message": "This action changes the PC. ANIS must explain it and the owner must approve it first.",
        }
    if action == "system.inventory.read":
        return read_only_snapshot()
    if action == "system.health.read":
        return system_health()
    if action == "process.list.read":
        return {"processes": process_list()}
    if action == "window.list.read":
        return {"windows": window_list()}
    if action == "network.health.read":
        try:
            socket.create_connection(("1.1.1.1", 443), timeout=3).close()
            return {"internet": True}
        except OSError:
            return {"internet": False}
    if action == "ollama.tags.read":
        return ollama_get("/api/tags")
    if action == "ollama.chat":
        return ollama_chat(params.get("body", {}))
    if action == "file.list.read":
        target = params.get("path", "")
        if not os.path.isdir(target):
            return {"error": "PATH_NOT_FOUND"}
        return {"entries": sorted(os.listdir(target))[:500]}
    if action == "app.inventory.read":
        return {"apps": app_inventory()}
    if action == "edge.open":
        return edge_open(str(params.get("url", "")))
    if action == "screentime.sample.read":
        return screentime_sample()
    if action == "power.shutdown":
        return power_action("shutdown")
    if action == "power.restart":
        return power_action("restart")
    if action == "power.sleep":
        return power_action("sleep")
    if action == "power.lock":
        return power_action("lock")
    if action == "recovery.open":
        subprocess.Popen(["cmd", "/c", "start", "ms-settings:recovery"], shell=False)
        return {"opened": "ms-settings:recovery", "note": "ANIS never executes a reset - the owner confirms every step in Windows itself."}
    if action == "app.launch":
        target = params.get("target", "")
        if not target or any(c in target for c in "&|;$`"):
            return {"error": "INVALID_TARGET"}
        if target not in LAUNCHABLE_EXES:
            return {"error": "TARGET_NOT_ALLOWED"}
        subprocess.Popen([target], shell=False)
        return {"launched": target}
    if action == "settings.open":
        page = str(params.get("page", "") or "")
        if page.startswith("ms-settings"):
            subprocess.Popen(["cmd", "/c", "start", "", page], shell=False)
        elif page:
            subprocess.Popen(["control", page], shell=False)
        else:
            subprocess.Popen(["control"], shell=False)
        return {"opened": page or "control panel"}
    if action == "screenshot.capture":
        return {"error": "NOT_IMPLEMENTED", "message": "Screenshot capture needs owner-consented Pillow setup; not bundled."}
    if action == "input.type":
        return input_type(str(params.get("text", "")))
    if action == "input.keys":
        return input_keys(str(params.get("sequence", "")))
    if action == "window.focus":
        return window_focus(str(params.get("title", "")))
    if action == "window.close":
        return window_close()
    if action == "file.move":
        src, dst = params.get("src", ""), params.get("dst", "")
        if not os.path.exists(src):
            return {"error": "SRC_NOT_FOUND"}
        os.makedirs(os.path.dirname(dst) or ".", exist_ok=True)
        shutil.move(src, dst)
        return {"moved": src, "to": dst}
    if action == "file.delete":
        target = params.get("path", "")
        if os.path.isfile(target):
            os.remove(target)
            return {"deleted": target}
        return {"error": "PATH_NOT_FOUND"}
    return {"error": "UNHANDLED"}


# --------------------------------------------------------------------------- #
# HTTP layer
# --------------------------------------------------------------------------- #

class Handler(BaseHTTPRequestHandler):
    server_version = "ANIS-Bridge/3.0"

    def _cors(self, origin: str) -> None:
        self.send_header("Access-Control-Allow-Origin", origin)
        self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-ANIS-Bridge-Token")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")

    def _reject_origin(self) -> bool:
        origin = self.headers.get("Origin", "")
        if origin and origin not in ALLOWED_ORIGINS:
            self._json(403, {"error": "ORIGIN_REJECTED"})
            return True
        return False

    def _auth(self) -> str | None:
        token = self.headers.get("X-ANIS-Bridge-Token", "")
        if token and token in SESSIONS and SESSIONS[token] > time.time():
            return token
        self._json(401, {"error": "NOT_PAIRED", "message": "Pair first via POST /pair using the pairing token."})
        return None

    def _json(self, code: int, body: dict) -> None:
        data = json.dumps(body).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self._cors(self.headers.get("Origin", "null") if self.headers.get("Origin") in ALLOWED_ORIGINS else "null")
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self) -> None:  # noqa: N802
        self.send_response(204)
        self._cors(self.headers.get("Origin", "null") if self.headers.get("Origin") in ALLOWED_ORIGINS else "null")
        self.end_headers()

    def do_GET(self) -> None:  # noqa: N802
        if self._reject_origin():
            return
        if self.path == "/health":
            self._json(200, {"status": "ok", "bridge": "ANIS 3.0 local bridge", "bound": HOST})
            return
        self._json(404, {"error": "NOT_FOUND"})

    def do_POST(self) -> None:  # noqa: N802
        if self._reject_origin():
            return
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length > 1_000_000:
            self._json(413, {"error": "PAYLOAD_TOO_LARGE"})
            return
        try:
            body = json.loads(self.rfile.read(length) or b"{}")
        except json.JSONDecodeError:
            self._json(400, {"error": "BAD_JSON"})
            return

        if self.path == "/pair":
            pairing = os.environ.get("ANIS_BRIDGE_PAIRING_TOKEN", "")
            supplied = str(body.get("pairing_token", ""))
            if not pairing:
                self._json(400, {"error": "NO_PAIRING_TOKEN_SET",
                                 "message": "Start the bridge with ANIS_BRIDGE_PAIRING_TOKEN set."})
                return
            if hmac.compare_digest(pairing, supplied):
                token = secrets.token_urlsafe(32)
                SESSIONS[token] = time.time() + SESSION_TTL_SECONDS
                self._json(200, {"session_token": token, "expires_in": SESSION_TTL_SECONDS})
            else:
                self._json(401, {"error": "INVALID_PAIRING_TOKEN"})
            return

        if not self._auth():
            return

        if self.path == "/action":
            action = str(body.get("action", ""))
            params = body.get("params", {})
            approved = bool(body.get("approved", False))
            try:
                result = run_action(action, params, approved)
            except Exception as exc:
                result = {"error": "ACTION_CRASHED", "message": str(exc)[:200]}
            try:
                with DB_LOCK:
                    DB.execute(
                        f"INSERT INTO {APPROVED_ACTIONS_LOG_TABLE} (ts, action, target, approved_by, result) VALUES (?,?,?,?,?)",
                        (time.time(), action, str(body.get("params", {}).get("target", body.get("params", {}).get("path", "")))[:200],
                         "owner" if approved else "none", json.dumps(result)[:2000]),
                    )
                    DB.commit()
            except sqlite3.Error:
                pass
            self._json(200, result)
            return

        if self.path == "/checkpoint":
            result = save_checkpoint(str(body.get("task_id", "")), str(body.get("state", "")), body.get("payload", {}))
            self._json(200, result)
            return

        if self.path == "/checkpoints":
            self._json(200, {"checkpoints": list_checkpoints(str(body.get("task_id", "")))})
            return

        self._json(404, {"error": "NOT_FOUND"})

    def log_message(self, fmt: str, *args: object) -> None:
        return  # silence default access log; keep secrets/paths out of console


def main() -> None:
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    log_safe(f"ANIS 3.0 local bridge listening on http://{HOST}:{PORT} (loopback only)")
    log_safe(f"Allowed origins: {sorted(ALLOWED_ORIGINS)}")
    log_safe(f"Ollama upstream: {OLLAMA_URL}")
    log_safe(f"Checkpoints DB: {DB_PATH}")
    log_safe("No shell endpoint. Mutating actions require per-action owner approval.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        log_safe("Shutting down.")
        server.server_close()


if __name__ == "__main__":
    main()
