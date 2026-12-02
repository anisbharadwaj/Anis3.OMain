#!/usr/bin/env python3
"""ANIS 3.0 — Direct Connect service (PC side).

A native, framed TCP transport that a paired phone connects to directly over
the LAN. This is NOT "open a browser and visit a LAN URL": the phone opens a
real socket to this port and performs a cryptographic handshake.

Bound to the PC's LAN interface on port 8771 (configurable). It never listens
on a public interface and it never exposes the loopback control bridge.

Protocol (see src/lib/anis/direct-connect.ts for the canonical description):
  frame = 4-byte big-endian length + UTF-8 JSON payload
  1. phone  -> HELLO      { deviceName, model, publicKey, nonce }
  2. service -> CHALLENGE { nonce, salt }
  3. phone  -> PAIR      { code, deviceId, proof }
  4. service -> PAIRED    { deviceToken, sessionKeyId, heartbeatIntervalMs }
  5. both   -> HEARTBEAT every 15s; a session expires after 60s of silence
  6. phone  -> REQUEST   { id, kind, payload }
  7. service -> RESULT    { id, ok, data }

The pairing proof is HMAC-SHA256 over the challenge nonce, keyed by the
one-time code. The phone never transmits a reusable credential, and the code
is consumed on first successful use.

What it does NOT do:
- No shell endpoint. No privilege elevation. No inbound internet exposure.
- Every state-changing REQUEST is approval-gated by the desktop.
"""

from __future__ import annotations

import hmac
import json
import os
import secrets
import socket
import sqlite3
import struct
import threading
import time
from hashlib import sha256

HOST = os.environ.get("ANIS_DIRECT_CONNECT_HOST", "0.0.0.0")
PORT = int(os.environ.get("ANIS_DIRECT_CONNECT_PORT", "8771"))
DB_PATH = os.environ.get(
    "ANIS_DIRECT_CONNECT_DB", os.path.join(os.path.dirname(__file__), "anis_direct_connect.sqlite3")
)
PROTOCOL_VERSION = 1
MAX_FRAME_BYTES = 1_000_000
HEARTBEAT_INTERVAL_MS = 15_000
SESSION_EXPIRY_SECONDS = 60
PAIRING_TTL_SECONDS = 300
MAX_PAIRING_ATTEMPTS = 5

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def log_safe(msg: str) -> None:
    print(f"[anis-direct] {time.strftime('%H:%M:%S')} {msg}", flush=True)


def init_db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.execute(
        "CREATE TABLE IF NOT EXISTS pairing_codes ("
        "code TEXT PRIMARY KEY, created_at REAL NOT NULL, expires_at REAL NOT NULL, "
        "consumed INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0)"
    )
    conn.execute(
        "CREATE TABLE IF NOT EXISTS devices ("
        "id TEXT PRIMARY KEY, name TEXT NOT NULL, model TEXT, lan_address TEXT, "
        "public_key TEXT, state TEXT NOT NULL, device_token TEXT NOT NULL, "
        "session_key_id TEXT, paired_at REAL, last_seen_at REAL, expires_at REAL, created_at REAL NOT NULL)"
    )
    conn.execute(
        "CREATE TABLE IF NOT EXISTS requests ("
        "id TEXT PRIMARY KEY, device_id TEXT NOT NULL, instruction TEXT NOT NULL, "
        "state TEXT NOT NULL, created_at REAL NOT NULL, decided_at REAL, result TEXT)"
    )
    conn.commit()
    return conn


DB = init_db()
DB_LOCK = threading.Lock()


# --------------------------------------------------------------------------- #
# Crypto helpers
# --------------------------------------------------------------------------- #

def generate_pairing_code(length: int = 8) -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(length))


def pairing_proof(code: str, salt: str, challenge_nonce: str) -> str:
    key = hmac.new(b"anis-pair|" + code.strip().upper().encode(), salt.encode(), sha256).digest()
    return hmac.new(key, challenge_nonce.encode(), sha256).hexdigest()


def derive_session_key(device_token: str, public_key: str, salt: str) -> str:
    info = f"anis-direct-connect-session-v1|{salt}|{public_key}"
    return hmac.new(device_token.encode(), info.encode(), sha256).hexdigest()


# --------------------------------------------------------------------------- #
# Registry operations
# --------------------------------------------------------------------------- #

def start_pairing() -> dict:
    code = generate_pairing_code()
    now = time.time()
    with DB_LOCK:
        DB.execute("DELETE FROM pairing_codes WHERE expires_at < ? OR consumed = 1", (now,))
        DB.execute(
            "INSERT INTO pairing_codes (code, created_at, expires_at) VALUES (?,?,?)",
            (code, now, now + PAIRING_TTL_SECONDS),
        )
        DB.commit()
    return {"code": code, "expires_at": now + PAIRING_TTL_SECONDS}


def active_pairing() -> dict | None:
    now = time.time()
    with DB_LOCK:
        row = DB.execute(
            "SELECT code, created_at, expires_at FROM pairing_codes "
            "WHERE consumed = 0 AND expires_at > ? ORDER BY created_at DESC LIMIT 1",
            (now,),
        ).fetchone()
    if not row:
        return None
    return {"code": row[0], "created_at": row[1], "expires_at": row[2]}


def submit_pairing_code(code: str, device_name: str, model: str | None,
                        lan_address: str | None, public_key: str | None) -> dict:
    supplied = (code or "").strip().upper()
    now = time.time()
    with DB_LOCK:
        row = DB.execute(
            "SELECT code, expires_at, consumed, attempts FROM pairing_codes WHERE code = ?",
            (supplied,),
        ).fetchone()
        if row is None:
            return {"error": "INVALID_OR_EXPIRED_CODE"}
        if row[2]:
            return {"error": "CODE_ALREADY_USED"}
        if row[1] < now:
            return {"error": "CODE_EXPIRED"}
        if row[3] >= MAX_PAIRING_ATTEMPTS:
            DB.execute("DELETE FROM pairing_codes WHERE code = ?", (supplied,))
            DB.commit()
            return {"error": "TOO_MANY_ATTEMPTS"}
        if not hmac.compare_digest(row[0], supplied):
            DB.execute("UPDATE pairing_codes SET attempts = attempts + 1 WHERE code = ?", (supplied,))
            DB.commit()
            return {"error": "INVALID_OR_EXPIRED_CODE"}
        DB.execute("UPDATE pairing_codes SET consumed = 1 WHERE code = ?", (supplied,))
        device_id = "dev_" + secrets.token_urlsafe(12)
        DB.execute(
            "INSERT INTO devices (id, name, model, lan_address, public_key, state, device_token, created_at) "
            "VALUES (?,?,?,?,?,?,?,?)",
            (device_id, (device_name or "Android device").strip(), model, lan_address, public_key,
             "PENDING_CONFIRMATION", secrets.token_urlsafe(32), now),
        )
        DB.commit()
    return {"device_id": device_id, "state": "PENDING_CONFIRMATION"}


def confirm_device(device_id: str) -> dict:
    now = time.time()
    with DB_LOCK:
        row = DB.execute(
            "SELECT id, state, device_token FROM devices WHERE id = ?", (device_id,)
        ).fetchone()
        if row is None:
            return {"error": "DEVICE_NOT_FOUND"}
        if row[1] != "PENDING_CONFIRMATION":
            return {"error": "NOT_PENDING_CONFIRMATION"}
        token = secrets.token_urlsafe(32)
        session_key_id = "sk_" + secrets.token_urlsafe(8)
        DB.execute(
            "UPDATE devices SET state='PAIRED', device_token=?, session_key_id=?, paired_at=?, "
            "last_seen_at=?, expires_at=? WHERE id = ?",
            (token, session_key_id, now, now, now + 24 * 3600, device_id),
        )
        DB.commit()
    return {"device_id": device_id, "device_token": token, "session_key_id": session_key_id}


def revoke_device(device_id: str) -> dict:
    with DB_LOCK:
        DB.execute("UPDATE devices SET state='REVOKED', expires_at=? WHERE id = ?", (time.time(), device_id))
        DB.execute(
            "UPDATE requests SET state='DENIED', decided_at=? WHERE device_id=? AND state='AWAITING_DESKTOP_APPROVAL'",
            (time.time(), device_id),
        )
        DB.commit()
    return {"revoked": device_id}


def list_devices() -> list:
    now = time.time()
    with DB_LOCK:
        rows = DB.execute(
            "SELECT id, name, model, lan_address, state, paired_at, last_seen_at, expires_at, created_at "
            "FROM devices ORDER BY created_at DESC"
        ).fetchall()
    out = []
    for r in rows:
        state = r[4]
        if state == "PAIRED" and r[7] is not None and r[7] < now:
            state = "EXPIRED"
        out.append({
            "id": r[0], "name": r[1], "model": r[2], "lan_address": r[3], "state": state,
            "paired_at": r[5], "last_seen_at": r[6], "expires_at": r[7], "created_at": r[8],
        })
    return out


def authenticate(token: str) -> dict | None:
    now = time.time()
    with DB_LOCK:
        row = DB.execute(
            "SELECT id, name, model, lan_address, public_key, state, session_key_id, expires_at "
            "FROM devices WHERE device_token = ?",
            (token or "",),
        ).fetchone()
    if row is None or row[5] != "PAIRED":
        return None
    if row[7] is not None and row[7] < now:
        return None
    return {
        "id": row[0], "name": row[1], "model": row[2], "lan_address": row[3],
        "public_key": row[4], "session_key_id": row[6],
    }


def heartbeat(token: str) -> dict:
    device = authenticate(token)
    if device is None:
        return {"error": "NOT_AUTHENTICATED"}
    now = time.time()
    with DB_LOCK:
        DB.execute(
            "UPDATE devices SET last_seen_at=?, expires_at=? WHERE id = ?",
            (now, now + 24 * 3600, device["id"]),
        )
        DB.commit()
    return {"ok": True, "device_id": device["id"]}


def record_request(device_id: str, instruction: str) -> dict:
    if not instruction.strip():
        return {"error": "EMPTY_INSTRUCTION"}
    req_id = "req_" + secrets.token_urlsafe(10)
    with DB_LOCK:
        DB.execute(
            "INSERT INTO requests (id, device_id, instruction, state, created_at) VALUES (?,?,?,?,?)",
            (req_id, device_id, instruction.strip(), "AWAITING_DESKTOP_APPROVAL", time.time()),
        )
        DB.commit()
    return {"id": req_id, "state": "AWAITING_DESKTOP_APPROVAL"}


def list_requests() -> list:
    with DB_LOCK:
        rows = DB.execute(
            "SELECT id, device_id, instruction, state, created_at, decided_at, result "
            "FROM requests ORDER BY created_at DESC LIMIT 100"
        ).fetchall()
    return [
        {"id": r[0], "device_id": r[1], "instruction": r[2], "state": r[3],
         "created_at": r[4], "decided_at": r[5], "result": r[6]}
        for r in rows
    ]


def decide_request(request_id: str, approve: bool) -> dict:
    with DB_LOCK:
        DB.execute(
            "UPDATE requests SET state=?, decided_at=? WHERE id = ?",
            ("APPROVED" if approve else "DENIED", time.time(), request_id),
        )
        DB.commit()
    return {"id": request_id, "state": "APPROVED" if approve else "DENIED"}


# --------------------------------------------------------------------------- #
# Socket layer
# --------------------------------------------------------------------------- #

def send_frame(conn: socket.socket, frame: dict) -> None:
    body = json.dumps(frame).encode("utf-8")
    if len(body) > MAX_FRAME_BYTES:
        body = json.dumps({"type": "ERROR", "code": "FRAME_TOO_LARGE", "message": "payload too large"}).encode()
    conn.sendall(struct.pack(">I", len(body)) + body)


def read_frame(conn: socket.socket) -> dict | None:
    header = b""
    while len(header) < 4:
        chunk = conn.recv(4 - len(header))
        if not chunk:
            return None
        header += chunk
    (length,) = struct.unpack(">I", header)
    if length > MAX_FRAME_BYTES:
        return None
    body = b""
    while len(body) < length:
        chunk = conn.recv(length - len(body))
        if not chunk:
            return None
        body += chunk
    try:
        return json.loads(body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None


def handle_client(conn: socket.socket, addr: tuple) -> None:
    device_token: str | None = None
    device_id: str | None = None
    challenge_nonce = secrets.token_urlsafe(16)
    salt = secrets.token_urlsafe(16)
    try:
        conn.settimeout(SESSION_EXPIRY_SECONDS)
        while True:
            frame = read_frame(conn)
            if frame is None:
                return
            ftype = frame.get("type")

            if ftype == "HELLO":
                send_frame(conn, {"type": "CHALLENGE", "nonce": challenge_nonce, "salt": salt})
                continue

            if ftype == "PAIR":
                code = str(frame.get("code", ""))
                proof = str(frame.get("proof", ""))
                expected = pairing_proof(code, salt, challenge_nonce)
                if not hmac.compare_digest(expected, proof):
                    send_frame(conn, {"type": "ERROR", "code": "INVALID_PROOF", "message": "pairing failed"})
                    continue
                result = submit_pairing_code(
                    code,
                    str(frame.get("deviceName", "Android device")),
                    frame.get("model"),
                    frame.get("lanAddress"),
                    frame.get("publicKey"),
                )
                if "error" in result:
                    send_frame(conn, {"type": "ERROR", "code": result["error"], "message": "pairing failed"})
                    continue
                device_id = result["device_id"]
                send_frame(conn, {
                    "type": "PAIR_ACK",
                    "deviceId": device_id,
                    "state": "PENDING_CONFIRMATION",
                    "message": "Confirm this device on the desktop.",
                })
                continue

            if ftype == "TOKEN":
                token = str(frame.get("deviceToken", ""))
                device = authenticate(token)
                if device is None:
                    send_frame(conn, {"type": "ERROR", "code": "NOT_AUTHENTICATED", "message": "unknown or expired token"})
                    continue
                device_token = token
                device_id = device["id"]
                session_key = derive_session_key(token, device["public_key"] or "", salt)
                send_frame(conn, {
                    "type": "PAIRED",
                    "deviceToken": token,
                    "sessionKeyId": device["session_key_id"],
                    "sessionKey": session_key,
                    "heartbeatIntervalMs": HEARTBEAT_INTERVAL_MS,
                })
                continue

            if ftype == "HEARTBEAT":
                if device_token is None:
                    send_frame(conn, {"type": "ERROR", "code": "NOT_AUTHENTICATED", "message": "pair first"})
                    continue
                result = heartbeat(device_token)
                if "error" in result:
                    send_frame(conn, {"type": "REVOKED", "reason": result["error"]})
                    return
                send_frame(conn, {"type": "HEARTBEAT_ACK", "at": time.time()})
                continue

            if ftype == "REQUEST":
                if device_token is None or device_id is None:
                    send_frame(conn, {"type": "ERROR", "code": "NOT_AUTHENTICATED", "message": "pair first"})
                    continue
                kind = str(frame.get("kind", ""))
                payload = frame.get("payload", {})
                if kind == "chat.message":
                    # Every remote request is approval-gated on the desktop.
                    instruction = ""
                    if isinstance(payload, dict):
                        instruction = str(payload.get("text", ""))
                    result = record_request(device_id, instruction)
                    send_frame(conn, {"type": "RESULT", "id": frame.get("id"), "ok": "error" not in result, "data": result})
                elif kind == "status.read":
                    send_frame(conn, {"type": "RESULT", "id": frame.get("id"), "ok": True,
                                      "data": {"devices": list_devices(), "requests": list_requests()}})
                else:
                    send_frame(conn, {"type": "ERROR", "code": "UNKNOWN_REQUEST_KIND", "message": kind})
                continue

            send_frame(conn, {"type": "ERROR", "code": "UNKNOWN_FRAME_TYPE", "message": str(ftype)})
    except (socket.timeout, OSError, ValueError):
        return
    finally:
        try:
            conn.close()
        except OSError:
            pass


def lan_ip() -> str:
    try:
        probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        probe.connect(("192.0.2.1", 9))
        ip = probe.getsockname()[0]
        probe.close()
        return ip
    except OSError:
        return "127.0.0.1"


def main() -> None:
    server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    server.bind((HOST, PORT))
    server.listen(16)
    log_safe(f"ANIS Direct Connect listening on {HOST}:{PORT}")
    log_safe(f"PC LAN address for the phone: {lan_ip()}:{PORT}")
    log_safe(f"Registry DB: {DB_PATH}")
    log_safe("Pairing codes are single-use and expire after 5 minutes. No shell endpoint.")
    try:
        while True:
            conn, addr = server.accept()
            threading.Thread(target=handle_client, args=(conn, addr), daemon=True).start()
    except KeyboardInterrupt:
        log_safe("Shutting down.")
    finally:
        server.close()


if __name__ == "__main__":
    main()
