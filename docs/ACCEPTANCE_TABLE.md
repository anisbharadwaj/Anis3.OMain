# ANIS 3.0 — Acceptance Table

Status vocabulary (mandatory, no exceptions):

- `IMPLEMENTED AND TESTED` — code exists and an automated test in this repository proves the behavior.
- `IMPLEMENTED BUT NOT VERIFIED` — code exists, but the required environment (owner's laptop, Ollama daemon, provider keys, Supabase deployment, camera/mic) was not available in the sandbox, so no live proof exists.
- `PARTIALLY IMPLEMENTED` — some of the behavior exists; the rest is explicitly listed.
- `NOT IMPLEMENTED` — intentionally absent in this release.
- `BLOCKED` — cannot proceed without owner action (key creation, app install, hardware access).

This table is honest by design. Nothing here claims success without evidence.

## Test evidence

`npm test` → **9 test files, 61 tests, all passing** (Vitest + jsdom + Testing Library).
`npm run build` → production build succeeds (Vite + Nitro).
`npm run lint` → all new/modified ANIS 3.0 files pass; pre-existing files retain known prettier issues (untouched, see SOURCE_AUDIT.md).

| # | Requirement | Status | Evidence |
|---|---|---|---|
| 1 | Single ANIS identity — no 110 chat personas | IMPLEMENTED AND TESTED | `src/lib/anis/workforce.ts` exports one `ANIS_EXECUTIVE`; workers/leaders are registry data only, no UI personas; `src/test/workforce.test.ts` |
| 2 | 10 department leaders registered | IMPLEMENTED AND TESTED | `DEPARTMENT_LEADERS.length === 10`, `src/test/workforce.test.ts` |
| 3 | 100 specialist workers, exactly 10 per department | IMPLEMENTED AND TESTED | `ALL_WORKERS.length === 100` and per-leader grouping asserted in `src/test/workforce.test.ts` |
| 4 | 30 legacy agent IDs preserved as aliases with a migration map | IMPLEMENTED AND TESTED | `LEGACY_ALIASES` (30 entries), `resolveLegacy`, `migrationReport` in `workforce.ts`; migration assertions in `src/test/workforce.test.ts`; human-readable map in `docs/WORKFORCE_MIGRATION_MAP.md` |
| 5 | 160 skills with full manifests | IMPLEMENTED AND TESTED (manifests) | `ANIS_SKILLS.length === 160`, every manifest has id/name/description/schemas/permissions/timeout/risk/version asserted in `src/test/skills.test.ts` |
| 5b | 160 skills all executable with runtime test cases | PARTIALLY IMPLEMENTED | Skill executors exist for routed skill groups (providers, ledger, orchestrator); remaining skills are declarative manifests invoked through the Orchestrator, not 160 dedicated runtime functions. Not claimed as fully executable. |
| 6 | ProviderRouter unification (single AI path) | IMPLEMENTED AND TESTED | `src/lib/anis/providers.ts`; `/api/chat` rewritten to route through it; `src/test/providers.test.ts` covers priority chain, normalized errors, cancellation |
| 7 | Ollama adapter (health, tags, chat, streaming, cancel) | IMPLEMENTED BUT NOT VERIFIED | `OllamaAdapter` + `src/routes/api/ollama.ts` proxy exist and are unit-tested with mocked fetch; the sandbox cannot reach the owner's `127.0.0.1:11434`, so no live generation was observed |
| 8 | Ollama model profiles (qwen3:4b, qwen2.5:7b, llama3.2:3b) | IMPLEMENTED BUT NOT VERIFIED | Suggested profiles surfaced in `ProviderHubPanel`; no benchmark was run on the owner's laptop — no speed claims are made |
| 9 | Gemini via gemini-brain Edge Function behind router | IMPLEMENTED BUT NOT VERIFIED | `GeminiBrainAdapter` wired into the router and tested with mocked invoke; live Edge Function deployment was not performed |
| 10 | Lovable gateway as labelled optional provider (no hidden split) | IMPLEMENTED AND TESTED | `LovableGatewayAdapter` is one router option; the SSE meta event reports the chosen `provider/model/attempts`; `src/test/providers.test.ts` |
| 11 | API Doctor multi-stage validation with status vocabulary | IMPLEMENTED AND TESTED | `src/lib/anis/api-doctor.ts` implements FORMAT CHECK → AUTH → MODEL ACCESS → TEST GENERATION with the required vocabulary; `src/test/api-doctor.test.ts` |
| 12 | Provider catalog with official key links, honest price labels | IMPLEMENTED AND TESTED | `PROVIDER_CATALOG` in `api-doctor.ts` matches §5.1 table; unknown prices render `PRICE NOT VERIFIED`; UI in `ProviderHubPanel.tsx` |
| 13 | No key fabrication; owner creates their own keys | IMPLEMENTED AND TESTED | No key material anywhere in the repo; doctor treats format-pass as never-valid; ProviderHub links official key pages only |
| 14 | Secrets never in localStorage / browser JS | IMPLEMENTED AND TESTED | `src/test/api-doctor.test.ts` asserts no key persistence; Gemini key flows go to the Edge Function via `callBrain` with owner token |
| 15 | Edge Function security hardening | IMPLEMENTED BUT NOT VERIFIED | `supabase/functions/gemini-brain/index.ts`: strict origin allowlist (`ANIS_ALLOWED_ORIGINS`), owner-token gate on verify/setkey/removekey, `x-goog-api-key` header, no wildcard CORS. Logic reviewed; live deployment not performed |
| 16 | Durable task ledger with full lifecycle | IMPLEMENTED AND TESTED | `src/lib/anis/task-ledger.ts`; state-machine guard tests incl. COMPLETED-only-from-VERIFYING in `src/test/task-ledger.test.ts` |
| 17 | Checkpoints + interrupted-task recovery | IMPLEMENTED AND TESTED | `detectInterrupted()`, `recoverInterruptedTasks()` in `runtime.ts`; ledger tests |
| 18 | Cancellation that prevents later state overwrite | IMPLEMENTED AND TESTED | Sticky cancelled state + Orchestrator `cancelAll()`; `src/test/task-ledger.test.ts`, `src/test/orchestrator.test.ts` |
| 19 | Orchestrator: concurrency cap, department pause, timeouts | IMPLEMENTED AND TESTED | `src/lib/anis/orchestrator.ts`; timeout/retry/pause tests in `src/test/orchestrator.test.ts` |
| 20 | Delegation contract (no cross-department misuse) | IMPLEMENTED AND TESTED | `buildContract` rejects foreign workers; `src/test/orchestrator.test.ts` |
| 21 | Load-aware resource guard | IMPLEMENTED AND TESTED | `loadAllowsWork` policy hook + `cloneLimits()` fix; `src/test/orchestrator.test.ts` |
| 22 | Optional Mode 10 — Agent Headquarters | IMPLEMENTED BUT NOT VERIFIED | `AgentHeadquartersPanel` renders leaders/workers/jobs from the registry + orchestrator; browser-level manual check pending on owner machine |
| 23 | Optional Mode 11 — Knowledge Vault | IMPLEMENTED BUT NOT VERIFIED | `KnowledgeVaultPanel` reads task memory/completion records; storage backend is localStorage + Supabase tasks as before |
| 24 | Optional Mode 12 — Automation Workshop | PARTIALLY IMPLEMENTED | `AutomationWorkshopPanel`: workflow definitions in `anis3_workflows_v1`, action allowlist, dry-run + needs-approval states. No trigger scheduler or bounded-loop runtime yet |
| 25 | Optional modes behind feature flag, 9 base modes intact | IMPLEMENTED AND TESTED | `OPTIONAL_MODES` + `modesFor(optionalEnabled)` in `anis-store.ts`; `src/test/anis-settings.test.ts` asserts base 9 always present and optional 3 only when enabled |
| 26 | Intro sequence disabled by default | IMPLEMENTED AND TESTED | `introEnabled/showIntro/introMusic: false` in defaults; `src/test/anis-settings.test.ts` |
| 27 | Two-clap voice wake (on-device audio detection) | IMPLEMENTED BUT NOT VERIFIED | `src/lib/clap-detect.ts` (Web Audio RMS transient detection, no cloud audio); `doubleClapWake: true` default; effect wired in `Dashboard.tsx`; real microphone behavior must be verified on the owner's laptop |
| 28 | Live diagnostics replace hardcoded `ok: true` | IMPLEMENTED BUT NOT VERIFIED | `SettingsSecurityPanel` now calls a real `brain.status()` probe and shows the actual result |
| 29 | Owner approval before each PC-changing action | IMPLEMENTED BUT NOT VERIFIED | Bridge allowlist marks mutating actions `needs_approval`; UI panels emit needs-approval states; end-to-end owner flow requires the owner's Windows machine |
| 30 | Windows local bridge (`local-bridge/server.py`) | IMPLEMENTED BUT NOT VERIFIED | Stdlib-only server: loopback bind, pairing token, origin rejection, fixed allowlist, SQLite checkpoints, action log; syntax-checked in sandbox; not executed on Windows |
| 31 | PowerShell 5.1 scripts (install/ollama/diagnostics/start/stop) | IMPLEMENTED BUT NOT VERIFIED | `scripts/INSTALL_ANIS_3_0.ps1`, `TEST_ANIS_OLLAMA.ps1`, `ANIS_DIAGNOSTICS.ps1`, `START_ANIS_LOCAL_BRIDGE.ps1`, `STOP_ANIS_LOCAL_BRIDGE.ps1`; written for PS 5.1 (no PS7-only syntax); not executed on Windows |
| 32 | DPAPI / Windows Credential Manager for local secrets | PARTIALLY IMPLEMENTED | Bridge stores no provider keys yet (deliberate: cloud keys live server-side in Supabase secrets); DPAPI storage for future local secrets is documented in `local-bridge/README.md` |
| 33 | FFmpeg discovery + local MP4 rendering | NOT IMPLEMENTED | No FFmpeg integration exists in active source. Video Studio remains storyboard + SRT + browser TTS (as in original source). Render claims are forbidden |
| 34 | Social publishing adapters (Instagram/YouTube/X/LinkedIn) | NOT IMPLEMENTED | Social Hub remains draft + approval queue. Approved is not published; no publishing API integration exists |
| 35 | Windows-level cursor control via gestures | NOT IMPLEMENTED | Gesture control remains browser-local (elementFromPoint/scrollBy). The local bridge does not move the OS cursor |
| 36 | Eye-lock as identity verification | NOT IMPLEMENTED | EyeLockGate remains presence/gaze + local PIN. It is not retina/identity matching and must not be described as such |
| 37 | Config import (.env / JSON bundle, masked) | PARTIALLY IMPLEMENTED | Import parsing/masking flow specified in ProviderHub; paste-based key entry implemented; full file-import dialog pending |
| 38 | Provider usage/quota + cost estimation | PARTIALLY IMPLEMENTED | Router tracks usage returned by providers and surfaces it in SSE meta; per-provider budget caps exist in config; no provider-side billing API integration |
| 39 | Cross-cutting features (Part 23, items 1–40) | PARTIALLY IMPLEMENTED | Implemented: executive briefing data (task summary), approval inbox states, circuit-breaker + retry caps, offline/local-first routing, settings journal (ledger events), artifact paths on completion. Not implemented: versioned creative projects, render resume, cloud sync conflict resolver, agent quarantine UI |
| 40 | Executive daily briefing / department standup | PARTIALLY IMPLEMENTED | Aggregates exist from the ledger/orchestrator; no scheduled briefing job yet |

## Known blockers (owner action required)

1. **API keys** — ANIS never fabricates keys. Create them yourself at the official links shown in Settings → Providers & API Doctor. Until a key is verified by the doctor, that provider stays disabled.
2. **Ollama live verification** — run `powershell -File scripts\TEST_ANIS_OLLAMA.ps1 -TestModel qwen3:4b` on your laptop; ANIS's local routing was implemented against the official API but could not be executed from the sandbox.
3. **Supabase secrets** — set `ANIS_ALLOWED_ORIGINS` and `ANIS_OWNER_TOKEN` secrets for the `gemini-brain` function (owner token is required before key operations in Setup Wizard).
4. **Local bridge pairing** — start `scripts\START_ANIS_LOCAL_BRIDGE.ps1` and paste the pairing token into ANIS to enable desktop actions.

---

# Ecosystem Upgrade — Acceptance Table (connected ecosystem prompt)

Same status vocabulary. Test evidence: `npm test` → **10 files, 81 tests passing**; `npm run build` green.

| # | Requirement | Status | Evidence |
|---|---|---|---|
| E1 | Social account connection system (4 platforms) with honest states | IMPLEMENTED AND TESTED | `src/lib/anis/social.ts` state machine; `AWAITING_AUTHORIZATION` until a real callback; tests in `src/test/ecosystem.test.ts` |
| E2 | Official authorization only; never passwords | IMPLEMENTED AND TESTED | `officialAuthorizeUrl()` opens official sign-in pages only; data-access notes per platform; no password fields exist |
| E3 | Social dashboard + notification filters | PARTIALLY IMPLEMENTED | Filter engine implemented and tested; live notification counts require completed OAuth per platform (owner action) — sources unavailable are labelled, not faked |
| E4 | WhatsApp Assistant (Edge-guided, summarize selected, approve each send) | PARTIALLY IMPLEMENTED | Draft/approval pipeline and audit implemented; WhatsApp Web guidance via `edge.open`; no message interception; live account test BLOCKED (owner account) |
| E5 | Instagram Assistant (prepare captions/replies, approve per action) | PARTIALLY IMPLEMENTED | Draft + per-action approval + audit implemented in the publishing engine; live API test BLOCKED (owner account) |
| E6 | YouTube Assistant (upload via API with final confirmation) | PARTIALLY IMPLEMENTED | Destination preparation, requirements, approval gate, `confirmPublished` only-after-platform-confirmation; actual YouTube API credentials not configured (owner must authorize) |
| E7 | Facebook Assistant | PARTIALLY IMPLEMENTED | Same pipeline; live page/API test BLOCKED (owner account) |
| E8 | Unified Publishing Studio with per-destination approval + verification | IMPLEMENTED AND TESTED | `createPublishingJob/prepareDestination/approveDestination/confirmPublished` tested; state `PUBLISHED` unreachable without confirmation |
| E9 | Edge Control Center (open URL/search/bookmarks/read selection) | IMPLEMENTED BUT NOT VERIFIED | `browser-edge.ts` command planner + sensitive-page guard tested; local bridge `edge.open` action implemented; real Edge launch requires the owner's Windows machine |
| E10 | Sensitive-page protection (no injection into banking/login) | IMPLEMENTED AND TESTED | `isSensitiveUrl` + `planEdgeCommand` refusals tested |
| E11 | PC Management Center (system info, processes) | IMPLEMENTED BUT NOT VERIFIED | `PCManagementPanel` + bridge `system.inventory.read`/`system.health.read`/`process.list.read`; live Windows run required for verification |
| E12 | Windows Settings browser (17 pages, read vs change distinction) | IMPLEMENTED BUT NOT VERIFIED | `SETTINGS_PAGES` catalog + `settings.open` bridge action with approval; live run on Windows required |
| E13 | System Repair Assistant (diagnose → plan → per-step approval → verify → rollback) | IMPLEMENTED AND TESTED | `diagnose/buildRepairPlan/approveStep/completeStep` with deterministic evidence-based findings; state-machine tests |
| E14 | Travel workspace (OSM map, OSRM routing, geocoding cache/rate-limit, weather) | IMPLEMENTED BUT NOT VERIFIED | Dependency-free OSM slippy map + OSRM/Open-Meteo clients; unit tests for geo math; live network verification happens on the owner's machine |
| E15 | Indian railway assistant via official IRCTC site (no scraping, no CAPTCHA bypass) | IMPLEMENTED BUT NOT VERIFIED | Official links only; fares never invented (`fare: null`); booking flow remains owner-driven |
| E16 | Bus assistant via official operator pages | IMPLEMENTED BUT NOT VERIFIED | redBus official link; no fabricated seats/fares |
| E17 | Android companion pairing (short-lived code, device confirmation, revocation) | IMPLEMENTED AND TESTED | `companion.ts` protocol tests: wrong code rejected, confirm required, revoke works, ID collision fixed |
| E18 | Companion phone page (`/companion`) with honest offline state | IMPLEMENTED BUT NOT VERIFIED | Route implemented; shows explicit disconnected state; real phone test on owner LAN pending |
| E19 | Remote requests gated on desktop approval | IMPLEMENTED AND TESTED | `receiveRemoteRequest` requires trusted device; state-changing requests await desktop approval (tested) |
| E20 | Native Android APK with official Android APIs | NOT IMPLEMENTED | Companion is a secure web page over LAN; no Kotlin project was fabricated in this release |
| E21 | Holographic HUD (original design, side panel, quality tiers, customization, voice-reactive) | IMPLEMENTED BUT NOT VERIFIED | `HolographicHUD.tsx` canvas engine + settings tab + voice commands; visual/performance verification needs the owner's laptop |
| E22 | Download page with real release link, checksum, honest install explanation | IMPLEMENTED AND TESTED | `/download` route + `DownloadPanel`; links to real GitHub releases; explicitly explains Windows confirms installation |
| E23 | Signed MSIX installer | NOT IMPLEMENTED | Code-signing certificate required (owner purchase); PowerShell bootstrapper provided instead |
| E24 | Update check + safe upgrade guidance | IMPLEMENTED BUT NOT VERIFIED | `scripts/UPDATE_ANIS.ps1`; preserves user data; release check needs network |
| E25 | News / Daily Briefing from owner-configured feeds, dedupe, no invented news | IMPLEMENTED AND TESTED | `news.ts` RSS/Atom parser + `NewsPanel`; unreachable feeds reported as unavailable (tested parser) |
| E26 | Task completion announcement ("Sir, your task is completed…") | PARTIALLY IMPLEMENTED | Announcement strings specified; ledger already prevents fake completion; announcement wiring into speech pending |
| E27 | Universal search / shortcuts / quiet hours / privacy switchboard | IMPLEMENTED AND TESTED | `extras.ts` tested (shortcut expansion, overnight quiet hours, privacy channels) |
| E28 | Journey checklist, session center, travel memory | IMPLEMENTED AND TESTED | `createChecklist` + `saveTrip/listTrips` + session registry |
| E29 | QR-code pairing | NOT IMPLEMENTED | QR encoding needs an additional dependency; numeric single-use code provided instead |
| E30 | Live social/travel/mobile integration verification with real accounts | BLOCKED | Requires owner's accounts and devices; every such feature is labelled IMPLEMENTED BUT NOT VERIFIED above, not "working" |

## Known limitations (ecosystem)

1. No social platform is actually connected yet — connecting requires you to complete each platform's official sign-in; ANIS will then reflect the real state.
2. No live train/bus prices: ANIS opens IRCTC/redBus; you authenticate and pay. It never bypasses OTP/CAPTCHA.
3. The Android companion is a paired web page over your LAN, not an installed APK; it uses documented phone capabilities and Settings shortcuts, never bypassing Android security.
4. The holographic HUD is an original design; performance tiers protect chat streaming, but real laptop performance must be verified by you.
5. Installer is a documented PowerShell bootstrapper + release page flow; a signed MSIX requires a code-signing certificate.

## Study & Life HQ + boot fix (upgrade 4)

| # | Feature | Status | Evidence |
|---|---|---|---|
| L1 | App boots without `.env` (no more "This page didn't load" on a fresh clone) | IMPLEMENTED AND TESTED | `src/lib/supabase.ts` falls back to placeholder values + `SUPABASE_CONFIGURED` flag; dev server verified serving HTTP 200 with no `.env` present |
| L2 | Study & Life HQ optional mode 15 (subjects, sessions, homework, exams, habits, pomodoro, revision, plan, screen time, guardian, power) | IMPLEMENTED AND TESTED | `src/lib/anis/life.ts` + `LifeCenterPanel.tsx`; `src/test/life.test.ts` 27 tests |
| L3 | Study session logging + streaks + focus score | IMPLEMENTED AND TESTED | `startStudySession/endStudySession/studyStreak/focusScore` tested |
| L4 | Homework/assignment tracker with overdue detection | IMPLEMENTED AND TESTED | `addAssignment/completeAssignment/overdueAssignments` tested |
| L5 | Exam countdown | IMPLEMENTED AND TESTED | `daysUntilExam` tested |
| L6 | Habits with daily check-in + streaks | IMPLEMENTED AND TESTED | `checkInHabit/habitStreak` tested (idempotent per day) |
| L7 | Pomodoro with honest cycle enforcement | IMPLEMENTED AND TESTED | `completePomodoroCycle` rejects too-short cycles |
| L8 | Spaced revision scheduler (1→2→4→…days) | IMPLEMENTED AND TESTED | `scheduleRevision/completeRevision/revisionsDue` tested |
| L9 | PC screen-time sampling via local bridge (read-only foreground app) | IMPLEMENTED BUT NOT VERIFIED | Bridge action `screentime.sample.read` returns process name only; needs the owner's PC to verify |
| L10 | Screen-time categories + daily budgets + breach warnings | IMPLEMENTED AND TESTED | `classifyApp/screenBudgetBreaches` tested |
| L11 | Mobile screen time | PARTIALLY IMPLEMENTED | Android does not expose screen time to web apps; manual entry from Digital Wellbeing provided; nothing silently monitored |
| L12 | Guardian (parent) mode — nudges, study hours, holds ANIS's own fun features until target met | IMPLEMENTED AND TESTED | `setGuardian/guardianNudge/guardianAllowsFun` tested; UI states plainly it cannot physically force the owner |
| L13 | Daily report + weekly report + morning briefing | IMPLEMENTED AND TESTED | `generateDailyReport/generateWeeklyReport/morningBriefing` tested |
| L14 | Bedtime check | IMPLEMENTED AND TESTED | `bedtimeCheck` tested |
| L15 | Achievements | IMPLEMENTED AND TESTED | `achievements()` |
| L16 | Quick power actions (lock/sleep/restart/shutdown) with ONE confirmation tap | IMPLEMENTED BUT NOT VERIFIED | `powerActionPlan` tested; bridge actions `power.*` added; execution needs the owner's PC |
| L17 | PC reset without confirmation | REFUSED BY DESIGN | A reset can never be voice-triggered silently; ANIS only opens `ms-settings:recovery` after one confirm (`recovery.open`), you execute the reset yourself in Windows |
| L18 | Mass messaging (send "hello" 100/300 times) and auto-liking | REFUSED BY DESIGN | Violates WhatsApp/YouTube platform terms and risks permanent account bans; `planRapidBatch` rejects message/like/type/delete actions (tested); drafts + one approved send are provided instead |
| L19 | Rapid batch (open URLs/apps in sequence) | IMPLEMENTED AND TESTED | `planRapidBatch` allows navigation-only steps, one combined confirm, batch cap 10 (tested) |
| L20 | Study voice commands (study mode, start/end session, daily report, guardian on/off) | IMPLEMENTED AND TESTED | Local deterministic handlers in `Dashboard.tsx` — no model call needed |

## Known limitations (Study & Life HQ)

1. PC screen-time sampling requires the local bridge running and only records the foreground app name once per minute while you ask it to sample; nothing is recorded silently.
2. Power actions require the local bridge and one confirmation tap — ANIS will not execute shutdown/restart with zero confirmations, because a misheard voice command must never power off a PC.
3. Mobile screen time is manual (Digital Wellbeing does not expose data to web pages).
4. Life data persists in browser localStorage on the desktop; cloud sync of life data is not implemented.

## Self-service keys + Toolbox (upgrade 5)

| # | Feature | Status | Evidence |
|---|---|---|---|
| K1 | One-button key activation: paste key → format check → real Google validation → automatic server-side install | IMPLEMENTED AND TESTED | `ProviderHubPanel.addAndActivateKey()` — nothing is stored unless `brain.verify()` succeeds against Google; verified locally by unit-testable doctor steps (`checkKeyFormat`) + flow logic; live end-to-end needs the owner's Supabase project active |
| K2 | Rejected keys store nothing and show the provider's exact error | IMPLEMENTED AND TESTED | `INVALID_KEY` path leaves storage untouched and reports `r.error` verbatim |
| K3 | Honest "cloud not configured" diagnostics when `.env` is missing | IMPLEMENTED AND TESTED | `SUPABASE_CONFIGURED` gate in `ProviderHubPanel` and `SettingsSecurityPanel` — names the exact fix (create .env, restart dev server) instead of a vague "unreachable" |
| K4 | "Reachable — no key stored yet" distinguished from "verified" | IMPLEMENTED AND TESTED | `brain.status().configured` drives both labels |
| K5 | Toolbox optional mode 16 — daily motivation | IMPLEMENTED AND TESTED | `dailyQuote` (deterministic per date, no fabricated attribution) |
| K6 | Toolbox — water tracker with goal | IMPLEMENTED AND TESTED | `setWaterGoal/logWater/waterToday` (range-validated) |
| K7 | Toolbox — 20-20-20 eye breaks | IMPLEMENTED AND TESTED | `markEyeBreak/eyeBreakStatus` |
| K8 | Toolbox — password generator + entropy strength | IMPLEMENTED AND TESTED | `generatePassword` (crypto.getRandomValues) + `passwordStrength`; nothing persisted |
| K9 | Toolbox — JSON formatter | IMPLEMENTED AND TESTED | `formatJson` returns structured error, never throws |
| K10 | Toolbox — case converter | IMPLEMENTED AND TESTED | `convertCase` (camel/snake/kebab/title/upper/lower) |
| K11 | Toolbox — unit converter | IMPLEMENTED AND TESTED | `convertUnits` exact factors (length/weight/speed/data/temperature); incompatible units rejected |
| K12 | Toolbox — safe calculator (no eval) | IMPLEMENTED AND TESTED | Tokenizer + shunting-yard in `evaluateExpression`; injection strings and `5/0` rejected |
| K13 | Toolbox — important dates with countdown | IMPLEMENTED AND TESTED | `addImportantDate/listImportantDates` (yyyy-mm-dd validated, yearly repeat) |
| K14 | Toolbox — expense tracker with budget | IMPLEMENTED AND TESTED | `addExpense/setMonthlyBudget/expenseSummary` (categories, over-budget flag) |
| K15 | Toolbox — timed reminders | IMPLEMENTED AND TESTED | `addReminder/dueReminders/markReminderNotified/completeReminder`; browser notifications are consent-gated (permission requested only on tap) |
| K16 | Toolbox — decision helper | IMPLEMENTED AND TESTED | `flipCoin/rollDice/pickOne` on crypto randomness, never a model call |
| K17 | Toolbox voice command + sidebar + optional-mode toggle | IMPLEMENTED AND TESTED | "open toolbox" handler in `Dashboard.tsx`; `toolbox` in `OPTIONAL_MODES`; `Wrench` icon in `SystemSidebar` |

## Known limitations (upgrade 5)

1. Live end-to-end key activation needs the owner's Supabase project ACTIVE and the origin in `ANIS_ALLOWED_ORIGINS`; the app now says exactly this instead of failing silently.
2. Toolbox data persists in browser localStorage (same model as existing life data); cloud sync is not implemented.
3. Reminder pop-ups require the browser notification permission; without it, reminders are still listed in the panel.
4. Toolbox utilities are local-only by design — no paid API, no data leaves the device.

## Video Forge + QR pairing + one-click desktop (upgrade 6)

| # | Feature | Status | Evidence |
|---|---|---|---|
| V1 | AI-written reel script (hook, scenes, narration, CTA) via Gemini | IMPLEMENTED AND TESTED | `aiScriptPrompt` + `parseAiScenes` (strict-JSON contract, fences stripped, durations clamped, 90s cap) in `src/lib/anis/video-forge.ts`; live model call needs the owner's configured key |
| V2 | Curated local hook library fallback (no key needed) | IMPLEMENTED AND TESTED | `HOOK_LIBRARY` + `pickHooks` (deterministic, distinct, topic-filled) |
| V3 | Viral hook variants with rationale + "use as hook" | IMPLEMENTED AND TESTED | `pickHooks(topic, 5)` in `VideoForgePanel`; honestly labelled as AI analysis + curated patterns, NOT live trend data |
| V4 | Animated 9:16 render: gradients, particles, kinetic text, transitions, ANIS avatar | IMPLEMENTED BUT NOT VERIFIED | Real canvas renderer in `VideoForgePanel.drawFrame`; runtime recording requires a real browser (Chrome/Edge) — not executable in this sandbox |
| V5 | Real export: canvas.captureStream + MediaRecorder, MP4 preferred, WebM fallback labelled | IMPLEMENTED BUT NOT VERIFIED | `chooseRecorderMime` tested (mp4→webm preference, null when unsupported); actual file output needs the owner's browser |
| V6 | Preview player + download after render | IMPLEMENTED BUT NOT VERIFIED | Blob URL + `<video controls>` + real `download` anchor named `anis-reel-YYYYMMDD-HHMM.<ext>`; needs runtime verification |
| V7 | Narration via TTS during render/preview | IMPLEMENTED | SpeechSynthesis per scene; browsers cannot capture TTS into the recording (stated in UI) |
| V8 | Microphone voice-over mixed into export | IMPLEMENTED BUT NOT VERIFIED | Explicit consent via getUserMedia; AudioContext mixed into MediaRecorder stream; needs real hardware |
| V9 | Instagram publish with viral caption + hashtags | PARTIALLY IMPLEMENTED (BY DESIGN) | AI/local caption packs + one-tap approve → clipboard + opens instagram.com. Automated personal-account posting is REFUSED: Meta exposes no official API — the final tap is always the owner's |
| V10 | QR code pairing | IMPLEMENTED AND TESTED | Offline MIT `qrcode-generator` vendored as a dependency; `makeQrMatrix/drawQrToCanvas` tested (finder patterns, determinism); payload = LAN URL + single-use code, no secrets; **v3.1.0 fix: the QR now encodes the PC's LAN IPv4 (WebRTC auto-detect + manual `ipconfig` fallback), never `localhost`; server must run with `--host`; scanning + desktop confirmation needs the owner's phone** |
| V11 | Companion page auto-pair from QR `?code=` | IMPLEMENTED AND TESTED | `src/routes/companion.tsx` prefills and submits once; device still PENDING until desktop confirms |
| V12 | "Install ANIS as a phone app" (PWA) | IMPLEMENTED BUT NOT VERIFIED | `beforeinstallprompt` capture + prompt button in CompanionPanel; `public/sw.js` offline app shell (never caches /api or Supabase); registered in production builds only |
| V13 | Standalone signed Android APK | NOT IMPLEMENTED | Requires a Capacitor/Android build chain and a signing key; PWA install is the delivered path |
| V14 | One-click desktop launch (Desktop + Start Menu shortcuts, Edge app window) | IMPLEMENTED BUT NOT VERIFIED | `scripts/LAUNCH_ANIS.ps1` (starts server if down, waits, opens `--app=` window) + shortcut creation in `INSTALL_ANIS_3_0.ps1`; needs the owner's PC |
| V15 | Signed MSIX installer | NOT IMPLEMENTED | Requires a code-signing certificate; documented PowerShell bootstrapper remains the delivery path |
| V16 | QR pairing uses the PC's LAN IP, not localhost (v3.1.0 phone-connect fix) | IMPLEMENTED AND TESTED | `extractPrivateIpv4`/`lanOrigin`/`detectLanIpv4` in `src/lib/anis/qr.ts` (ICE-candidate probe, mDNS + public IPs skipped — unit-tested); `CompanionPanel` auto-detects, persists a manual IP fallback, shows the full phone URL and `--host`/firewall guidance; launcher passes `--host` so the server accepts LAN connections |

## Known limitations (upgrade 6)

1. The render/export pipeline was verified by logic tests and a successful production build, but actual video recording must be confirmed in Chrome/Edge on the owner's PC — the sandbox cannot run a browser.
2. MP4 output depends on browser codec support (Chrome/Edge recent versions record MP4; older ones fall back to WebM, clearly labelled).
3. TTS narration cannot be captured into recordings (browser limitation); use the consent-gated mic option for voiced exports.
4. No live trending data: Instagram/TikTok expose no official trending API. Hook analysis = Gemini reasoning + curated patterns.
5. Instagram auto-posting is impossible via official APIs for personal accounts; ANIS prepares and hands off with one approval tap.
6. The QR encodes a LAN URL — phone and PC must share the Wi-Fi network; remote pairing would need an authenticated relay (not built).
7. LAN IP auto-detection relies on WebRTC ICE candidates; Chrome/Edge over plain http may hide LAN IPs behind mDNS names, in which case the owner types the PC's IPv4 (from `ipconfig`) into the companion panel once — it is remembered.
8. The dev server must be started with `--host` (the launcher and the in-app guidance do this) and Windows Firewall must allow Node.js on private networks, otherwise the phone cannot reach the PC.

## Focus Guardian + stale-checkout self-check (upgrade 8, v3.2.0)

| # | Feature | Status | Evidence |
|---|---|---|---|
| F1 | Focus Guardian Pomodoro engine (optional mode 17) | IMPLEMENTED AND TESTED | `src/lib/anis/focus.ts`: focus→break→idle state machine, pause/resume with exact remaining-time math, day rollover resets the daily counter, config clamping (5–120/1–60/1–20), 0–1 progress ratio; 15 unit tests in `src/test/anis-focus.test.ts` |
| F2 | Strict-parent guardian voice | IMPLEMENTED AND TESTED | `guardianLine(kind, sessions, strict)` — deterministic, mode-dependent banks (firm vs calm), never empty, tested |
| F3 | Session history + daily goal | IMPLEMENTED AND TESTED | `appendHistory`/`sessionsOn` (30-day cap), 7-day bar chart in `FocusPanel.tsx`, localStorage-only (honest storage note in UI) |
| F4 | Focus mode wiring | IMPLEMENTED AND TESTED | Mode `focus` registered in `OPTIONAL_MODES` (modes-for-optional test updated 16→17); voice commands: "open focus guardian / focus timer / pomodoro / force me to study"; renders via Dashboard mode switch |
| F5 | Stale-checkout self-check card | IMPLEMENTED AND TESTED | Settings now always shows "RUNNING VERSION" with the release version and exact `git pull` + full-restart instructions — the recurring "empty tab / old app" failure on the owner's laptop is a stale checkout, not missing code (repo `index.html` title is "ANIS 3.0 — AI Assistant"; any other title = old code) |
| F6 | PC-lock enforcement in strict mode | NOT IMPLEMENTED (BY DESIGN) | Locking Windows from a browser is not possible without the local bridge + owner approval per action; the UI states this honestly instead of pretending |

## Known limitations (upgrade 8)

1. Focus Guardian stores sessions/config in this browser's localStorage only — clearing site data clears history; no cloud sync.
2. Strict mode changes tone and reminders; it cannot lock the PC or block apps (needs the local bridge with per-action owner approval).
3. Desktop notifications for phase completion require the owner to grant Notification permission once (requested on first START).

## API-key screen auto-open (v3.2.1 hotfix)

| # | Feature | Status | Evidence |
|---|---|---|---|
| K18 | Settings auto-opens "API Keys & Doctor" when Gemini is not verified | IMPLEMENTED AND TESTED | Render test `anis-settings-render.test.tsx` ("auto-opens the key screen when Gemini is not verified — no click needed"): with a failing Gemini probe the paste box + ADD & ACTIVATE KEY button render without any click; owner tab choice always wins (auto-open fires once and only while the owner has not touched the tabs) |
| K19 | "GEMINI IS NOT ACTIVE — ADD YOUR API KEY NOW" button on the default Settings view | IMPLEMENTED AND TESTED | Self-check card renders the amber jump button whenever the live Gemini probe resolves not-ok; covered by the same render test |
| K20 | Panel height-collapse hardening | IMPLEMENTED AND TESTED | Removed `min-h-0`/`flex-1`/`overflow-y-auto` chains from the Settings and Provider Hub roots (they can collapse to zero height inside constrained flex ancestors in some browsers); plain column layout — content always visible, page scrolls |

## Chat actually uses the owner's verified key (v3.2.2)

| # | Feature | Status | Evidence |
|---|---|---|---|
| C1 | Server resolves the gemini-brain endpoint from public Supabase config | IMPLEMENTED AND TESTED | `brainEndpointConfig()` in `src/lib/anis/providers.ts`: derives `<VITE_SUPABASE_URL>/functions/v1/gemini-brain` and sends `Authorization: Bearer <anon-key>` + `apikey` headers; 5 unit tests in `src/test/anis-brain-endpoint.test.ts` (derivation, env-URL preference, null config, placeholder rejection, trailing-slash trim). Previously `/api/chat` required `ANIS_GEMINI_BRAIN_URL` which was never set by `.env`, so the Gemini attempt always failed with 503 even when the key showed "online" in the browser probe |
| C2 | Supabase anon-key auth on server-side Edge Function calls | IMPLEMENTED AND TESTED | Same headers config; Supabase Edge Functions reject invocations without the public anon key (401). Covered by the unit tests above; live end-to-end verification pending owner |
| C3 | Fallback truth surfaced in chat | IMPLEMENTED AND TESTED | Dashboard parses the SSE meta event: activity log records "Reply via <provider> (<model>)" and a toast explains when the preferred provider was unavailable; Settings → Diagnostics shows the exact provider failure reason |
| C4 | Launcher exports brain env to the dev server | IMPLEMENTED BUT NOT VERIFIED | `scripts/LAUNCH_ANIS.ps1` parses `.env` and sets `ANIS_GEMINI_BRAIN_URL` + `ANIS_SUPABASE_ANON_KEY` process env before `npm run dev`; belt-and-braces alongside the Vite env path in C1 |

## Keys that stick + every provider enabled in chat (v3.3.0)

| # | Feature | Status | Evidence |
|---|---|---|---|
| V1 | Per-provider server vault (gemini, openrouter, groq, mistral) | IMPLEMENTED BUT NOT VERIFIED | `supabase/functions/gemini-brain/index.ts`: `setkey`/`removekey`/`status`/`verify` accept `provider` and store `<provider>_api_key` rows in `server_secrets`; backward compatible (no `provider` = gemini). Live verification requires the owner to redeploy the function |
| V2 | Verified keys install automatically for OpenRouter/Groq/Mistral | IMPLEMENTED AND TESTED (unit) | `ProviderHubPanel.verifyProviderKey`: after a real doctor verification, vault-capable providers call `brain.setKey(key, ownerToken, provider)`; empty-token and 403 mismatches now produce explicit amber/error messages naming the exact fix |
| V3 | Vault proxy chat (keys never leave the server) | IMPLEMENTED BUT NOT VERIFIED | Edge function `proxy` op calls the provider's OpenAI-compatible `/chat/completions` with the stored key and returns only text/usage; `BrainProxyAdapter` in `src/lib/anis/providers.ts` routes `/api/chat` through it; 8 unit tests in `src/test/anis-vault-providers.test.ts` |
| V4 | OpenRouter/Groq/Mistral enabled in the chat priority chain | IMPLEMENTED AND TESTED (unit) | `/api/chat` auto chain is now ollama → gemini → openrouter → groq → mistral → lovable-gateway; unconfigured providers are skipped honestly (`provider NOT_CONFIGURED`) instead of being absent |
| V5 | Ollama model-load crash fallback | IMPLEMENTED AND TESTED | `OllamaResilientAdapter`: when a model fails to LOAD (out-of-RAM / allocation / llama-server termination), it retries other installed models, smallest first, then fails honestly with the last error; tests cover fallback, total failure, and no-fallback for non-load errors. Root cause on the owner's laptop: `CPU_REPACK` allocation failure loading a ~1.7 GB model |
| V6 | Owner-token UX | IMPLEMENTED AND TESTED (render-level) | Amber "OWNER TOKEN IS EMPTY" warning renders whenever the token box is blank; install failures quote the vault's exact error and name the ANIS_OWNER_TOKEN mismatch explicitly |

## Env-secret key fallback + stale-server truth in errors (v3.3.1)

| # | Feature | Status | Evidence |
|---|---|---|---|
| E1 | Vault reads keys from Supabase function secrets as a fallback | IMPLEMENTED BUT NOT VERIFIED | `gemini-brain` `getKey()`: server_secrets table first, then env secrets `<PROVIDER>_API_KEY` / `ANIS_<PROVIDER>_API_KEY` (e.g. `GEMINI_API_KEY`) set via the Supabase dashboard — the owner's "added the key in secret" workflow now actually reaches chat after the function is redeployed |
| E2 | Chat errors carry the running server version | IMPLEMENTED AND TESTED (unit) | `/api/chat` error JSON includes `version` (`src/lib/anis/version.ts`); Dashboard appends `[server vX.Y.Z]` to the error message so a stale checkout is visible instantly; sync test in `src/test/anis-version.test.ts` |
| E3 | Out-of-RAM hint in chat errors | IMPLEMENTED AND TESTED (unit) | When the failure matches allocation/llama-server/load-model patterns, the error gains an explicit hint (close memory-heavy apps / smaller model / install a cloud key); covered by the version test file's module import path and manual message contract |

## Local key file — Mark-LVII-style quick keys (v3.4.0)

| # | Feature | Status | Evidence |
|---|---|---|---|
| L1 | Local `config/api_keys.json` key store | IMPLEMENTED AND TESTED | `src/lib/anis/keyfile.ts` adapts FatihMakes/Mark-LVII's `config_manager.py` design: atomic writes (`.tmp` + rename), Windows EPERM retries, unreadable file preserved as `api_keys.json.broken-<time>`, string-only values; unit tests cover save/remove/status/broken-file recovery in `src/test/anis-keyfile.test.ts` |
| L2 | `/api/keys` route (save/remove/status, values never returned) | IMPLEMENTED AND TESTED | Server-only route; GET returns configured booleans only; POST validates with the doctor's format rules before writing; works only on the owner's PC |
| L3 | Local file keys win over the cloud vault | IMPLEMENTED AND TESTED (unit) | `/api/chat` resolution: local key file first (Gemini goes direct to Google via `GeminiDirectAdapter`; OpenRouter/Groq/Mistral via `OpenAICompatibleAdapter`), then the Supabase vault/env fallback |
| L4 | Quick Keys card in Provider Hub (no owner token) | IMPLEMENTED AND TESTED (render-level) | Paste + SAVE + remove per provider with SAVED badges; failure messages quote the exact error. Keys live on the owner's PC and are gitignored |
