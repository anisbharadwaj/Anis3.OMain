# ANIS 3.0 — Permissions & Privacy

One permission system covers desktop, browser, social, travel and mobile
operations. ANIS is the executive coordinator; department leaders can delegate
work but cannot grant permissions to themselves or their workers.

## The per-action approval rule

Before every state-changing action ANIS shows:

1. What it wants to do.
2. Which device, account or file is affected.
3. Which information is involved and whether data leaves the device.
4. The expected result and any risk/irreversible effect.

Then it waits. Approval is specific to the displayed action — approving one
step never approves the next. High-impact actions require fresh confirmation.

Read-only diagnostics may run automatically only where the owner enabled that
category.

## What ANIS never does

- Never asks for a social-media, Google, or Windows password.
- Never bypasses CAPTCHA, OTP, MFA, biometrics, UAC, SmartScreen or payment confirmation.
- Never sends a message, comment, post or upload without showing the exact content and receiving per-destination approval.
- Never reads sign-in, banking, payment or identity pages in Edge (`isSensitiveUrl` guard in `browser-edge.ts`).
- Never continuously tracks location; location is used only with permission during an active planning/navigation session and is not stored as history.
- Never invents fares, schedules, seat counts, distances, news or system information — every number comes from a provider response or is marked as an estimate.
- Never marks a task complete without verified output, or a post published without platform confirmation.
- Never places a reusable password or API key in a pairing code or QR payload.

## Where data lives

| Data | Location | Never in |
|---|---|---|
| Cloud provider API keys | Server-side Edge Function secrets | Browser storage, URLs, logs, repo |
| Social OAuth tokens | Server-side encrypted credential store (after official OAuth) | Chat history, localStorage |
| Local desktop credentials | Windows DPAPI / Credential Manager (planned in bridge) | Repo, logs |
| Task memory | Task ledger (localStorage + Supabase) + bridge SQLite checkpoints | — |
| Travel memory | Session trip memory; itinerary saved only on owner action | Hidden trackers |
| Bridge sessions | In-memory expiring tokens; pairing code is single-use, 5-minute TTL | Persistent files |

## Channel switchboard

`extras.ts` privacy channels — camera, microphone, location, browser access,
mobile pairing, notifications — each pause individually. Quiet hours suppress
non-urgent alerts. Notification categories are owner-filtered.

## Local bridge network posture

- Binds to `127.0.0.1` only; never exposed to the network or tunnelled.
- Rejects unknown `Origin` values; no wildcard CORS.
- Fixed action allowlist; unknown actions fail closed.
- Mutating actions require `approved: true` carrying the owner's individual approval.
- Remote phone access works only over the owner's LAN with paired, expiring device sessions; no open ports to the internet.

## Sensitive integrations

- **IRCTC / redBus:** ANIS opens the official site; you authenticate, choose, and pay. It does not scrape restricted endpoints.
- **Windows repair:** ANIS proposes commands with current value, proposed change, effect, and rollback; it executes only the approved step and verifies the outcome.
- **Android:** the companion uses documented, user-visible capabilities and Settings shortcuts only. It never bypasses the app sandbox, permission dialogs, or screen lock.
