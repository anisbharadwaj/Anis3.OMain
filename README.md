# ANIS 3.0 — One Executive AI · 10 Department Leaders · 100 Specialists · 160 Skills · 12 Modes

ANIS 3.0 upgrades the original Lovable-built assistant into a hierarchical
workforce system: one user-facing ANIS identity, an internal registry of 10
department leaders and 100 specialist workers, 160 versioned skill manifests,
a single unified Provider Router (local Ollama first, then your own verified
cloud keys — never a hidden second brain), a durable task ledger with
checkpoints and recovery, an API Doctor that only ever reports what it can
prove, and an optional Windows local bridge for owner-approved desktop actions.

## What's new in 3.0

- **One ANIS identity.** Specialists work silently under `ANISOrchestrator`; the owner talks to one assistant.
- **Hierarchical workforce.** `src/lib/anis/workforce.ts` — 10 leaders × 10 workers, plus all 30 legacy agent IDs preserved as aliases (`docs/WORKFORCE_MIGRATION_MAP.md`).
- **160 skills.** `src/lib/anis/skills.ts` — full manifests with schemas, permissions, risk levels and versions.
- **Unified providers.** `src/lib/anis/providers.ts` — priority chain: local Ollama → your verified free-tier keys → Gemini → Lovable gateway (clearly labelled, never a silent fallback). Every chat response reports which provider/model actually served it.
- **Ollama support.** Local model discovery, health checks, streaming chat and per-model test generation at `http://127.0.0.1:11434` (your installed `qwen3:4b`, `qwen2.5:7b`, `llama3.2:3b` are auto-detected — nothing is ever downloaded without your approval).
- **API Doctor.** Settings → Providers & API Doctor: staged validation (format → auth → model access → optional test generation), honest status vocabulary, `PRICE NOT VERIFIED` where pricing can't be confirmed, and official key links only. **ANIS never creates, guesses or fabricates API keys — you create your own.**
- **Durable task ledger.** Checkpoints, cancellation that sticks, evidence-based progress, and interrupted-task recovery after refresh or restart.
- **Optional modes (flagged off by default):** Agent Headquarters, Knowledge Vault, Automation Workshop — enable them in Settings. The original nine modes are untouched.
- **No intro by default; two-clap wake.** The boot intro is disabled; clap twice (on-device audio detection, `doubleClapWake` in Settings) to toggle voice.
- **Honest feature labels.** No MP4 rendering, no social publishing, no OS-cursor control, no biometric identity claims — see `docs/ACCEPTANCE_TABLE.md` for the full honest status of every requirement.


## Study & Life HQ (upgrade 4)

Optional mode 15 keeps you accountable: subjects, study sessions with streaks, homework + exam countdowns, habits, pomodoro, spaced revision, PC screen-time sampling via the local bridge (read-only), daily/weekly reports with a focus score, and **Guardian mode** — ANIS nudges you like a parent during study hours and holds its own fun features until your daily target is met. Quick power actions (lock/sleep/restart/shutdown) need exactly one confirmation tap; ANIS never executes a PC reset (it only opens Windows Recovery settings) and never mass-messages or auto-likes on your accounts. See `docs/ACCEPTANCE_TABLE.md` (upgrade 4 section).

## Video Forge + QR pairing + one-click desktop (upgrade 6)

- **Video Forge (Video mode):** ANIS writes the full reel script — hook, scenes, narration, CTA — with Gemini (or a curated local hook library when no key is set), then renders it as a **real animated video**: moving gradients, particles, kinetic on-screen text, scene transitions and an ANIS avatar on a 9:16 canvas. Render & Export records it with MediaRecorder — **MP4 when your browser supports it, WebM otherwise (honestly labelled)** — with an in-app preview player and a real download button. Narration plays via TTS during render; tick the mic option (explicit consent) to mix your real voice-over into the file.
- **Viral hook engine:** five scored hook variants per topic (curiosity/problem/result/contrarian patterns) with "use as hook". Platforms expose no official trending API, so this is AI analysis + curated patterns — never claimed as live trend data.
- **Publish to Instagram (approval-gated):** AI-written viral caption + hashtags, one explicit approval tap, then ANIS copies everything and opens instagram.com. Automated posting of personal accounts is refused — Meta offers no official API for it, so the final tap is always yours.
- **QR phone pairing (PC Control → Companion):** the pairing code is now a real scannable QR encoding `http://<your-lan-ip>:8080/companion?code=NNNNNN` (offline QR encoder, MIT-licensed `qrcode-generator`). Scanning opens the companion page, auto-fills and sends the pairing request; desktop confirmation is still required.
- **v3.1.0 phone-connect fix:** the QR used to encode `localhost`, which on the phone points at the phone itself — that is why pairing failed. The QR now encodes your PC's LAN IPv4 (auto-detected via WebRTC; if your browser hides it, type the PC's IPv4 from `ipconfig` into the companion panel once and it is remembered). Requirements: start the server with `npm run dev -- --host --port 8080` (the desktop launcher does this) and allow Node.js on private networks when Windows Firewall asks. Phone and PC must be on the same Wi-Fi.
- **Phone app install:** the companion panel offers **"Install ANIS as a phone app"** (PWA install, Chrome/Edge on Android) — ANIS then runs standalone without browser bars, with an offline app-shell service worker. A fully standalone signed APK is a future item.
- **One-click desktop install:** `scripts\INSTALL_ANIS_3_0.ps1` now creates **Desktop + Start Menu "ANIS 3.0" shortcuts** that run `scripts\LAUNCH_ANIS.ps1` — it starts the server if needed, waits for it, and opens ANIS in a dedicated **Edge app window** (no browser bars), like a native desktop app.

## Self-service keys + Toolbox (upgrade 5)

- **One-button key activation (Settings → Providers):** paste your Gemini key, press **ADD & ACTIVATE KEY**, and the built-in API Doctor runs three steps in order — format check, a real Google validation call, then automatic server-side install with a live status re-check. Nothing is stored unless Google actually accepts the key, and the key is never displayed or kept in the browser.
- **Honest cloud diagnostics:** if the app was started without `.env`, Settings and Providers say exactly that ("Cloud not configured — create .env, then restart the dev server") instead of a vague "unreachable". "Reachable — no key stored yet" is distinguished from "verified".
- **Toolbox (optional mode 16):** 12 local-only utilities — daily quote, water tracker, 20-20-20 eye breaks, password generator + strength meter, JSON formatter, case converter, unit converter, safe calculator (no `eval`), important dates with countdown, expense tracker with monthly budget, consent-gated timed reminders, and a decision helper. Voice command: "open toolbox".
- **Focus Guardian (optional mode 17, v3.2.0):** a Pomodoro study enforcer with a strict-parent voice — configurable focus/break minutes, daily session goal, pause/resume with exact remaining time, day rollover, desktop notifications on phase completion, and a 7-day session history (localStorage only). Voice commands: "open focus guardian", "study timer on", "force me to study". Honest limit: strict mode changes ANIS's tone and reminders; it cannot lock the PC without the local bridge + owner approval.
- **Stale-checkout self-check (v3.2.0):** Settings always shows the running version at the top with the exact `git pull` + full-restart commands — if the version or the "API Keys & Doctor" tab looks old, the laptop is serving stale code, not missing features.

## Connected ecosystem (upgrade 2)

- **Social Media Command Center** (Social Hub mode): connect Instagram/Facebook/YouTube/WhatsApp through each platform's **official sign-in only** (ANIS never asks for passwords), unified notification filters, and a Unified Publishing Studio that prepares platform-specific titles/captions and requires **separate approval per destination** — a post is only "published" when the platform confirms it.
- **Microsoft Edge Control Center** (PC Control mode): open URLs, search, bookmarks, research collections, user-selected page reading with a hard guard that refuses sign-in/banking/payment pages.
- **PC Management Center** (PC Control mode): real read-only diagnostics via the local bridge, a browser for 17 official Windows Settings pages, and a Repair Assistant that plans fixes with per-step approval, verification and rollback.
- **Travel & Navigation** (optional mode 13): dependency-free OpenStreetMap slippy map, OSRM driving/walking/cycling routes, Nominatim geocoding (cached + rate-limited), Open-Meteo weather, and IRCTC/redBus **official booking links only** — fares and schedules are never invented.
- **Android Companion** (PC Control mode + `/companion` on your phone over LAN): single-use 5-minute pairing code, device confirmation and revocation on the desktop, remote requests that always wait for desktop approval, and an honest "desktop offline" state.
- **Holographic HUD** (Settings → Holographic HUD): an original sci-fi side-panel hologram with canvas rings, arcs, waveform and particles, four quality tiers, full color/glow/size customization, and voice commands ("activate / hide holographic HUD").
- **Daily Briefing** (optional mode 14): RSS/Atom news you configure (publisher + time + link on every item, deduplication, no invented news), pending tasks and reminders.
- **Download page** (`/download`): real release link, version/checksum display, and an honest explanation that Windows itself performs the installation (no fake progress bars). Update checks via `scripts\UPDATE_ANIS.ps1`.

Full honest status of every ecosystem requirement: `docs/ACCEPTANCE_TABLE.md` (section "Ecosystem Upgrade"). Permissions and privacy model: `docs/PERMISSIONS_AND_PRIVACY.md`.

## Windows setup (PowerShell 5.1)

```powershell
powershell -ExecutionPolicy Bypass -File scripts\INSTALL_ANIS_3_0.ps1
powershell -ExecutionPolicy Bypass -File scripts\TEST_ANIS_OLLAMA.ps1
powershell -ExecutionPolicy Bypass -File scripts\TEST_ANIS_OLLAMA.ps1 -TestModel qwen3:4b   # optional short generation test
powershell -ExecutionPolicy Bypass -File scripts\ANIS_DIAGNOSTICS.ps1                        # read-only system report
powershell -ExecutionPolicy Bypass -File scripts\START_ANIS_LOCAL_BRIDGE.ps1                 # optional desktop sidecar
powershell -ExecutionPolicy Bypass -File scripts\STOP_ANIS_LOCAL_BRIDGE.ps1
```

The local bridge (`local-bridge/server.py`, Python stdlib only) binds to
`127.0.0.1` only, requires one-time pairing, validates every action against a
fixed allowlist, and refuses any PC-changing action unless you approved that
individual action. See `local-bridge/README.md`.

## Provider keys (owner-created only)

Create keys yourself at the official pages shown in Settings → Providers & API Doctor:

| Provider | Official key page | Note |
|---|---|---|
| Google Gemini | https://aistudio.google.com/api-keys | Free tier for selected models; quotas apply |
| OpenRouter | https://openrouter.ai/settings/keys | Free model variants are rate-limited |
| Groq | https://console.groq.com/keys | See current rate-limit dashboard |
| Cohere | https://dashboard.cohere.com/api-keys | Trial keys limited (~1,000 calls/month) |
| Cloudflare Workers AI | https://dash.cloudflare.com/ | Free daily Neuron allocation; some models paid |
| Ollama | none needed | Local, offline, your own hardware |

Keys are verified through staged doctor checks before use and are stored
server-side (Supabase Edge Function secrets) — never in browser storage, never
in URLs, never in this repository. Set `ANIS_ALLOWED_ORIGINS` and
`ANIS_OWNER_TOKEN` as Edge Function secrets before using key management.

## Development

```sh
npm i
npm run dev      # start the app
npm test         # 11 test files, 108 tests
npm run build    # production build
```

## Documentation

- `docs/ACCEPTANCE_TABLE.md` — every requirement with honest status + evidence
- `docs/SOURCE_AUDIT.md` — what was found in the original source and what changed
- `docs/WORKFORCE_MIGRATION_MAP.md` — 30 legacy agent IDs → canonical registry
- `local-bridge/README.md` — bridge security model

## Built with

- TanStack Start · TypeScript · React 19 · Tailwind CSS
- Supabase (Edge Functions, database) · Lovable AI Gateway (optional provider)
- Ollama (local models) · Python local bridge · PowerShell 5.1 tooling

---

# Lovable project

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
