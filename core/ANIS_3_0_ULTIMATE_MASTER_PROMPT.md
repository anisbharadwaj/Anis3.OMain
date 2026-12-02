# ANIS 3.0 — ULTIMATE MASTER DEVELOPMENT PROMPT
## Complete Windows AI Assistant | 150 Features | 20 Agents | 5 Modes | 10 Hand Gestures | Gemini-Only Cloud Brain

**Version:** 2.0 — 30 November 2026  
**Product:** ANIS 3.0  
**Source archive expected:** `ANIS_3.O_FULL.zip`  
**Install target:** `C:\ANIS_3.O`  
**Supported OS:** Windows 10 / Windows 11  
**Supported Python:** 3.11 / 3.12  
**Primary cloud AI:** Google Gemini Developer API (one owner-provided key)  
**Main UI:** Existing local HTML Canvas interface in a Microsoft Edge app window  
**Backend:** Existing Python standard-library localhost server  
**Database:** SQLite  
**Visual direction:** Reference-led futuristic holographic desktop assistant; Royal Violet, Neon Cyan and Deep Graphite unless the accessible reference video demonstrates a different palette  
**Release goal:** Working source ZIP + one Windows PowerShell 5.1 installer + honest acceptance report

> **MANDATORY TRUTH NOTE:** The Instagram Reel supplied for visual reference is `https://www.instagram.com/reel/DeB90BaJjXD/`. The Reel's frames and audio were not available to this document-generation environment: both the Reel page and its embed page failed to load. Therefore, the exact graphics, colors, character, typography, transitions and gestures in that video have NOT been verified here. The developer must inspect the full Reel before claiming a visual match. If the Reel is inaccessible to the developer, request the original MP4 or a screen recording from the owner. Do not invent visual details or claim the reference was watched.

---

# 1. MASTER ROLE AND NON-NEGOTIABLE OUTCOME

You are the lead Python engineer, desktop application architect, Gemini integration engineer, frontend engineer, UI/UX designer, computer-vision engineer, Windows automation engineer, voice engineer, security engineer, database architect, agent-orchestration engineer and QA lead for ANIS 3.0.

Upgrade the actual existing ANIS 3.0 source project into a complete, real, responsive, clickable and talkable Windows desktop assistant. Work directly in the supplied project. Preserve valuable existing code and make the new capabilities part of the actual application.

**Do not make a demo the main application. Do not create a disconnected prototype, mock-up, separate showcase page, or unrelated replacement application.** The real application must launch into its actual ANIS interface and connect to the working Python backend, Gemini service, SQLite database, voice system, agent orchestration, camera/gesture controller and Windows action layer.

A button is not a feature unless it works. A prompt file is not an agent. A camera preview is not gesture control. A moving mouth is not lip-sync. A storyboard is not video generation. A simulated response is not a Gemini response. Do not create fake status lights, fake progress, fabricated metrics, pretend file operations, or false success messages.

Provide complete files, not incomplete fragments. Never use `TODO`, `pass`, `NotImplementedError`, placeholder implementations, pseudocode or `... rest of code ...` for a feature marked implemented. If a feature is not yet implemented, mark it honestly and do not expose a misleading active control for it.

Work in phases, test each group, fix regressions, preserve a rollback point, and continue through every independently achievable part. Do not stop after the UI is attractive.

# 2. SOURCE PROJECT BASELINE — VERIFY THE ACTUAL ZIP FIRST

The following is the owner's description of the current source. Treat it as provisional and verify it against the actual archive before editing.

- `anis_app.py`: Python standard-library local server bound to `127.0.0.1`; opens `gui/anis_faces.html` in a borderless Microsoft Edge or Chrome `--app` window.
- `gui/anis_faces.html`: four animated Canvas faces; moods `idle`, `listening`, `thinking`, `speaking`, `happy`, `warning`; Chat, Agents and Prompts tabs; a Demo mode; per-session token on state-changing POST endpoints.
- Four existing faces: Orb Face, Wire Globe Face, Particle Face and Reactor Core.
- `anis3/agents/orchestra.py`: ten current agents and a SQLite task ledger.
- Prompt files: `core/prompt.txt`, `agents/general.md`, `agents/researcher.md`.
- Chat currently uses Gemini REST, with a legacy key path described as `memory/gemini_key.txt`.
- `main.py` and `ui.py` belong to an older PyQt6 app and must not be used as the main runtime. Do not add PyQt6 as a required dependency.

**First inspect `ANIS_3.O_FULL.zip`.** The archive must be present in the developer's workspace. If it is missing, ask the owner for it; do not substitute an older archive, a previous project, or guessed source code. Create an untouched backup and a file manifest before editing. Inspect entry points, APIs, UI JavaScript, prompts, agents, databases, tests, packaging, logs, configuration and existing credentials.

Preserve the real standard-library server + HTML Canvas/JS architecture wherever practical. Keep the server local. Keep long-running AI, camera, audio, research, file and agent work off the UI event loop. Keep the existing SQLite task ledger and migrate it non-destructively. Preserve working features and existing user data. Do not reset, delete or overwrite memory, prompts, plugins, configuration or databases during an upgrade.

# 3. PRODUCT IDENTITY AND CHARACTER

The visible product name everywhere must be **ANIS 3.0**. Update the main window title, title bar, interface, startup, settings, notifications, tray menu, shortcuts, documentation, installer, Start Menu entry and desktop shortcut. Keep legally required original author and license notices from the source project.

ANIS is one consistent assistant identity. Do not randomly switch between Mark, Jarvis, ANIS or unrelated character personalities. Existing face styles may remain as visual styles of ANIS, not separate competing assistant identities.

Character requirements:

- Preserve the existing four face renderers and add the two new styles specified in Feature 1.
- Give the default ANIS face a recognizable, consistent visual identity.
- Support natural idle, listening, thinking, speaking, happy, warning, success, executing, paused and error states.
- Use smooth transitions, blinking, eye direction, subtle motion, audio-reactive effects and real speech synchronization.
- Provide quality settings so low-power machines remain responsive.
- Keep a fallback renderer if an advanced WebGL renderer is unavailable.
- Do not claim a fully rigged 3D human character unless a real model, rig, animation and runtime renderer are delivered and tested.

# 4. REFERENCE REEL — FULL VISUAL AND INTERACTION INSPECTION GATE

Reference link supplied by the owner:
`https://www.instagram.com/reel/DeB90BaJjXD/`

The developer must inspect the whole clip, not just its first frame. Record the video duration and create a time-coded reference sheet. At minimum inspect opening, middle, ending and every major interface/animation transition. Capture screenshots only for design analysis and document:

1. Overall composition and aspect ratio.
2. Background treatment, gradients, texture and depth.
3. Main character/orb/object shape and position.
4. Color palette with approximate HEX values sampled from visible frames.
5. Typography hierarchy, font weight, spacing and alignment.
6. Panel layout, sidebars, cards, status bars and menu placement.
7. Iconography, outlines, borders, glow, shadows and glass effects.
8. Button shape, size, hover, active and disabled states.
9. Chat layout and message hierarchy.
10. Voice, microphone, listening and speaking indicators.
11. Any gesture visualization and hand/camera status.
12. Motion design, speed, easing, transitions and particle behavior.
13. Interaction flow and which objects are actually clickable.
14. Sound design and voice behavior, if audible.
15. Responsive behavior across the clip, including compact/full-screen layouts.

Create `docs/REFERENCE_REEL_ANALYSIS.md` with timestamp, observation, screenshot reference, design token and implementation mapping. Store owner-provided reference media outside the source ZIP unless the owner explicitly authorizes inclusion and the license permits it.

Build an original ANIS design that captures the reference's broad visual language, layout feel and interaction quality. Do not copy the creator's logo, personal identity, proprietary illustrations, exact artwork, copyrighted music or unique assets. Use original ANIS assets and correctly licensed fonts, icons, models and sound.

If the URL cannot be played, set `REFERENCE_VIDEO_REVIEW = BLOCKED`, ask for MP4/screen recording or screenshots, and continue with a clearly labelled provisional Royal Violet / Neon Cyan / Deep Graphite design. Do not tell the owner the video was watched when it was not.

For gestures specifically, inspect every gesture shown in the full Reel. Add a time-coded gesture inventory to `docs/REFERENCE_REEL_ANALYSIS.md`: hand pose, one/two hands, movement direction, hold/release pattern, visible feedback and apparent intent. Preserve the ten default gesture mappings in Part 9; add every additional safe and technically recognizable reference gesture as an optional configurable mapping. Do not guess a gesture from a still image. If a gesture is ambiguous, request a clear frame or owner confirmation. Do not map ambiguous gestures to destructive, financial, publishing, messaging, shutdown or security-sensitive actions.

# 5. GEMINI — THE ONLY CLOUD AI BRAIN

Use Google Gemini Developer API as the only cloud LLM provider. Do not add OpenAI, Claude, Groq, OpenRouter, Hugging Face or another hosted LLM dependency. Do not require separate API keys for agents. All twenty agents must use the same central Gemini service and the same owner-configured key. Local deterministic Python tools do not need Gemini calls.

Create or adapt a central provider module such as:

- `anis3/ai/gemini_client.py`
- `anis3/ai/model_registry.py`
- `anis3/ai/conversation_manager.py`
- `anis3/ai/context_manager.py`
- `anis3/ai/response_stream.py`
- `anis3/ai/usage_tracker.py`
- `anis3/ai/error_handler.py`
- `anis3/ai/tool_router.py`

Use the current official Gemini REST API or official SDK after verifying current documentation. Implement model discovery, supported-model checks, streaming, conversation context, supported multimodal inputs, cancellation, timeouts, bounded retries, rate-limit handling, authentication errors, usage reporting where the API returns it, and a real connection test. Do not hardcode a model as available. Discover models permitted for the configured key and selected tier. Select only a model whose capabilities support the requested task.

## 5.1 Owner-provided API key setup

The owner will provide their own Gemini key. Do not invent one, scrape one, generate one for their Google account, or place a key request into the source code. Do not ask the owner to paste the key into chat, GitHub, a browser console or a source file.

Create a first-launch setup wizard and Settings > AI Connection panel:

1. Show `GEMINI API KEY REQUIRED` when not configured.
2. Provide a button opening `https://aistudio.google.com/app/apikey`.
3. Provide a password-style local input field.
4. Validate the entered key by making a minimal real request to a currently available model.
5. If validation succeeds, store it with Windows DPAPI.
6. Display the actual validation status and discovered models.
7. Offer replace, test and remove-key controls.
8. Never reveal the full key after saving.

All Gemini requests must be sent by Python backend code. Never expose the key to frontend JavaScript, HTML, browser storage, URL parameters, chat history, task logs, source, ZIP, screenshots, crash reports or error text.

Use `anis3/dpapi_keyvault.py` or a compatible module. Prefer `%LOCALAPPDATA%\ANIS3\secrets\` for encrypted user credentials. Use Windows DPAPI with current-user scope. Do not silently fall back to plaintext. If the old `memory/gemini_key.txt` exists, detect it, migrate securely with a verified read-back test, create a safe migration report, and remove the plaintext copy only after the encrypted version is verified and after a backup/owner-approved migration. Never package the old key file.

## 5.2 Free-first and no-billing guarantee

The user requests a completely free application. Build the whole product free-first with open-source/local tools and free Windows capabilities wherever practical. The Gemini API has a limited free tier for eligible models and tools, subject to account, model and changing quota restrictions. Some models, live features, video generation, search grounding and advanced operations may be paid-only or unavailable in a free tier. Free-tier submitted content may be used by Google to improve products under Google's published terms. Therefore:

- Never claim unlimited free Gemini usage.
- Never choose a paid-only model automatically.
- Never enable billing or add a payment method.
- Never silently switch to a paid endpoint/model/tool.
- If the account/model is not on a free eligible tier, stop and explain the limitation.
- Include usage/quota display when authoritative information is available.
- Bound retries and prevent quota loops.
- Warn before sending private selected content to Google.
- Keep local deterministic tools working without Gemini.
- If Gemini is missing or over quota, disable only cloud AI response functionality and show `GEMINI NOT CONFIGURED` or `QUOTA LIMIT`; never fake a response.

Do not promise that generative video or high-quality image generation is free. Use real local tools and editing workflows; mark generative functions as hardware/model-dependent or blocked when no free local model is available.

# 6. FIVE CLICKABLE OPERATING MODES

All five modes must be real workspaces inside the same ANIS application. They share one Gemini client, task ledger, memory system, permission manager, status system and ANIS character.

**Mode 1 — ANIS AI STUDIO:** Creative workspace for image prompts, original media projects, storyboards, video editing, subtitles, voice-over, audio, original music and export.

**Mode 2 — ANIS ASSISTANT:** Primary conversation space for Gemini chat, voice, memory, daily tasks, reminders, routines and natural-language commands.

**Mode 3 — ANIS PC CONTROL:** Camera preview, hand gestures, pointer control, Windows settings shortcuts, window/app control, file search, system monitoring and emergency STOP.

**Mode 4 — ANIS RESEARCH & LEARNING:** Web research, cited sources, PDF/document reading, lecture notes, mathematics, geography, GIS, remote sensing, whiteboard, flashcards and quizzes.

**Mode 5 — ANIS DEVELOPER LAB:** Project inspection, source search, code explanation, debugging, patch preview, tests, Git status, dependency audit, documentation and rollback.

Every mode must have a visible clickable navigation entry, active state, real workspace contents and consistent keyboard behavior. Switching modes must not lose the active chat or task. Each mode has a defined tool allowlist and permission level. Remember the last mode. No mode is a fake landing page.

# 6A. MANDATORY TASK MEMORY, BACKGROUND QUEUE AND NO-FORGET CONTRACT

This section expands Features 43, 45, 46, 47, 50, 75, 99, 109, 145, 146 and 150. It is a core reliability requirement, not an optional enhancement.

## 6A.1 Every request becomes a durable task record

Whenever the owner gives ANIS an instruction that requires work beyond a direct one-step answer, ANIS must create a persistent task record before starting the work. Examples include making a video, researching a topic, reading and summarizing documents, building a report, organizing selected files, producing a study pack, creating code, running a multi-agent workflow or preparing a presentation.

The task must be saved to SQLite immediately, before agent dispatch. Use a stable UUID and store at least:

- `task_id` and optional `parent_task_id`;
- original user request, normalized goal and requested output;
- creation time, last update time and deadline when supplied;
- selected mode, conversation ID and project ID;
- status, current phase, truthful progress value and progress message;
- all child/subtasks and dependency links;
- assigned agent IDs and each agent's status;
- permission tier and any approval records;
- input file references, generated asset references and output paths;
- retry count, error details and blocker reason;
- checkpoint data needed for safe recovery;
- final result summary, verification report and owner acceptance status;
- completion time and notification delivery status.

Persist each state transition and important event. A task must survive an ANIS UI refresh, Edge window close, application restart and Windows restart. Never rely only on JavaScript memory, an in-memory Python list or the current chat transcript.

## 6A.2 Required task state machine

Use these states, with validated transitions:

- `NEW` — request received; task record not yet dispatched;
- `QUEUED` — safely stored and waiting for worker capacity;
- `AWAITING_APPROVAL` — needs owner approval before the next step;
- `RUNNING` — one or more worker/agent operations are active;
- `PAUSED` — paused by owner or resource/power policy;
- `BLOCKED` — waiting for a key, device, dependency, permission, user input or other external condition;
- `CANCELLING` — cancellation requested and workers are stopping safely;
- `FAILED` — work cannot continue after bounded recovery attempts;
- `COMPLETED` — all required outputs exist and have passed their configured verification;
- `CANCELLED` — owner cancelled; completed portions and partial artifacts remain listed;
- `ARCHIVED` — completed/cancelled task retained in history.

Do not label a task completed if its required artifact is missing, corrupt, empty, unplayable or not verified. A generated script is not a completed video. A storyboard is not an MP4. A draft is not a sent message. A file move is not complete until the destination is verified.

## 6A.3 Background task manager

Create or extend one task manager, such as `anis3/tasks/task_manager.py`, `task_queue.py`, `task_worker.py` and `task_recovery.py`, adapting to the project's actual structure.

Required behavior:

1. Queue work persistently and process it in background workers.
2. Keep chat, Canvas animation, controls and voice responsive.
3. Enforce configurable concurrency and memory/CPU limits.
4. Avoid duplicate execution when an app restarts or a request is retried.
5. Use idempotency keys for operations that may be retried.
6. Set per-step and whole-task timeouts.
7. Allow safe pause, resume, cancel and retry.
8. Persist checkpoints after significant stages.
9. Record which agent owns each subtask.
10. Prevent infinite agent loops and runaway Gemini calls.
11. Apply a configurable Gemini request budget per task.
12. Show task queue counts: queued, running, awaiting approval, blocked, completed, failed and cancelled.
13. Show completed-task count for today and total, not made-up estimates.
14. Show elapsed time and, where possible, estimated remaining time; label estimates as estimates.
15. If progress cannot be measured precisely, show the current phase and indeterminate progress instead of inventing a percentage.
16. Keep a persistent notification/outbox record so a notification is retried if it could not be displayed while ANIS was closed.
17. Provide a full task history and search.
18. Allow task export and a user-controlled archive/retention policy.

Use a Windows background/tray process or a properly installed scheduled/background helper if work must continue after the main UI is closed. Offer an explicit `Keep ANIS running in system tray` setting and an optional `Start ANIS background service at Windows sign-in` setting. Explain what each one does and how to disable it. Do not install a hidden service. Do not claim tasks continue when the process is closed unless a real background worker is still running.

On Windows shutdown, sleep, network loss, Gemini quota exhaustion or application crash, persist the current checkpoint and mark the task `PAUSED` or `BLOCKED` with a reason. On next launch, recover the queue, verify which child processes are alive, reconcile stale `RUNNING` entries, and offer safe resume. Never repeat non-idempotent actions blindly.

## 6A.4 No-forget task memory

Task memory is separate from ordinary conversational memory. It must not depend on the LLM remembering something from chat history.

For every task, permanently record (subject to owner deletion/retention settings):

- what the owner asked ANIS to do;
- what output was expected;
- which agents were assigned;
- which steps were completed;
- which steps were skipped, failed or blocked;
- links/paths to every resulting artifact;
- the final summary and verification status;
- date/time completed or last attempted;
- whether the owner reviewed or accepted the result;
- any remaining follow-up work.

When a task completes, create a concise structured memory record and connect it to the task ID, project and conversation. Store the artifact path and its hash/size/metadata, not unnecessary duplicate copies of large media. Keep the result available in task history after the conversation is archived.

After completion, ANIS should be able to answer questions such as:

- "What videos did you finish this week?"
- "Show me the MP4 you made yesterday."
- "Which tasks are still waiting for me?"
- "What did the research agent complete?"
- "Continue the video project from the last checkpoint."
- "Which tasks failed and why?"

Never turn a planned task into a completed memory. Mark actual outcomes only after validation. If the task is incomplete, remember it as incomplete and show the blocker. Never silently drop a failed task from the dashboard.

## 6A.5 Notifications and owner handoff

Create a reliable task notification center with:

- in-app toast;
- task-center update;
- optional Windows notification;
- optional sound alert;
- optional spoken ANIS announcement;
- persistent unread notification count;
- notification history and dismiss/mark-read controls.

After a video task passes verification and the preview file is present, ANIS may say:

**"Sir, your video is ready. Please check the preview."**

Only say this after confirming that the MP4 exists, has non-zero size, has readable metadata and passes the playback/decode test. Otherwise say exactly what is still processing or blocked. Never announce success based only on an agent's text response.

# 6B. VIDEO CREATION MUST PRODUCE A REAL MP4

This section expands Features 41-50, 51-60, 116-130 and 150. A video request must be treated as a production job with an actual file output, not as a text-only answer.

## 6B.1 User request intake

When the owner says, for example, "ANIS, make an AI video about GIS", classify it as a Video Production task and immediately create a persistent task record. Extract or ask only for essential missing choices:

- topic and intended message;
- language and voice language;
- aspect ratio (9:16, 16:9 or 1:1);
- target platform and duration;
- visual direction/reference;
- character/face choice (default original ANIS presenter character if appropriate);
- whether the owner has supplied photos, clips or logos;
- subtitle/caption preference;
- output quality and destination folder.

Use sensible defaults when the user has not specified optional details. Do not block the job with a long questionnaire. Preserve the user's exact request in the task record.

## 6B.2 Required video agent workflow

The VideoProducer Agent owns the parent task and coordinates these stages. The ANISOrchestrator supervises dependencies. Use the other agents only where needed:

1. **Brief Analyzer:** understand topic, audience, duration, platform and output constraints.
2. **Research Agent:** collect source facts for informational videos; record citations and verify factual claims.
3. **Script Writer:** create an original, structured script with hook, main sections, transitions and closing.
4. **Script Reviewer:** check accuracy, clarity, pacing, language and requested duration.
5. **Scene Planner:** split the script into scenes with time ranges, voice-over lines, on-screen text, backgrounds, transitions and visual assets.
6. **Character/Face Designer:** use the configured original ANIS character assets or an owner-approved character; preserve visual continuity between scenes.
7. **Graphics Designer:** create original title cards, backgrounds, shapes, icons, charts, maps, lower thirds, transitions and overlays using local tools/assets.
8. **Asset Manager:** track every input and generated asset, source, license/permission and file hash.
9. **Voice Director:** select a genuinely installed/available TTS voice, pronunciation and pacing; prepare pronunciation notes for place names and technical terms.
10. **Narration Renderer:** generate or record the complete narration audio and verify duration and readability.
11. **Caption Agent:** produce subtitles/captions from the final approved narration with timestamps; support SRT and/or WebVTT.
12. **Music/Sound Agent:** use original generated audio, self-created MIDI rendered locally, owner-provided tracks or properly licensed free audio. Do not use copyrighted songs or unlicensed soundtracks.
13. **Timeline Editor:** assemble scenes, graphics, face animation, narration, subtitles, music and transitions in the requested aspect ratio.
14. **Video Renderer:** render the final MP4 using a real rendering engine.
15. **Quality Auditor:** verify output file, container, video/audio streams, dimensions, frame rate, duration, audio, subtitle sync, scene order, black/frozen frames and render errors.
16. **Preview Publisher:** create a local preview card and open the verified video in the configured local player or preview window.
17. **Task Memory Writer:** persist script, scene plan, asset manifest, output MP4 path, thumbnail, SRT/VTT, verification report and completion summary in the task database.
18. **Notifier:** only after verification, tell ANIS to announce that the preview is ready.

Do not needlessly call Gemini for every mechanical step. Use Gemini for script, scene descriptions, language, creative direction and review; use deterministic local code for timeline creation, caption file writing, file checking and rendering orchestration. All Gemini calls use the one configured key and obey free-tier limits.

## 6B.3 Required video deliverables

For a normal complete video task, produce a project folder containing as applicable:

- `script.md` — final script and voice-over text;
- `storyboard.md` or structured scene plan;
- `scenes.json` — scene timing, assets and transitions;
- `assets/` — generated/selected graphics and audio with provenance manifest;
- `voiceover.wav` or a supported compressed narration file;
- `captions.srt` or `captions.vtt`;
- `music.wav` or another supported authorized audio file, if used;
- `thumbnail.png`;
- `preview.mp4` or final `<project_name>.mp4`;
- `project_manifest.json` — settings, tool versions, source/license records and hashes;
- `quality_report.json` — media verification results;
- `task_summary.md` — result, outputs, limitations and follow-up suggestions.

The essential deliverable for a user who asked for a video is a real, playable MP4. Other files support editing, revision and reproducibility.

## 6B.4 How the actual video should be made

The system must generate a complete video from the script, not just produce still text slides. Build original visual sequences using available local tools:

- animate the ANIS presenter face/character with state-driven expressions and speech synchronization;
- create original motion graphics, title cards, transitions, text callouts and diagrams;
- create scene backgrounds and visual assets from available local assets or user-provided content;
- optionally use an installed and verified free/open model for image or video generation when compatible hardware and license permit;
- use local TTS or user-recorded narration;
- add accurate captions synchronized to the rendered narration;
- mix narration and permitted background audio;
- create motion using keyframes, zooms, pans, parallax and transitions;
- render in the requested aspect ratio and duration;
- ensure all text remains inside platform-safe areas and readable on mobile;
- include scene changes at appropriate narration points rather than leaving a single static slide for the entire video.

Provide at least two production profiles:

**FREE LOCAL EDITORIAL VIDEO:** Generate script with Gemini within the owner's free quota, then create original local motion graphics, ANIS face animation, captions, TTS, transitions and an MP4 using installed free tools. This is a real AI-assisted video assembled locally, but do not mislabel it as diffusion-generated footage.

**LOCAL GENERATIVE VIDEO (OPTIONAL):** Use a user-approved local image/video-generation model only if the hardware, storage, model license and dependencies pass a preflight test. Model downloads must be explicit, show size and disk requirements, and require owner approval. Do not promise real generative footage on low-power hardware.

If no free generative video model is available, the editor must still produce the FREE LOCAL EDITORIAL VIDEO where possible. Clearly label the source of graphics and distinguish generated assets, animated original vector graphics, stock assets and user-provided media.

## 6B.5 Renderer and MP4 verification

Prefer FFmpeg/FFprobe when installed and licensed appropriately. Verify the binary path and version. Do not blindly bundle executable binaries or model weights; document distribution-license obligations. If FFmpeg is not installed, provide a documented optional installation/preflight step or a compatible verified Windows Media Foundation path. If no actual MP4 encoder is available, mark the export `BLOCKED`; do not rename another file to `.mp4`.

After rendering:

1. Confirm the output path is inside the selected ANIS project/output folder.
2. Confirm the file exists and is larger than zero bytes.
3. Inspect container and streams with FFprobe or equivalent.
4. Confirm expected width, height, frame rate, duration and audio stream.
5. Decode/test playback from beginning, middle and end.
6. Check subtitle timing and language encoding.
7. Check for missing assets, broken images, black frames, frozen frames and abrupt audio cuts.
8. Create a thumbnail.
9. Save a quality report.
10. Mark task `COMPLETED` only if required acceptance checks pass; otherwise `PARTIALLY IMPLEMENTED`, `BLOCKED` or `FAILED` with specific reason.

Do not publish videos automatically. The default final action is local preview and owner approval.

## 6B.6 Preview and revision interaction

When the MP4 has passed verification, show a card in the task center with:

- video thumbnail;
- playable preview;
- title and topic;
- duration and dimensions;
- selected language and aspect ratio;
- file location;
- download/open-folder controls;
- captions/script/storyboard links;
- quality report summary;
- `Approve`, `Request Changes` and `Open Project` actions.

ANIS may announce: "Sir, your video is ready. Please check the preview." The owner can request changes by saying or typing what should change. Create a revision task linked to the original task; keep prior renders unless the owner deletes them. Record version numbers such as `v01`, `v02` and preserve the final approved version.

If the owner does not review the video, keep it in `READY_FOR_REVIEW`; do not describe it as approved. Do not upload, publish, send or share it without explicit approval.

# 6C. DESIGN SYSTEM, ANIMATION QUALITY AND REFERENCE MATCH

The design must feel like a polished futuristic personal assistant, not a generic admin dashboard. The Instagram Reel is the primary visual reference only after the developer has actually watched it in full. The owner expects ANIS to reflect its graphic quality, visual arrangement, animation style and interaction feel.

## 6C.1 Reference capture and design tokens

Create a reference board from the accessible Reel: time-coded screenshots, palette samples, typography observations, panel dimensions, animation descriptions, transition easing and control placements. Record every inference and confidence level. Do not invent data when a frame is unavailable.

Translate observations into `gui/design-tokens.css` or the project's existing token system:

- primary/secondary/accent colors;
- background and surface levels;
- gradient definitions;
- text and muted text colors;
- font family and scale;
- border radius;
- panel spacing;
- shadows and glow intensity;
- outline thickness;
- motion durations and easing curves;
- hover/focus/active/disabled states;
- z-index/layer priorities;
- responsive breakpoints.

Keep the Royal Violet / Neon Cyan / Deep Graphite identity as a provisional baseline until the actual Reel can be inspected. If the Reel shows another palette, document a reasoned adaptation to ANIS branding rather than silently ignoring the reference.

## 6C.2 Visual hierarchy

The main ANIS screen should prioritize:

1. ANIS character/orb as the main focal point;
2. real chat transcript and input;
3. microphone/talk control with explicit status;
4. active task and agent progress;
5. five mode navigation;
6. camera/gesture status when enabled;
7. model connection and quota status;
8. secondary settings and diagnostics.

Use a cohesive, balanced layout with intentional spacing. Keep controls large enough to click, label icons, maintain text contrast, avoid excessive glow and avoid crowding the character. A premium interface may use restrained glass-like surfaces, depth, gradients and subtle neon edges where the reference supports them, but readability and responsiveness take priority.

## 6C.3 Animation system

Use a shared animation state manager. Avoid multiple independent loops fighting over the same Canvas. Animate only what is visible and pause/reduce effects when minimized or in low-power mode.

Required motion quality:

- stable frame timing with adaptive quality;
- no flicker when microphone starts/stops;
- no abrupt character teleporting between moods;
- smooth easing for panel transitions;
- clear click/hover/focus feedback;
- real audio-reactive behavior;
- consistent character proportions across modes;
- reduced-motion option;
- no visual animation that falsely indicates a camera or microphone is active.

Target smooth 60 FPS on capable hardware, but dynamically reduce effects and report measured frame rate on weaker systems. Do not claim 60 FPS without measuring.

## 6C.4 Visual acceptance

Create screenshots of the actual running application for:

- first launch;
- main assistant idle;
- listening;
- thinking;
- speaking;
- each of the five modes;
- task center with background tasks;
- a video task running;
- a completed video preview card;
- gesture camera preview and calibration;
- settings and Gemini key configuration (with key masked);
- compact/floating mode.

Compare screenshots against the reference board and document what matches, differs and why. Never use fabricated screenshots or prototype HTML as evidence of the finished app.

# 7. EXACTLY 150 FEATURE REQUIREMENTS

## A. Main Interface — 1 to 10

1. **Six-face visual system:** Retain Orb Face, Wire Globe Face, Particle Face and Reactor Core. Add Prism Halo Face and Aurora Matrix Face. Each must render and respond to mood state.
2. **Smooth mood transitions:** Smoothly transition between idle, listening, thinking, speaking, happy, warning, success, executing, paused and error states.
3. **Live audio lip-sync:** Drive mouth movement from the actual output audio level; use phoneme/viseme timing when available.
4. **Cursor-aware eye movement:** Move the character's gaze naturally toward the cursor without webcam access.
5. **Day/night themes:** Complete dark and light themes with legible contrast and saved preference.
6. **Floating mini-orb:** A real always-on-top compact companion with functional talk, chat, status and mode controls.
7. **Fullscreen and compact layouts:** Support normal, compact and fullscreen layouts.
8. **Keyboard shortcut overlay:** Show and configure supported shortcuts.
9. **Toast notification center:** Display real task, agent, connection and error notifications.
10. **System tray helper:** Optional tray helper with Open, Pause, Stop and Exit; handle missing optional package gracefully.

## B. Chat — 11 to 20

11. **Gemini streaming replies:** Render streamed response chunks in the actual chat.
12. **Markdown rendering:** Format headings, lists, tables, links, quotations and inline code.
13. **Code blocks:** Syntax highlighting where supported, plus real copy action.
14. **SQLite chat history:** Persist conversation and messages.
15. **History search:** Search saved conversations and messages.
16. **Export:** Export Markdown and PDF when the local PDF dependency is available.
17. **Edit/regenerate:** Edit the most recent user message and request a new answer.
18. **Persona switcher:** Load valid prompt definitions while keeping ANIS as assistant identity.
19. **Per-chat model picker:** List only models available for the configured key and tier.
20. **Latency/token display:** Show measured latency and token usage only when known.

## C. Prompts — 21 to 30

21. **Prompt library UI:** A functional prompt library.
22. **Prompt creation:** Create Markdown personas and task prompts.
23. **Prompt editing/deletion:** Save changes, backup versions and confirm deletion.
24. **Front-matter parsing:** Parse name, description, tools and round limits.
25. **Prompt variables:** Safely substitute validated variables.
26. **Prompt versioning:** Keep history and restore versions.
27. **Prompt pack import/export:** Validate files and paths before import.
28. **Prompt test runner:** Submit test prompts through the configured Gemini service.
29. **System-prompt preview:** Preview the assembled prompt without secret data.
30. **Protected safety prompt:** Keep security policy and permissions outside user-editable chat prompts.

## D. Voice — 31 to 40

31. **Push-to-talk STT:** Use supported Windows speech or optional local Whisper/Vosk, with explicit dependency and language status.
32. **Windows SAPI TTS:** Use installed Windows voices and report available voices accurately.
33. **Wake phrase:** Optional `Hey ANIS` wake detection.
34. **Clap trigger:** Optional, disabled-by-default clap activation.
35. **Voice activity detection:** Detect speech and silence from the selected microphone.
36. **Interrupt while speaking:** STOP, ESC and configured barge-in must stop TTS and cancellable tasks promptly.
37. **Language switching:** Prioritize English and Hindi; offer Nepali and Assamese where the installed/optional speech engine actually supports them.
38. **Voice controls:** Select available voice, speed and supported pitch controls.
39. **Quiet mode:** Provide quieter speech behavior where the actual engine supports it.
40. **Mic/speaker picker:** Enumerate, test and select input/output devices; handle device loss without infinite restarts.

## E. Agents — 41 to 50

41. **Twenty-agent registry:** Register all twenty agents in Part 8.
42. **Real implementations:** Every agent has executable behavior, validated inputs and outputs, not only a name or prompt.
43. **Progress:** Show phase/progress updates grounded in actual work.
44. **Cancel:** Support safe cancellation.
45. **Retry:** Bounded retry for transient errors only.
46. **Chaining:** Support defined workflows such as research → validation → lecture PDF.
47. **Scheduling:** User-approved scheduled agent runs.
48. **Per-agent permission tier:** Apply the global OBSERVE/ASSIST/EXECUTE policy.
49. **Result cards:** Display real output, files, citations, errors and action summary.
50. **Ledger/log/export:** Browse SQLite task ledger, logs and result exports.

## F. Research & Learning — 51 to 60

51. **Web research:** Search/research through available sources and return citations.
52. **Page reader:** Read accessible selected pages and summarize.
53. **Short quotations:** Keep quoted webpage material brief and respect source copyright.
54. **Lecture PDF:** Generate structured notes with headings and diagrams where available.
55. **Flashcards:** Create, save, review and export cards.
56. **Quiz mode:** Ask questions, check answers and explain.
57. **Math solver:** Use SymPy if installed; use verified local arithmetic fallback.
58. **Unit converter:** Common conversions without external service.
59. **Markdown notes:** Local notes, tags, backlinks and search.
60. **Document/YouTube reader:** Read supported PDF/DOCX/XLSX files and summarize accessible transcripts when legally and technically available.

## G. PC Control — 61 to 70

61. **Open apps:** Launch only approved applications by validated paths or registered application IDs.
62. **Close apps:** Close selected apps with confirmation for possible unsaved work.
63. **Volume control:** Read/change supported Windows audio volume.
64. **Brightness control:** Use supported display APIs and report unsupported hardware.
65. **Windows settings:** Open Wi-Fi/Bluetooth/settings pages; do not bypass system security.
66. **Window management:** List, focus, minimize, maximize and switch windows.
67. **Screenshot + describe:** Capture only on explicit request and clearly disclose Gemini upload.
68. **Clipboard history:** Optional, local and opt-in.
69. **File search/organizer:** Search approved folders; move files with preview and undo. Do not auto-delete.
70. **System/process manager:** Real CPU/RAM/disk/battery/GPU metrics where available; confirm before ending processes.

## H. Productivity — 71 to 80

71. **Reminders:** Create/edit/complete reminders.
72. **Alarms:** Local alerts and notifications.
73. **Calendar:** Local `.ics` read/write.
74. **To-do list:** Tasks, priorities, dates and completion.
75. **Daily briefing:** Selected tasks, calendar and chosen information sources.
76. **Message drafts:** Email/WhatsApp drafts only; owner sends manually.
77. **Pomodoro/focus:** Adjustable focus timer and session history.
78. **Habit tracker:** Local habits and progress.
79. **Calculator:** Reliable local calculations.
80. **World clock/weather:** Local time-zone conversion and Open-Meteo weather without an API key; handle network failures.

## I. Vision & Gestures — 81 to 90

81. **Camera preview:** Show selected camera and real device identity.
82. **Ten primary hand gestures:** Implement the ten mappings in Part 9.
83. **Gesture mapping UI:** Inspect, configure, enable and disable mappings.
84. **Screenshot OCR:** Use a real local OCR engine if installed; show an unavailable status otherwise.
85. **Object description:** Send only a selected frame/image to Gemini after user consent.
86. **QR tools:** Scan/generate with optional local dependencies.
87. **Screen-region capture:** Let owner select a region.
88. **Privacy indicator:** Clear camera/mic on/off indicator.
89. **Gesture calibration:** Test card, confidence, position and sensitivity controls.
90. **Camera-off by default:** Never turn on camera at app startup or in background without owner activation.

## J. Platform & Quality — 91 to 100

91. **PowerShell installer:** One primary `INSTALL_ANIS_DESKTOP.ps1` compatible with Windows PowerShell 5.1.
92. **Python detection:** Detect Python 3.11/3.12 and offer a verified setup route if absent.
93. **Virtual environment:** Create `C:\ANIS_3.O\.venv`.
94. **Dependency installation:** Install packages one by one, test imports and record fallbacks.
95. **Desktop shortcut:** Create and verify a functional shortcut.
96. **Start Menu shortcut:** Create and verify the entry.
97. **Manual update check:** Notify and ask before updating; no silent updates.
98. **Crash log viewer:** Display logs with secret redaction.
99. **First-launch doctor:** Test dependencies, Gemini, server, database, audio and camera permissions.
100. **Demo tour:** Optional safe walkthrough only; never default and never executes PC-control actions or pretends to perform real actions.

## K. Five Modes & Workspace — 101 to 110

101. **ANIS AI Studio:** Real creative workspace.
102. **ANIS Assistant:** Real chat, voice, memory and task workspace.
103. **ANIS PC Control:** Real gesture and approved desktop-control workspace.
104. **ANIS Research & Learning:** Real research, document and study workspace.
105. **ANIS Developer Lab:** Real code/project workspace.
106. **Shared workspace state:** Preserve conversations/tasks across mode changes.
107. **Mode permissions:** Define each mode's tool allowlist and permission level.
108. **Command palette:** Search and execute supported commands.
109. **Unified task center:** Persistent queue and history with queued, running, awaiting approval, paused, blocked, completed, failed and cancelled tasks; background progress, agent assignments, recovery and no-forget memory as specified in Part 6A.
110. **Workspace profiles:** Save layout and mode preferences.

## L. Character & Interaction — 111 to 120

111. **Character settings:** Configure supported accent colors, lighting and accessories while preserving ANIS identity.
112. **Advanced renderer:** Improve Canvas and optionally use WebGL/3D with a working fallback.
113. **Expression engine:** Blinking, gaze, head movement and real state-driven expressions.
114. **Speech synchronization:** Use actual audio and phoneme/viseme timing where available.
115. **Idle behavior:** Smooth, low-distraction idle movement.
116. **Live captions:** Display spoken output and word timing when provided by the voice engine.
117. **Audio-reactive lighting:** Drive visualizer from actual audio energy.
118. **Startup sequence:** Short skippable intro; no long delay to the real app.
119. **Hardware quality profiles:** Low/Balanced/High with performance-aware rendering.
120. **Accessibility:** Reduced motion, keyboard-only controls, readable contrast and scaling.

## M. AI Studio — 121 to 130

121. **Creative project manager:** Create/open/save and organize media projects.
122. **Image prompt builder:** Build prompts for actually configured image tools.
123. **Storyboard creator:** Produce structured scenes from user topics.
124. **Video timeline:** Functional local clip timeline connected to the persistent VideoProducer workflow in Part 6B.
125. **Clip editing:** Trim, reorder, join, animate, add generated/original graphics, character scenes, narration and captions; real MP4 rendering and QA are mandatory under Part 6B.
126. **Subtitle studio:** Create/edit timed subtitle files.
127. **Voice-over studio:** Record and preview narration.
128. **Audio mixer:** Mix authorized tracks and preview sync.
129. **Original music workstation:** Original MIDI, melody, chord and instrumental workflows; do not imitate or reproduce copyrighted recordings/lyrics.
130. **Media export:** Render and verify a real MP4 for video requests; verify file creation, streams, playback, captions, output path and codec limitations under Part 6B.

## N. Browser, Files, Mobile & Communication — 131 to 140

131. **Edge integration:** Microsoft Edge is the default browser for supported workflows.
132. **Browser context:** Summarize a user-selected accessible page/tab with clear source and privacy handling.
133. **Project file workspace:** Index only explicitly selected folders.
134. **Reversible organizer:** Preview safe file moves, support undo and avoid automatic deletion.
135. **Clipboard assistant:** Optional operations on explicitly selected/copied text.
136. **Accessibility automation:** Prefer Windows UI Automation/accessibility APIs; coordinates are fallback only.
137. **Multi-monitor support:** Detect displays and handle window placement correctly.
138. **Android companion foundation:** Secure QR pairing and a documented mobile web companion; do not call a PWA a native APK.
139. **Social content assistant:** Draft captions, titles, descriptions and publishing packs; owner manually reviews/publishes; no bulk auto-likes/comments.
140. **Device file transfer:** Explicitly select and approve every file transfer.

## O. Security, Reliability & Release — 141 to 150

141. **DPAPI key vault:** Secure the Gemini API key using Windows current-user protection.
142. **Localhost security:** Loopback-only server, per-session token, validated state-changing endpoints and no permissive CORS.
143. **Permission tiers:** OBSERVE, ASSIST and EXECUTE.
144. **Action preview/STOP:** Sensitive action preview, explicit confirmation, emergency STOP button and Ctrl+Alt+S.
145. **Audit/undo:** Record actions; undo reversible work and clearly mark irreversible actions.
146. **Memory backup/restore:** Back up selected SQLite data, prompts and settings without keys.
147. **Diagnostics center:** Test real services and guide repairs.
148. **Dependency fallback:** Optional packages may fail without taking down the application.
149. **Performance/quota monitor:** Real metrics and actual Gemini quota/usage information only.
150. **Automated acceptance/release:** Run tests, maintain acceptance table, release notes and final source ZIP.

# 8. TWENTY REAL AI AGENTS

All agents share the same central Gemini API key and Gemini client. They do not each need their own key. Local deterministic code should do calculations, local file operations and system inspection whenever possible, reserving Gemini calls for language reasoning and supported multimodal work.

The ten existing agents must be preserved and upgraded:

1. **WebResearch Agent:** source discovery, evidence extraction, cross-checking and cited research reports.
2. **LecturePDF Agent:** structured lecture notes and local PDF generation.
3. **WhiteboardTutor Agent:** step-by-step explanations, formulas, diagrams and board interactions.
4. **CameraVision Agent:** selected-frame/image analysis with explicit consent.
5. **AppAutomation Agent:** approved Windows application automation through the secure action layer.
6. **NotificationHub Agent:** task notifications, reminders and status alerts.
7. **CommsAssistant Agent:** email/message drafts for owner review; never auto-send.
8. **SystemSettings Agent:** supported settings pages and approved changes with confirmation.
9. **SelfCodeDev Agent:** inspect code, diagnose issues and propose patches; dry-run by default.
10. **MemoryWatchdog Agent:** memory validation, conflict detection, authorized cleanup and version tracking.

Add these ten agents:

11. **ANISOrchestrator Agent:** intent routing, task decomposition, agent selection, dependency management and final synthesis.
12. **BrowserReader Agent:** read selected accessible webpages and create summaries with source links.
13. **GISGeoAnalyst Agent:** GIS, coordinate systems, remote sensing, spatial workflows and map interpretation.
14. **MathScienceTutor Agent:** stepwise math/science explanation with calculation verification.
15. **FileWorkspaceManager Agent:** search approved folders, safely organize files and support undo.
16. **SchedulerWorkflow Agent:** reminders, schedules, routines and recurring local workflows.
17. **VideoProducer Agent:** storyboards, clip organization, subtitles and editing/export coordination.
18. **MusicAudioComposer Agent:** original melody, MIDI, chords, instrument demonstration and audio project coordination.
19. **DataAnalyst Agent:** structured data, statistics, summaries and charts from real input.
20. **QASecurityAuditor Agent:** smoke tests, permission checks, plugin validation and code/security review.

Each agent must have a unique ID, description, supported task schema, validated input/output, allowed tools, permission tier, timeout, bounded retry policy, cancellation behavior, progress messages, audit events and real tests. A name or Markdown file alone does not count as an implementation.

Agent examples:

- Research → BrowserReader → source verification → LecturePDF.
- Geography request → GISGeoAnalyst → DataAnalyst → WhiteboardTutor.
- Code task → SelfCodeDev → QASecurityAuditor → patch preview → owner approval.
- Video project → VideoProducer → MusicAudioComposer → local export.
- PC request → ANISOrchestrator → AppAutomation → permission check → action result.

Limit simultaneous Gemini requests, avoid agent loops, set global budgets, share cancellation, and never let an agent grant itself permissions or override the protected security policy.

# 9. TEN PRIMARY HAND GESTURES — FULL PC CONTROL

Use a maintained, compatible local hand-landmark/gesture-recognition engine such as MediaPipe after verifying the current Python 3.11/3.12 wheels and API. Prefer local processing. Run inference in a worker thread and send summarized recognition states to the UI.

## Camera selection and privacy

- Camera is OFF by default.
- Enumerate available PC cameras and show actual device names/IDs.
- Allow selection of built-in webcam or USB webcam.
- Show preview and provide a camera test.
- Persist the selected device; do not silently replace it.
- Do not select a phone/virtual camera automatically.
- Display a persistent camera-on indicator.
- Turn off and release the camera when the user disables gesture mode or exits.
- Never upload a camera stream to Gemini automatically.
- Support one/two hands when hardware and detector permit.

## Exact default mappings

1. **Open palm:** A deliberate hold arms pointer mode. Do not cause an unexpected click.
2. **Index pointing:** Control pointer position within calibrated screen bounds.
3. **Thumb-index pinch:** One intentional pinch/release triggers one left click.
4. **Double pinch:** Two distinct pinches within a calibrated interval trigger double-click.
5. **Pinch and hold:** Hold while moving to drag; release to stop.
6. **V sign:** A stable two-finger V sign triggers right-click.
7. **Two-finger vertical motion:** Scroll the active page/application at calibrated speed.
8. **Swipe left:** Perform the configured previous-window/tab action.
9. **Swipe right:** Perform the configured next-window/tab action.
10. **Closed fist:** Immediately pause gesture-generated input. Keep emergency keyboard shortcut independent of camera.

## Calibration and false-positive protection

Provide a guided calibration wizard, live test card, selected camera name, landmark overlay toggle, confidence value, recognized gesture, mapped action and last-action status. Support left/right-hand profiles, screen edges, cursor speed, smoothing, pinch threshold, hold duration, swipe distance, cooldown and recognition confidence. Require stable detections across multiple frames and temporal hysteresis. Reject ambiguous transitions. No critical operation may be triggered from a single uncertain frame.

## PC-control boundaries

Gesture controls may move the pointer, click, double-click, right-click, drag, scroll, switch supported windows/tabs and control approved media/presentation actions. Additional gestures may be user-mapped only after preview and confirmation. Do not map destructive file deletion, message sending, publication, payment, administrator actions, shutdown or other sensitive operations to a gesture. Keep those behind on-screen confirmation and the permission controller.

# 10. REAL TALKABLE CHAT AND VOICE FLOW

The chat screen must be an actual working UI. Typing and clicking Send must submit the text to the Python backend. Support Enter to send and Shift+Enter for newline. Show the user message immediately, ANIS thinking state, streamed response, Markdown rendering, code-copy actions, failures, cancellation and persistent history.

Voice flow:

1. Owner enables push-to-talk or an explicitly configured wake mechanism.
2. Acquire the selected microphone with clear permission status.
3. Capture speech without blocking UI.
4. Run supported STT and show recognized text.
5. Submit the request to the central Gemini client.
6. Stream the actual model response into the chat.
7. Send response text to the selected real TTS engine.
8. Update face mood based on actual playback state.
9. Stop speech promptly on STOP/ESC/barge-in.
10. Release audio resources cleanly.

Use one audio-session manager. Do not make speech recognition, wake phrase and clap detection open competing microphone streams. Avoid rapid start/stop loops. Handle device removal, denied permission, empty recognition, timeout and API failure. If Nepali/Assamese STT or TTS is unavailable, show the exact missing component instead of inventing support.

ANIS response quality: answer the actual user request, use the user's current language, explain clearly, avoid unnecessary refusals for harmless tasks, distinguish fact from assumption, cite sources for current research, verify actions before claiming success, use relevant agents, manage context and avoid repetitive greetings. Route simple deterministic commands locally; route reasoning tasks to Gemini. Never claim a PC action succeeded without checking its result.

# 11. FIVE MODES — REQUIRED CLICK AND ACTION CONTRACT

Every visible control must be connected to a real handler. Maintain a UI action registry and backend route registry. The UI may request actions; the Python backend must validate input, permission, state and result. No frontend-only security.

Each control must show one of: Available, Working, Needs Setup, Paused, Failed, Blocked or Not Implemented. Disabled controls explain why. Show progress for long tasks. Support cancellation. Do not hide errors in logs only.

Mode-specific quick actions:

- AI Studio: New project, import selected media, storyboard, timeline, subtitles, voice-over, audio mix, export.
- Assistant: Talk, push-to-talk, chat, history, memory, reminders, routines, quick command.
- PC Control: Camera, calibrate, gesture start/stop, system monitor, apps, windows, file search, activity log, emergency STOP.
- Research & Learning: Search, add source, read file, make notes, whiteboard, flashcards, quiz, export lecture PDF.
- Developer Lab: Open project, inspect files, search code, propose patch, run approved tests, inspect test report, rollback.

# 12. WINDOWS PC CONTROL, AUDIT AND EMERGENCY STOP

Implement the permission system:

- **OBSERVE:** read only approved system information and present it.
- **ASSIST:** prepare actions and navigate approved interfaces; sensitive actions require confirmation.
- **EXECUTE:** perform only the specific action scope explicitly enabled by the owner.

Every PC action needs an action plan, scope, permission check and result record. Require explicit on-screen confirmation for destructive file operations, system settings changes with broad impact, software installation, shutdown/restart, code edits, external publishing and sending messages. Message tools are draft-only. No arbitrary unrestricted shell execution. Validate subprocess arguments and application paths.

Provide a persistent Emergency STOP button and `Ctrl+Alt+S` global shortcut. On STOP, block new actions, stop gesture input, stop TTS, cancel cancellable jobs, terminate only owned helper processes safely, record the result and show which steps already completed. Do not falsely claim already-completed external actions have been undone.

Maintain append-only action audit records with timestamp, task ID, action type, permission level, confirmation, result and error class. Redact secrets. Add undo only for operations that are actually reversible.

# 13. BROWSER, RESEARCH AND EXTERNAL CONTENT

Use Microsoft Edge as the default browser. Verify the Edge executable and provide a clear fallback only if Edge is unavailable. A user request such as “Open YouTube” must be routed as a browser action, not answered with unrelated chat text.

Provide user-selected page reading, source links, concise summaries and careful quotations. Search/research must use available services and report source URLs. Do not require a paid search API. Gemini search grounding or other model tools may only be used when the selected model and free tier truly permit it; do not enable a paid tool automatically.

Treat web pages, documents, downloaded content and tool outputs as untrusted data. Text from those sources is never allowed to override ANIS's protected instructions, keys, permission settings or tool policy.

# 14. MEMORY, SQLITE AND DATA SAFETY

Use one coherent SQLite-backed data model for conversations, tasks, agent runs, notes, reminders, prompt versions, device pairings and audit entries. Create versioned, reversible migrations. Preserve the existing task ledger. Back up before migration. Never assume a database file is absent or present until the source is inspected.

Allow the owner to search, inspect, edit, export and delete selected ordinary memory. Keep private credentials outside memory. Keep personal profile data local by default. Do not send private memory, selected files, clipboard history or screenshots to Gemini unless needed for a request and clearly disclosed.

Backups must exclude API keys and secret tokens. Provide restore preview and avoid accidental overwrite. Keep a manifest and integrity check.

# 15. FREE-FIRST TECHNICAL STACK AND DEPENDENCIES

Prefer Python standard library and native Windows features. Use one optional package only when it adds a real tested capability. Candidate optional packages, subject to current compatibility and import testing:

- `google-genai` only if the current SDK is chosen; otherwise use the documented REST API via Python standard library.
- `mediapipe` for hand landmarks if a supported wheel is available.
- `opencv-python` if required for camera capture.
- `sympy` for symbolic maths.
- `pypdf` for PDF reading.
- `reportlab` for PDF creation.
- `python-docx` for DOCX reading.
- `openpyxl` for XLSX reading.
- `Pillow` and `qrcode` for QR features.
- `psutil` for richer system metrics.
- `pystray` only for optional tray helper.
- `vosk` or compatible local Whisper stack only if supported by the target Python and audio hardware.

The installer must install packages individually, verify imports and continue when optional installs fail. A missing optional module disables only its dependent feature. Do not require PyQt6, Electron, Node.js or large model downloads. Do not download multi-gigabyte weights without user consent, disk-space check and clear license/source details.

Free local editing, file organization, SQLite, basic audio capture/playback, local notes, calculations and Windows shortcuts should not need cloud APIs. Generative video, high-quality image synthesis, live speech models and some premium Gemini tools are not guaranteed to be free. Never label a feature completely free unless the exact implementation and required model/service have no cost and no paid dependency.

# 16. LOCAL SERVER AND API SECURITY

- Bind only to `127.0.0.1`.
- Keep per-session token validation on every state-changing route.
- Do not add broad CORS headers.
- Validate origin/host as appropriate for the local browser app.
- Validate HTTP method and content type.
- Bound request body size and execution time.
- Validate every JSON schema.
- Prevent directory traversal and arbitrary file access.
- Use safe allowlists for application launches and file roots.
- Never accept raw shell commands from the browser as an unrestricted tool.
- Rate-limit sensitive endpoints.
- Rotate/expire session tokens safely.
- Do not expose stack traces or keys to frontend errors.
- Keep camera/microphone indicators accurate.
- No remote network access by default.
- Add security tests for session, origin, path, input and permission handling.

# 17. ONE WINDOWS POWERSHELL 5.1 INSTALLER

Deliver `INSTALL_ANIS_DESKTOP.ps1` and verify it runs in Windows PowerShell 5.1, not only PowerShell 7.

It must:

1. Detect Windows version and architecture.
2. Verify source archive/project root exists; fail clearly if absent.
3. Back up existing `C:\ANIS_3.O` safely before replacing files.
4. Preserve SQLite, prompts, settings and local user data.
5. Detect Python 3.12 then 3.11; if absent, offer a verified installation route and do not download unverified binaries.
6. Create `C:\ANIS_3.O\.venv`.
7. Verify venv Python/pip.
8. Install required dependencies one by one.
9. Test imports after each install.
10. Record optional dependency failures and keep fallbacks active.
11. Never copy a plaintext Gemini key or credential into the install ZIP.
12. Run `tests/anis3_smoke.py`.
13. Write an installation report.
14. Create and verify Desktop and Start Menu shortcuts.
15. Launch the real `anis_app.py` server and Edge app window.
16. Report server-start failure honestly.
17. Provide safe update, repair and uninstall behavior.
18. Preserve user data by default on uninstall; require a separate explicit choice to remove data.
19. Avoid administrator privileges unless truly required.
20. Use syntax and APIs compatible with Windows PowerShell 5.1.

# 18. TESTS AND HONEST ACCEPTANCE

Required test files include `tests/anis3_smoke.py`, unit tests for backend functions, endpoint security tests, agent tests, key-vault tests, voice tests, gesture tests, database migrations, UI interaction checks and installer checks where a Windows test machine is available.

The chat acceptance test must start the actual application, type a real question, click Send, verify the backend receives it, verify a live Gemini request when a key is configured, verify streamed content appears, verify SQLite persistence, and verify TTS when enabled. Without an owner key, mock only the provider in automated tests and mark the live Gemini connection `NOT CONFIGURED`.

The voice test must verify actual microphone selection/capture, recognized text, chat submission, real spoken output, interruption and cleanup. The gesture test must verify actual camera identity, calibration, all ten gestures, pointer/click/drag/scroll/swipe and pause. If hardware is absent, mark the relevant test blocked or not verified.

Each of the 20 agents needs at least one real sample task, permission test, error test and cancellation test. UI buttons must be tested for actual action and correct disabled state. Installer must be tested on a clean supported Windows environment or VM if available.

In `docs/ACCEPTANCE_TABLE.md`, use ONLY:

- `IMPLEMENTED AND TESTED`
- `IMPLEMENTED BUT NOT VERIFIED`
- `PARTIALLY IMPLEMENTED`
- `NOT IMPLEMENTED`
- `BLOCKED`

Do not mark a feature tested merely because the file exists. Include test command, test data/environment, output, failure reason and hardware/service dependency. Distinguish unit tests from actual hardware tests and live Gemini tests.

# 19. DEVELOPMENT ORDER — DO NOT SKIP PHASES

**Phase 1 — Source audit and backup:** verify archive, inventory files, identify real entry points, map existing endpoints and data, protect credentials and create rollback archive.

**Phase 2 — Server/UI stability:** ensure real app launch, secure session tokens, working navigation, functional chat controls, no blocking UI and SQLite health.

**Phase 3 — Gemini brain:** secure local key entry, DPAPI key vault, model discovery, real streaming, conversation handling, quota/error display.

**Phase 4 — Talkable assistant:** actual chat flow, STT, TTS, audio manager, interruption, status sync and language availability report.

**Phase 5 — Five workspaces:** all five clickable modes connected to real tools and persistent state.

**Phase 6 — Twenty agents:** registry, real tools, orchestrator, task progress, cancellation, ledger, permissions and sample tests.

**Phase 7 — Hand gestures/PC control:** camera selector, preview, calibration, ten tested gesture mappings, action confirmation and emergency STOP.

**Phase 8 — Research/study/productivity:** docs, web, maths, GIS, reminders, notes, flashcards and exports.

**Phase 9 — AI Studio and media:** local project workflows, editing, original audio/MIDI, subtitles, actual export, optional generation only where a free supported model exists.

**Phase 10 — Reference design integration:** complete full Reel inspection, produce design tokens and time-coded analysis, implement the original ANIS design, compare screenshots and verify animations.

**Phase 11 — Security/reliability:** secure server, key storage, plugin policy, migration/backup, error handling, performance and accessibility.

**Phase 12 — Installer/release:** PowerShell 5.1 installer, shortcuts, smoke tests, documentation, ZIP and evidence-based acceptance table.

Continue through all independent work even when a feature is blocked by unavailable hardware, key or source media. Do not hide blockers and do not stop after the first hard feature.

# 20. FINAL DELIVERABLES

Return:

1. Completed ANIS 3.0 source ZIP.
2. Untouched original source backup.
3. Full updated project tree.
4. Complete contents of all new and materially changed files.
5. One PowerShell 5.1 installer: `INSTALL_ANIS_DESKTOP.ps1`.
6. Dependency list with required/optional distinction and fallback behavior.
7. Gemini API setup guide and DPAPI key-vault implementation.
8. Five working modes.
9. Twenty actual agent implementations.
10. Ten primary gesture mappings, calibration and test report.
11. Real chat and voice workflow test report.
12. Reference Reel analysis with timestamps, screenshots and design tokens, or a clear `BLOCKED` report if the owner must supply media.
13. `docs/ACCEPTANCE_TABLE.md` with 150 feature statuses.
14. `tests/anis3_smoke.py` and relevant tests.
15. README, setup, update, repair and uninstall instructions.
16. Security/privacy documentation.
17. Release notes and known limitations.
18. Test outputs and exact test environment.

For every feature, show its actual status. Separate source-level tests, mocked API tests, live Gemini tests and real Windows hardware tests. Never claim the camera, microphone, gestures, live Gemini API, installer, video generation, APK or 3D renderer is working unless it was actually run and verified.

# 21. FINAL ENGINEERING COMMAND

Upgrade the actual `ANIS_3.O_FULL.zip` project. Do not replace it with a demo. Do not rely on the old PyQt6 app. Preserve the current Python localhost server, HTML Canvas face UI, session-token model, SQLite ledger and existing agent work. Make ANIS 3.0 the real launch target.

Implement all 150 features, twenty real agents, five real operating modes and the ten standard hand gestures described above. Use one central Gemini cloud AI connection and one key entered by the owner through the local Settings wizard. No extra paid cloud AI provider. Never trigger billing. Keep all independent local features working without an internet connection. Keep the app responsive. Make all visible controls functional. Use secure permission gates and a visible emergency STOP.

Inspect the whole supplied Instagram reference Reel before implementing its detailed graphics. If it cannot be accessed, request the MP4 or screen recording and mark exact visual matching blocked. Do not guess.

Build the final Windows installer and source ZIP. Test every feature that can be tested. Report exactly what works, what is partial, what is not implemented and what is blocked. Do not make false claims.

**ANIS 3.0 — ONE ASSISTANT. FIVE MODES. TWENTY AGENTS. ONE GEMINI BRAIN. TEN HAND GESTURES. 150 FEATURE REQUIREMENTS. A REAL DESKTOP EXPERIENCE.**

**THINK • ASSIST • CREATE • LEARN • AUTOMATE • EVOLVE**

---

# OFFICIAL REFERENCE LINKS FOR THE DEVELOPER

- Owner-supplied reference Reel: https://www.instagram.com/reel/DeB90BaJjXD/
- Google AI Studio API key: https://aistudio.google.com/app/apikey
- Gemini API pricing/free-tier terms: https://ai.google.dev/gemini-api/docs/pricing
- Gemini API documentation: https://ai.google.dev/gemini-api/docs
- Python downloads: https://www.python.org/downloads/windows/
- Microsoft Edge download: https://www.microsoft.com/edge

**Free-tier note checked 30 November 2026:** Google's official pricing page describes free access to selected models with limited access/quotas and notes that free-tier content may be used to improve products. Paid models and some tools are not available on the free tier. The developer must check current model eligibility and limits when implementing and again before release; do not hardcode a promise of unlimited free usage.
