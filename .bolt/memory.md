# Project memory

## Product intent & audience

- ANIS 3.0: a personal AI assistant app built for owner **Anis Bharadwaj**, addressed as "Sir [Anis]".
- Voice-driven, multilingual, cross-device; works offline with optional guarded cloud sync.
- PWA installable to desktop as a standalone window.

## Brand personality & voice

- Time-aware greeting: "Good morning/afternoon/evening, Sir [Anis]! How may I help you today? What's your plan for today?"
- Voice profiles: cute, energetic, warm, calm — with rate/pitch sliders and system voice picker.
- 16 languages with native scripts (incl. English, Hindi, Assamese, Nepali).

## Visual design & UX direction

- Cinematic 5s intro: animated orb, starfield, swelling background music, spoken greeting; click anywhere to skip.
- Layout: fixed header, mode rail, collapsible chat panel, status bar with layout diagnostics; **no page scrolling at any size**; laptop-fit.
- Security UX: eye-lock camera scan to open Settings (optional), private recovery PIN fallback; no camera images stored.
- Icons: lucide-react; PWA icons at 192px and 512px with upgraded manifest for real browser install prompt.
- Import via `@/` path alias (maps to `src/`); Tailwind CSS classes; React hooks.

## Decisions, constraints & rationale

- Framework: Vite + React (JSX). No extra UI theme/icon packages beyond lucide-react.
- Command hierarchy: Owner (Anis Bharadwaj) → ANIS Core (Leader, controls all agents/modes) → Workflow Manager (tracks completion) + QA Inspector (audits, reports to Leader) → 20 agents under ranks.
- Cloud sync is gated on platform keys presence; offline remains fully functional.
- 141 source files; build, type checks, and 7 tests all pass.
- Final deliverable packaged as `ANIS_3.0_COMPLETE.zip` (excludes build artifacts and lockfile caches).

## Open questions & assumptions

- Platform keys for cloud sync: source/env wiring not yet detailed.
- Intro music asset: assumed present or placeholder; provenance unconfirmed.
- Backend/database specifics for cloud memory not specified.