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
npm test         # 9 test files, 61 tests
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
