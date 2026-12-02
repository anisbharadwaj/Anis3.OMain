# ANIS 3.0 — Windows Local Bridge

A stdlib-only Python HTTP sidecar for capabilities a browser cannot safely do:
Ollama connectivity, read-only Windows diagnostics, and owner-approved desktop
actions with checkpoints.

## Security model

- Binds to `127.0.0.1` only — never reachable from the network.
- One-time pairing: start with `ANIS_BRIDGE_PAIRING_TOKEN` set; the web app
  exchanges it for an expiring session token (`POST /pair`).
- Unknown `Origin` headers are rejected with 403. No wildcard CORS.
- Fixed action allowlist (`ACTION_ALLOWLIST` in `server.py`). Unknown actions fail closed.
- Mutating actions (`app.launch`, `file.move`, `file.delete`, `settings.open`,
  `screenshot.capture`) require `approved: true` — ANIS asks the owner first,
  per action.
- No shell endpoint, no elevation, no UAC bypass.
- Action log and SQLite checkpoints store no secret values.

## Run

```powershell
powershell -ExecutionPolicy Bypass -File scripts\START_ANIS_LOCAL_BRIDGE.ps1
# stop later:
powershell -ExecutionPolicy Bypass -File scripts\STOP_ANIS_LOCAL_BRIDGE.ps1
```

## Endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | none | liveness + binding info |
| POST | `/pair` | pairing token | exchange for session token |
| POST | `/action` | session token | run one allowlisted action |
| POST | `/checkpoint` | session token | save task checkpoint |
| POST | `/checkpoints` | session token | list checkpoints for a task |

## Example

```powershell
$pairing = "the-token-you-set"
$pair = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8770/pair -ContentType application/json -Body (@{pairing_token=$pairing}|ConvertTo-Json)
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8770/action -Headers @{"X-ANIS-Bridge-Token"=$pair.session_token} -ContentType application/json -Body (@{action="ollama.tags.read"; params=@{}; approved=$false}|ConvertTo-Json)
```

## Honest status

- `IMPLEMENTED BUT NOT VERIFIED` on the owner's laptop — the bridge runs in the
  sandbox only for import syntax checks; real Windows behavior (tasklist,
  PowerShell window listing, DPAPI storage) must be verified by the owner.
- DPAPI/Windows Credential Manager storage for local provider secrets is
  planned (`PARTIALLY IMPLEMENTED`): this version logs actions and checkpoints
  but does not yet store provider keys locally; cloud keys belong in the
  Supabase server-side secrets, not here.
- FFmpeg discovery and local video rendering: `NOT IMPLEMENTED` in this version.
