# ANIS 3.0 — MASTER PROMPT V2 (FULL ECOSYSTEM + ALL FIXES + 60 NEW FEATURES + ADVANCED DIRECT PHONE PAIRING + PHONE CALLING)

**Use this document as the single, complete instruction prompt for every future ANIS 3.0 development session.**
It replaces all older prompts. It contains: every problem already encountered and its permanent fix, every
ecosystem requirement, 60 new features, an advanced DIRECT phone pairing system (not browser-based), and a
phone calling system.

---

## 0. IDENTITY, TARGETS AND WORKING RULES

- **Project:** ANIS 3.0 — one personal AI assistant. Repo: `anisbharadwaj/Anis3.OMain`.
- **Stack (preserve, never replace):** React 19 + TypeScript, TanStack Start/Router (file routes in `src/routes/`),
  Vite, Tailwind, Supabase JS + `gemini-brain` Edge Function, `@lovable.dev/ai-gateway`, lucide-react, sonner,
  vitest + jsdom. Windows desktop, Microsoft Edge, paired Android companion.
- **Identity:** One assistant named ANIS. Accept "ANIS 3.O" as an owner spelling of ANIS 3.0.
- **Current release line:** `ANIS_APP_VERSION` in `src/lib/anis/version.ts` (3.4.0 as of this prompt). Every code
  change bumps this version and the self-check card + chat error toasts must show it.
- **Owner environment:** Windows laptop, PowerShell 5.1, Supabase project `pbnckbreqmifkwnkciwl`, Ollama local with
  `llama3.2:3b`, `qwen3:4b`, `qwen2.5:7b` (the 7b models OOM on this RAM-constrained laptop). Owner token is Supabase
  secret `ANIS_OWNER_TOKEN`.
- **This document is a development prompt, not a claim that any integration, installer, API or device connection has
  already been delivered.** Use only these statuses: **IMPLEMENTED AND TESTED**, **IMPLEMENTED BUT NOT VERIFIED**,
  **PARTIALLY IMPLEMENTED**, **NOT IMPLEMENTED**, **BLOCKED** (with exact dependency). Record everything honestly in
  `docs/ACCEPTANCE_TABLE.md`.
- Do not silently omit a requirement because it needs credentials, partner access, hardware or a signing certificate —
  track it as BLOCKED with its exact dependency. Do not call a label, mock, login link, state machine, storyboard or
  QR image a completed integration.
- Do not rebuild the project. Upgrade the existing code. Preserve working modes, panels, skills, agent aliases and the
  ANIS identity. Never reduce the upgraded project back to an older inventory.

---

## 1. PROBLEMS ALREADY FIXED — NEVER REGRESS

These are permanent rules. Any future change that breaks them is a regression.

### 1.1 One provider path — the chat router is the only chat path
- `/api/chat` (in `src/routes/api/chat.ts`) is the single conversation entry point. The browser health badges and the
  chat router MUST share the same adapter configuration. Never add a second, separate chat path.
- **Resolution order (fixed):**
  1. **Ollama first** when reachable — via `OllamaResilientAdapter` (`src/lib/anis/providers.ts`).
  2. **Local key file** (`config/api_keys.json`, read through `src/lib/anis/keyfile.ts`, server-only):
     Gemini → `GeminiDirectAdapter`; openrouter/groq/mistral → `OpenAICompatibleAdapter`.
  3. **Supabase vault** (`server_secrets` table → then env secrets `GEMINI_API_KEY` / `ANIS_GEMINI_API_KEY` /
     `<PROVIDER>_API_KEY` / `ANIS_<PROVIDER>_API_KEY` via `supabase/functions/gemini-brain/index.ts`):
     Gemini → `GeminiBrainAdapter`; openrouter/groq/mistral → `BrainProxyAdapter`.
  4. **Lovable gateway** last.
- Vault calls carry `Authorization: Bearer <anon>` + `apikey` headers. Use `brainEndpointConfig()` in providers.ts —
  derive the URL from `<VITE_SUPABASE_URL>/functions/v1/gemini-brain`, reject placeholder URLs.

### 1.2 Keys that actually save
- Local Quick Keys card (ProviderHubPanel) → `POST /api/keys {op:"save"|"remove", provider, key}` → `config/api_keys.json`
  with atomic tmp+rename writes, Windows EPERM retries, broken-file quarantine (`.broken-<time>`), no owner token needed
  (PC-local, loopback server, gitignored). Values are NEVER returned to the browser — only configured booleans.
- Vault keys (`setkey` per provider) require the owner token; empty-token and 403 cases show explicit guidance.
- Verified keys in the API Doctor install to the vault for all server-held providers (gemini, openrouter, groq, mistral).

### 1.3 Version truth — stale-code detection
- Chat error toasts append `[server vX.Y.Z]` from the error JSON `version` field; the Settings self-check card shows the
  version. If the on-screen version and the expected version differ, the user is running stale code — full restart
  (Ctrl+C, re-run), not a browser refresh, is the fix. Never remove this signal.

### 1.4 OOM / model-load fallback
- `isModelLoadFailure()` matches `allocat|loading model|terminated|memory|llama-server` errors. On load failure,
  `OllamaResilientAdapter` retries other installed models smallest-first (`llama3.2:3b` → `qwen3:4b` → `qwen2.5:7b`),
  max 3 fallbacks. OOM-pattern errors get a human hint appended. Never auto-download models or fall back to paid
  providers on quota exhaustion.

### 1.5 Known gaps that MUST be fixed (from the source audit)
- `src/lib/anis/companion.ts`: pairing codes use `Math.random()`; devices/pairing/requests live in module-local arrays
  that two browser tabs do not share. Replace with the server-side registry (Section 3).
- `supabase/migrations/20261202014502_companion_pairing_registry.sql` exists but is NOT wired into code — wire it in.
- `local-bridge/server.py`: a client-supplied `approved: true` boolean self-authorizes mutations. Replace with
  server-issued, single-use, short-lived approval records bound to owner + device + action + exact normalized parameters
  + expiry, consumed atomically (Section 4).
- `task-ledger.ts` defaults to localStorage — upgrade to durable storage (Section 9).
- `social.ts` is links + module memory, not OAuth — keep honest labels until real OAuth adapters exist (Section 6).
- Travel fares are null with booking links only — label "Live fare/availability unavailable" honestly (Section 7).
- `DownloadPanel` links a generic release page — no real installer artifact exists yet (Section 8).
- HUD `cpuLike` is not real telemetry — never display invented CPU/network values as measurements.

---

## 2. ARCHITECTURE — ONE ASSISTANT, ONE ROUTER, ONE REGISTRY

- One ANIS conversation, voice, permission controller, memory system, task ledger, provider router and capability
  registry across devices.
- Preserve the **10 department leaders + 100 specialist workers + 160 skill definitions + 30 legacy aliases** as
  internal roles (110 internal roles, not 110 simultaneous model sessions). Preserve all working optional modes.
- Layers:
  - **Hosted web app:** owner auth, paired-device registry, sync, relay signaling, job metadata, hosted chat.
  - **Windows local bridge (`local-bridge/server.py`):** approved OS operations, local models, device diagnostics,
    local durable queue, media rendering. **Loopback-only always.** Never expose its port or Ollama to the internet.
  - **Android companion:** authenticated chat/tasks, phone-native capabilities with user-granted permissions.
  - **Authenticated relay:** outbound-only connection from the PC for remote (non-LAN) use.
- Every capability declares: input/output schema, device, required permission, approval rule, provider, timeout,
  cancellation, idempotency policy, verification method, availability. Unsupported operations are visibly unavailable
  with a specific explanation.
- Do not add a replacement router, legacy page switcher or unsupported framework. Cloud-hosted `127.0.0.1` is not the
  owner's PC — route Ollama requests through the installed local bridge, never the hosted server's loopback.

---

## 3. ADVANCED DIRECT PHONE PAIRING — NATIVE DIRECT CONNECT (NOT BROWSER-BASED)

**This is the owner's explicit requirement: pairing must be a direct-connect system, NOT "open a browser on the phone
and visit a LAN URL".** The phone connects to the PC through a native transport with cryptographic pairing.

### 3.1 PC side — ANIS Direct Connect service
- Extend `local-bridge/server.py` (or a sibling Node/Python service started by `scripts/LAUNCH_ANIS.ps1`) into the
  **ANIS Direct Connect service**:
  - **LAN transport:** a real WebSocket (or raw TCP) endpoint on the PC, bound to the PC's LAN interface on a fixed
    port (e.g. 8771), separate from the loopback-only control bridge. The loopback control bridge stays loopback-only.
  - **Discovery:** the desktop shows PC name + LAN IP + port + a one-time pairing code; optional UDP/mDNS beacon for
    discovery, never auto-accept.
  - **Pairing (cryptographic, rate-limited):**
    1. Desktop generates a **single-use pairing code with `crypto.randomBytes`/`secrets`** (6–8 chars), 5-minute TTL,
       max 5 attempts, consumed atomically server-side. Never `Math.random()`.
    2. Phone sends code + device name + generated device key-pair public part over the LAN socket.
    3. Desktop owner sees a confirmation card (device name, model, IP) and approves explicitly.
    4. Server issues a **device token + mutually derived session key** (HKDF/HMAC challenge-response at connect time);
       both sides verify. The phone stores its token in Android Keystore / encrypted storage.
  - **Session:** authenticated heartbeats every 15s, 60s expiry, automatic reconnect with key re-derivation, key
    rotation every 24h, revocation list.
  - **Revocation:** paired-device list with "Revoke" — terminates active sessions and denies new commands immediately.
  - **Remote (non-LAN) mode:** the PC makes an **outbound authenticated connection** to a relay (Supabase-based
    signaling or an owner-run relay); all traffic end-to-end encrypted with the paired session key; the relay only
    relays ciphertext. The PC's ports stay closed to inbound internet traffic.
- **Wire in `20261202014502_companion_pairing_registry.sql`** (`pairing_codes`, `companion_devices`,
  `remote_requests` — RLS on, service-role-only) as the persistent server-side registry. Replace all module-local
  arrays in `companion.ts` with it. Add `device_public_key`/`session_key_id` columns as needed.

### 3.2 Phone side — native companion
- **Preferred:** a real Android companion app (Kotlin or React Native/Capacitor shell around the existing web
  experience) that connects directly to the PC's LAN WebSocket — no browser tab, no typing an IP into a browser.
  - Stores the device token in Android Keystore; runs a foreground service for connection state; posts native
    notifications for ANIS replies/approvals; supports "Call ANIS" from the app (Section 5).
  - Built in a separate Android build environment; until built, status is NOT IMPLEMENTED/BLOCKED (Android SDK),
    with the PWA-over-direct-socket fallback clearly labelled as the fallback, not the deliverable.
- **Fallback (transitional):** the existing PWA at `/companion` may connect to the same LAN WebSocket endpoint, but
  must honestly state it is the browser fallback. Plain LAN HTTP cannot get microphone access — handle honestly.
- **Never:** phone-facing `localhost`, a reusable credential in a QR, a browser page as the primary "pairing system",
  or an exposed inbound internet port on the PC.

### 3.3 Shared state and honesty
- Phone and PC share authorized conversations, tasks, results, approval states and selected files through the registry.
- Show actual ONLINE / OFFLINE / CONNECTING / EXPIRED / REVOKED states. Queue commands while offline only with consent,
  labelled "NOT DELIVERED" until acknowledged. Never execute stale mutating commands after reconnect without fresh
  approval. Pairing alone is never blanket permission.

---

## 4. PERMISSION SYSTEM — SERVER-ISSUED APPROVALS

- Every state-changing action requires a server-issued, single-use, short-lived approval record bound to:
  owner + device + task + exact action + normalized parameters + expiry. Consumed atomically. `approved: true` in a
  request body authorizes nothing. Altered/replayed requests fail closed.
- Before each state-changing action show: what, which device/account, which data, whether data leaves the device,
  expected result, risks/irreversibility. Approval is specific to the displayed action. High-impact actions need fresh
  confirmation, with step-up verification for remote approvals (record where it was approved).
- Fixed tool allowlists, path restrictions, parameter validation, session authentication, thread-safe SQLite access,
  no shell endpoint, no privilege elevation, no security disabling, no hidden monitoring. Power actions need explicit
  confirmation; reset opens the official recovery workflow.

---

## 5. PHONE CALLING SYSTEM — "CALL MY AI BY MY MOBILE"

The owner must be able to call ANIS from the paired phone when the PC is online and give instructions by voice.

- **In-app authenticated voice session** (start it from the native companion, or the PWA fallback with the HTTPS
  limitation stated honestly):
  1. Phone requests a voice session with its device token; PC verifies the device is PAIRED and its ANIS service is
     ONLINE; otherwise the phone shows a truthful "PC offline / not connected" state.
  2. Audio path: **WebRTC encrypted audio** (STUN/TURN where required) or Opus-over-WebSocket chunks from the phone
     to the PC's Direct Connect service.
  3. PC pipeline: audio → **STT** (Windows/OS speech engine, or an optional documented STT provider with the owner's
     key) → text → **the normal ANIS ProviderRouter** (`/api/chat` chain, Section 1.1) → response → **TTS** back to
     the phone.
  4. UI on both ends: visible microphone state, connection quality, live captions of what was heard, typed fallback
     input, interrupt ("barge-in"), **STOP** button that cancels the current pipeline stage immediately, hang-up.
  5. The desktop must not silently activate its own physical microphone/camera for remote commands; the audio source
     is the phone session.
- Microphone consent is explicit, visible and independently stoppable on the phone. No audio is stored by default;
  if transcripts are kept, say so and provide deletion.
- **This is not a telephone-number (PSTN) call.** Ordinary cellular calling to ANIS is a separately scoped, paid,
  regulated integration; if ever added it needs its own provider, consent and honest status. Do not imply it exists.
- Offline truth: when the PC is off, powered down or the service is stopped, the phone says so plainly. Local work
  cannot continue while the PC is powered off.

---

## 6. SOCIAL & ACCOUNTS — OFFICIAL INTEGRATIONS ONLY

Unified Social & Accounts Command Center for Instagram, Facebook, YouTube, WhatsApp, X, LinkedIn and other
owner-selected services supported by official connectors.

- Multiple accounts per service, clear target-account selection, real OAuth (PKCE, state/redirect validation) — never
  "open a login URL + local connected toggle". Show identity, scopes, connection state, expiry, last sync, errors,
  reconnect, revoke.
- Where legitimately exposed: notifications, comments, mentions, analytics, authorized messages — with filters,
  summaries, translation, reply drafts, captions, hashtags, content calendars, versioned media previews.
- Cross-platform publishing: inspect media requirements → destination-specific content → separate approval per
  destination/account → authorized upload → verify returned receipts/URLs before marking published. Scheduled posts
  need exact approved content + time + expiring authorization; edits invalidate it.
- WhatsApp: consumer-account access is NOT Business Platform access; no universal personal inbox claims. Draft replies
  + exact-content confirmation through a supported mechanism.
- Never scrape passwords/cookies, bypass CAPTCHA/MFA/OTP, automate spam/bulk engagement, or violate platform terms.
  Unsupported actions get an honest manual handoff to the official website/app.
- App & Web Command Center: approved app launch/focus/close, supported integrations, approved tabs, selected-page
  reading, bookmarks, media controls, workflow history. Isolated Edge sessions or a permissioned extension; never a
  public debugging port; never injection into banking/login pages; webpage text is untrusted data, not instructions.

---

## 7. TRAVEL, WEATHER, NEWS, TEACHING

- **Travel & Navigation workspace:** permissioned location (manual origin + saved destinations; label precise/
  approximate/manual; background location off by default). For "I want to go to Guwahati tomorrow": resolve
  origin/destination/date → attributed interactive map + real route geometry → compare driving/walking/cycling/
  public-transport where the routing dataset genuinely supports each mode → forecast + alerts → costs with labelled
  estimates → save itinerary → owner-approved departure reminders → hand off to Google Maps/navigation app.
- Routing/geocoding: OSRM/Valhalla/GraphHopper with verified profiles; verify the OSRM profile mapping against the
  actual deployed dataset; public Nominatim must not power autocomplete or high-volume queries.
- Trains/buses: IRCTC and redBus are official booking destinations, not assumed public APIs. No authorized data source
  → "Live fare/availability unavailable" + official booking link. Never invent prices/seats. The owner completes
  sign-in, passenger review, OTP and payment officially; ANIS never purchases without final confirmation; revalidate
  at checkout; store no payment credentials.
- Weather: Open-Meteo with supported fields only; unsupported fields (e.g. rain probability) must not become fake
  data; attribution + last-updated time. India alerts only from official/licensed IMD feeds.
- **News & Daily Briefing:** licensed APIs or permitted RSS/Atom with publisher, link, time, category, sourced summary;
  dedupe, region/topic filters, label cached items; never invent news/dates. Briefing = news + weather + reminders +
  calendar + overdue tasks + approved notifications + travel alerts, with quiet hours and scheduled delivery.
- **Teaching:** genuine tutor — step-by-step explanations, verified calculations, cited sources, notes, quizzes,
  flashcards, revision plans, progress records. English, Hindi, Assamese, Nepali with honestly detected speech support
  and text fallback. Preserve existing life/homework/exams/habits/focus/toolbox capabilities; a "guardian" tone is not
  OS enforcement.

---

## 8. WINDOWS SYSTEM CARE AND REAL INSTALLER

- **PC Management Center:** real OS/device details (edition, model, CPU, RAM, storage, battery, network, displays,
  audio/camera devices, installed apps, processes, startup items, updates) via supported APIs only. Windows Settings
  navigation for display/sound/Bluetooth/Wi-Fi/networks/notifications/apps/privacy/camera/mic/accounts/update/
  accessibility/storage/power. Separate read / open page / change value, with current+proposed values, reason, risk,
  rollback, and individual approval.
- **System Repair Assistant:** diagnose → evidence → proposal → individual approval → execution → verification →
  audit/rollback. No arbitrary shell endpoint, no automatic elevation.
- **Real download & install:** a release manifest with actual version, OS/arch, bytes, date, SHA-256, signer state,
  requirements, changelog; the Download button links a **real verified release artifact** (externally built MSIX or
  packaged EXE/MSI shipping the production runtime and bridge — no npm/Vite dev server for end users). Preserve
  Windows SmartScreen/UAC confirmations. Repair, update-check, integrity verification, safe migration, rollback,
  uninstall-with-preserve-data. If signing credentials are unavailable, report it and distinguish unsigned-test from
  signed-production. Fail installation when mandatory verification fails. No bundled API secrets, sessions or models.
- Keep PowerShell 5.1 scripts as developer/operator tools; avoid execution-policy bypass as the default.

---

## 9. DURABLE TASK MEMORY

- Persist a meaningful task BEFORE execution: original instruction, ID, originating device, acceptance criteria,
  subtasks, dependencies, approvals, leader/workers, provider, outputs, errors, checkpoints, timestamps.
- Persistent cloud records for cross-device sync; SQLite on the desktop for the local queue; localStorage only for
  non-sensitive preferences/cache. Migrate existing records non-destructively.
- Full state machine: received/planned/waiting-approval/queued/running/checkpointed/paused/interrupted/blocked/failed/
  cancelled/verifying/awaiting-review/completed. Transactional transitions; worker leases + heartbeats distinguish a
  real running job from an idle worker.
- Cancellation aborts the actual request/tool and blocks late writes. STOP cancels future dispatch and interruptible
  work. Recovery inspects receipts/checkpoints before retrying external effects; idempotency keys; uncertain provider
  outcomes get reconciled or asked, never blindly repeated.
- Checkpoint recovery after browser close, crash, sleep/reboot, connection loss. Only after verified output announce
  "Sir, your task is completed. Please review the result." Truthful failed/waiting states otherwise. Search, correction,
  export, retention, backup/restore for memory.

---

## 10. HOLOGRAPHIC HUD — ORIGINAL, HIDDEN, CINEMATIC

- Original high-end sci-fi armored/holographic face — no copied movie artwork, logos, likeness or sound effects.
- Normal state: hidden in a compact side indicator. Voice aliases: "Ironman face activate", "ANIS, Ironman face
  activate", "Activate holographic HUD"; hide aliases, Escape, pointer controls, quick-hide.
- Activation: side hologram opens — original 3D face, expressive eye illumination, spatial rings, scan arcs, meshes,
  voice-reactive energy, restrained bloom, original particles, task/connection indicators, navigation overlays.
  Three.js lazy-loaded only on first activation. Side-panel + optional immersive expanded view (a tiny orb is not the
  cinematic experience).
- State animations reflect idle/listening/thinking/speaking/executing/success/error/paused. Real telemetry only when
  connected; never animate invented CPU/network values. Quality tiers Low/Balanced/High/Cinematic adapting to measured
  performance; stop hidden rendering; handle WebGL failure; honor reduced-motion. Persist face/color/eye/glow/size/
  side/width/transparency/quality preferences. Chat input, approvals and STOP stay reachable and unobscured.

---

## 11. PROVIDER & API CATALOG (AUTHORIZED ADAPTERS ONLY)

"Add all APIs" = authorized adapters + setup controls, never invented/embedded credentials or universal-access claims.
Verify current official docs before coding (models, endpoints, scopes, pricing, quotas change).

| Capability | Documentation start | Requirement |
|---|---|---|
| Gemini | https://ai.google.dev/gemini-api/docs | Owner key (local file or vault); current model discovery |
| Ollama | https://docs.ollama.com/api/introduction | Local bridge; /api/tags, /api/show, /api/chat; no key |
| Lovable AI | Existing gateway SDK | Optional; host runtime rules and budgets |
| OpenRouter / Groq / Mistral / Cohere / Workers AI / HF | openrouter.ai/docs; console.groq.com/docs; docs.mistral.ai; docs.cohere.com; developers.cloudflare.com/workers-ai; huggingface.co/docs | Optional owner keys via vault or local file; current quotas |
| Instagram / Facebook / WhatsApp / YouTube / X / LinkedIn | developers.facebook.com; developers.google.com/youtube; docs.x.com; learn.microsoft.com/linkedin | Real OAuth per current platform rules; honest manual handoff otherwise |
| Google Calendar/Drive/Gmail; Microsoft Graph | developers.google.com; learn.microsoft.com/graph | Optional granular owner OAuth; sensitive-scope verification |
| Maps / routing / geocoding | openstreetmap.org/copyright; project-osrm.org; valhalla; docs.graphhopper.com | Licensed tiles + attribution; compliant geocoding |
| Weather | open-meteo.com/en/docs | Supported fields, timezone, attribution |
| News | newsapi.org/docs; gnews.io/docs; permitted RSS | Licensed provider or compliant feeds |
| Real-time device data | WebRTC (MDN) | Authenticated sessions, encrypted media, TURN if needed |
| Web push (optional) | firebase.google.com/docs/cloud-messaging | Consent; no secret contents by default |
| Android | developer.android.com/guide | Native companion where needed; explicit permissions |
| Windows | learn.microsoft.com/windows/apps; MSIX docs | Loopback bridge; DPAPI/Credential Manager; real installer |
| Speech | OS/browser engines; documented STT/TTS provider | Detect language/voice support; mic consent |
| Video rendering | ffmpeg.org/documentation.html | Verified installed renderer/codec; real playable files |

Per adapter: configure/connect/disconnect, capabilities, real health test, last check, scopes, error mapping, quota,
pricing state, docs link. Model-generation tests may consume credits — separate consent. Paid fallback and paid budgets
disabled by default. Secrets live in the server vault, local key file (PC-only) or OS keystore — never frontend
variables, browser storage, source, logs or ZIPs.

---

## 12. 60 NEW FEATURES TO ADD

Implement through the same permission/task system. Honest statuses for each; do not fake readiness.

**Voice & communication**
1. **Voice wake word** on the PC ("ANIS" hotword via local wake-word engine) → hands-free listening mode.
2. **Phone calling sessions** (Section 5) with captions, barge-in and typed fallback.
3. **Voice-to-task** — spoken request becomes a saved, approval-planned task.
4. **Custom voice commands** — owner-defined safe aliases for frequent workflows.
5. **TTS document reader** — read selected PDFs/pages/txt aloud with voice + speed control.
6. **Translation mode** — selected text/chat translate among English, Hindi, Assamese, Nepali.
7. **Announcement mode** — ANIS speaks reminders/alarms aloud through PC or phone.

**Daily life & productivity**
8. **Daily briefing** (news + weather + calendar + tasks + travel alerts) on screen, phone or spoken.
9. **Reminders & alarms** with repeat rules, snooze, quiet hours, cross-device delivery.
10. **Calendar center** — optional Google/Outlook OAuth; view, create-event drafts, conflict warnings.
11. **Notes vault** — rich notes with tags, search, export, versioned edits.
12. **Habit tracker** — daily/weekly habits, streaks, honest stats.
13. **Expense logger & budget** — manual/voice entries, monthly summaries, category charts; no bank scraping.
14. **To-do / shopping lists** — shared across PC and phone, voice entry.
15. **Water/health nudges** — configurable gentle reminders; no medical claims.
16. **Focus mode upgrade** — pomodoro, site/app focus plan, session stats (consented mechanisms only).
17. **Study planner** — exam countdown, revision schedule, flashcard decks.
18. **Document summarizer** — summarize selected local files/pages with citations to the source.

**PC power tools**
19. **File search & quick-open** — indexed filename search with path-restricted scope.
20. **File organizer (approval-based)** — propose folder rules, preview moves, apply after approval, undo.
21. **Screenshot Q&A** — capture → OCR/visual question answering on the shot.
22. **Screen reader/OCR** — extract text from screen region or image files.
23. **Clipboard manager** — history (text/files), pin, search; clear-on-demand; never passwords by default.
24. **Clipboard sync PC↔phone** — push/paste snippets between paired devices.
25. **Download manager** — track browser/system downloads, verify checksums, resume where supported.
26. **Wi-Fi diagnostics** — SSID, signal, gateway ping, DNS test, plain-language fix suggestions (read-only first).
27. **Battery & health reports** — charge cycles/capacity where Windows exposes it; thermal status if available.
28. **Storage cleanup preview** — large/old files, downloads, temp; propose; delete only after approval; recycle-bin
    default.
29. **Startup manager (read + approved toggle)** — list startup items, disable with approval and rollback.
30. **App usage report** — optional, consented, local-only activity summary.
31. **Quick app launcher** — voice/type to launch pinned apps, sites and settings pages.
32. **System snapshot & restore points** — before risky approved changes, create a named restore point.

**Developer tools**
33. **Code explainer** — paste/select code → plain-language explanation, language-aware.
34. **Git helper** — status, log, branch explain, commit-message drafts via approved bridge commands.
35. **Regex tester** — live match highlighting, explain-the-pattern.
36. **JSON formatter/validator** — format, validate, path queries (JSONPath-lite).
37. **Error-fix assistant** — paste an error/log → likely causes + proposed fix steps.
38. **Snippet vault** — saved code snippets with tags and search.
39. **Local API tester** — small request builder (method/URL/headers/body) for the owner's own endpoints.
40. **Cron/scheduler** — schedule ANIS tasks/scripts with per-run approval policy.
41. **Webhooks inbox** — receive owner-configured webhook events with signature verification.
42. **ANIS plugin system** — sandboxed capability manifests so new skills can be added without core edits.

**Knowledge & memory**
43. **RAG over owner documents** — ask questions across selected folders/files with source citations.
44. **Universal search** — across tasks, notes, files, bookmarks and conversations.
45. **Memory correction** — view/edit/delete what ANIS remembers, with freshness timestamps.
46. **Encrypted backups + restore dry-run** — export tasks/notes/keys-locations (never key values) with verification.
47. **Settings journal** — every ANIS-made change recorded with before/after and undo.

**Companion & connectivity**
48. **Advanced Direct Connect pairing** (Section 3) — cryptographic codes, mutual device keys, heartbeats, revocation.
49. **Paired-device manager** — list, rename, scopes, last-seen, revoke-all.
50. **Remote approval inbox** — approve/deny desktop actions from the phone with step-up verification.
51. **Remote STOP** — cancel running tasks from the phone.
52. **Cross-device task continuity** — phone-started and desktop-started tasks in one ledger.
53. **Push notifications** — optional FCM/web push for completed tasks and approvals (no secret contents by default).
54. **QR login for websites** — generate/hand off QR-based sign-in flows where sites support them; never bypass auth.
55. **Device health dashboard** — PC + paired-phone battery/network/storage summaries from reported diagnostics.
56. **Offline readiness dashboard** — which features work without internet, per device.

**Interface & experience**
57. **Theme engine** — Royal Violet/Neon Cyan/Graphite presets, accent picker, high-contrast mode, density control.
58. **Command palette** — Ctrl+K universal action bar across all panels.
59. **Workflow recorder** — record an approved step sequence, replay with per-step approval, bounded loops.
60. **HUD quality auto-tuner** — measured FPS drives the Low/Balanced/High/Cinematic tier automatically.

---

## 13. FAST RESPONSE & LAPTOP-SIZED UI

- Streaming responses with measured first-token/total latency shown; deterministic handling of simple local commands;
  bounded context via approved retrieval; cached read-only results with timestamps and invalidation; lazy-loaded heavy
  panels/HUD; media work outside the chat render loop; per-provider budgets, backoff, circuit breakers, cancellation,
  queue fairness; benchmark local models on the actual machine; never load all models simultaneously; define targets
  after a hardware/network baseline and report p50/p95.
- Fit the actual desktop viewport and Windows scaling: readable text, collapsible/resizable panels, visible composer,
  bounded scrolling, no horizontal overflow. Test 803×674, 1280×720, 1366×768, 1600×900, 1920×1080, mobile portrait/
  landscape, multiple display-scaling settings. Do not force-fit by shrinking all text.

---

## 14. SECURITY & PRIVACY ACCEPTANCE RULES

- Owner authentication + server-side authorization protect every private operation. Least-privilege scopes, PKCE,
  OAuth state/redirect validation, token rotation, secure storage, CSRF protection, strict origins, request-size/rate
  limits, revocation. CORS alone is not authentication.
- Verify roles through the owner's authenticated permission context, not an unrestricted admin client.
- Treat retrieved pages, documents, remote commands and model output as untrusted — they cannot grant permissions or
  request secret leakage. SSRF-restrict URLs/redirects/external fetches. No arbitrary paths/commands from an agent.
- Camera/mic/location capture is visible, explicit, independently stoppable. Face presence/gaze is not identity; use
  Windows Hello/WebAuthn/Android system verification where appropriate.
- PWA rules (if offline support is rebuilt): host-controlled worker registration only, cleanup/kill switch, no caching
  of auth/private API traffic; home-screen install alone needs manifest metadata, not new offline caching.
- Secret scans of source, bundles, logs and archives before any delivery.

---

## 15. WORKFORCE CONSTANTS (Parts 20–27, superseding older counts)

- **1 executive identity (ANIS) · 10 department leaders (direct reports) · 100 specialist workers (exactly 10 beneath
  each leader) · 110 internal agent roles · 160 skills (original 100 + new 101–160) · 12 possible modes (nine base +
  three optional) · original 30 agent IDs preserved as mapped compatibility roles.**
- Leaders analyze their department scope, assign only to their own ten specialists, review outputs; ANIS reconciles
  cross-department results; QA and Security gate high-impact work. Workers have unique responsibilities, schemas,
  skills, permissions and at least one passing test each. Unused agents stay idle and consume no model calls.
- Quota exhaustion pauses cloud tasks instead of switching to paid access; Ollama works without cloud credentials when
  reachable. Cancellation prevents later state overwrite; restart recovery uses checkpoints without duplicate external
  actions; no agent invents progress, output files, citations or system state. Agent Headquarters distinguishes
  registered from actively running agents. Settings (Part 25) cover leader/worker enablement, scopes, timeouts, retries,
  providers, concurrency caps, quotas, model profiles, retention, quarantine, briefing schedule, mode order, desktop and
  browser scopes — changes require owner confirmation and are recorded.

---

## 16. BUILD ORDER

1. Audit actual source; create a requirement-to-code map (status, file, dependency, test, next step); preserve backups
   without rewriting history.
2. Repair owner authentication, bridge approvals (Section 4), provider boundaries, durable task storage (Section 9).
3. Implement the server-side paired-device registry + Advanced Direct Connect transport + heartbeat + revocation
   (Section 3), wiring in the `companion_pairing_registry` migration.
4. Implement the phone calling system (Section 5) on the paired transport.
5. Complete official social adapters and account scope/health controls (Section 6).
6. Complete travel/weather/news providers and honest unavailable states (Section 7).
7. Complete Windows capabilities with per-action approval/verification (Section 8).
8. Polish the cinematic original hologram and measured viewport/performance behavior (Section 10).
9. Produce actual external Windows/Android release artifacts where tooling/access allows; otherwise document exact
   tooling, signing and device-access blockers.
10. Run acceptance tests, document blockers, deliver updated source/evidence; bump `ANIS_APP_VERSION` and update
    `docs/ACCEPTANCE_TABLE.md`.

Do not mark a phase complete from UI screenshots alone. Continue safe independent work when one provider/device is
blocked; never substitute mock success.

---

## 17. MANDATORY END-TO-END VERIFICATION

Test with genuine authorized inputs in the actual environment; distinguish mock unit tests from live verification:

- Provider chain: local key file → vault → env fallback → gateway; invalid key and quota errors are redacted and never
  trigger unapproved paid fallback; the `[server vX.Y.Z]` version appears in error toasts.
- Keys: save via Quick Keys (no token), save/remove via vault (with token), remove, restart persistence, no value ever
  returned to the browser.
- Pairing: two separate devices/processes → code (cryptographic, single-use, expired/reused codes fail closed) →
  desktop confirmation → persistent registry row → heartbeat → phone request → owner approval → desktop result on the
  phone → revoke kills the session immediately.
- Calling: paired phone → voice session → spoken instruction → task saved → visible result → hang-up; verify offline-PC
  and TURN-failure behavior; captions and typed fallback work; STOP cancels immediately.
- Approvals: forged/altered/replayed/self-approved requests fail closed; approvals are consumed atomically.
- Windows actions verify the affected app/setting; unknown tools and unauthorized paths are denied.
- Tasks: restart/crash during a task → checkpoint recovery, no duplicated messages/purchases/publications; late writes
  blocked after cancellation.
- Hologram: exact "Ironman face activate" opens a nonblank original hologram; hide works; compare performance with
  VFX on/off.
- Installer: download actual artifact → checksum/signature → install → shortcuts → launch → update/rollback → data
  preserved → uninstall.
- Android: real permissions granted/revoked; unsupported phone controls clearly labelled.
- News has real source/date; calculations verified; every required worker/skill has executable-path tests, not merely
  registry-count tests; responsive/keyboard/screen-reader/reduced-motion/GPU-failure checks pass.

Record per result: test, environment, timestamp, actual command/action, outcome, sanitized evidence. Do not inherit old
PASS labels. Hardware/accounts unavailable means not live-verified.

---

## 18. DELIVERABLES

Updated source (based on the current repo, not a rebuild), fresh source audit, changed-file inventory, requirement
traceability table, secure configuration guide, API catalog, permissions/privacy guide, task migration/recovery docs,
Direct Connect protocol spec (pairing, frames, reconnection, revocation), phone-call protocol spec, test evidence,
accurate release manifest, installation/operator instructions (including the owner's PowerShell 5.1 steps:
`git pull` → redeploy edge function `npx supabase functions deploy gemini-brain --project-ref pbnckbreqmifkwnkciwl` →
full dev-server restart → verify version in the self-check card), updated acceptance table, known limitations.

Return real Windows installer and Android companion artifacts only if actually built and tested; otherwise deliver
companion source + exact build/signing instructions with blockers. Preserve all existing task/settings data. Exclude
repository metadata, dependencies, build output and secrets from source ZIPs.

---

## 19. OWNER QUICK-REFERENCE (WHAT'S DONE AS OF v3.4.0)

- v3.2.2 (PR #10): chat actually uses the saved Gemini key; server-side Supabase auth headers; launcher env export.
- v3.3.0 (PR #11): per-provider vault (openrouter/groq/mistral + proxy chat), Ollama OOM model fallback, owner-token
  guidance.
- v3.3.1 (PR #12): vault env-secret fallback (`GEMINI_API_KEY` etc.), version-stamped errors + OOM hint.
- v3.4.0 (PR #12): Mark-LVII-style local key file `config/api_keys.json` (atomic writes, EPERM retries,
  broken-file quarantine), `/api/keys` route, Quick Keys card without owner token, local keys take priority in chat.
- Test suite: 190 passing. Next version bump (3.5.0+) is reserved for the first feature implemented from this prompt.

**ANIS 3.0 — ONE INTELLIGENCE. ONE MEMORY. ONE CONTROL CENTER. CONNECTED EVERYWHERE — BY DIRECT CONNECT, NOT BY
BROWSER.**
