import type { AnisMode, PermissionTier } from "./anis-store";

export interface AnisAgentSpec {
  id: string;
  name: string;
  role: string;
  mode: AnisMode;
  tier: PermissionTier;
  quickPrompt: string;
}

export const ANIS_AGENTS: AnisAgentSpec[] = [
  { id: "orchestrator", name: "ANISOrchestrator", role: "Intent routing, task decomposition & synthesis", mode: "productivity", tier: "ASSIST", quickPrompt: "Break down my current project goal into 4 clear steps with assigned ANIS agents." },
  { id: "web-research", name: "WebResearch", role: "Source discovery, cross-checking & cited reports", mode: "research", tier: "OBSERVE", quickPrompt: "Create a structured research brief with key questions and verification steps on AI desktop agents." },
  { id: "lecture-pdf", name: "LecturePDF", role: "Structured lecture notes & study outlines", mode: "research", tier: "ASSIST", quickPrompt: "Draft structured lecture notes with headings, summary, and review questions on Neural Networks." },
  { id: "whiteboard-tutor", name: "WhiteboardTutor", role: "Step-by-step teaching, formulas & diagrams", mode: "research", tier: "OBSERVE", quickPrompt: "Teach me Bayes' Theorem step by step like a professor using a simple analogy and worked example." },
  { id: "camera-vision", name: "CameraVision", role: "Consent-gated frame & gesture analysis", mode: "pc", tier: "OBSERVE", quickPrompt: "Summarize how ANIS 3.0 handles consent-gated camera vision and the 10 primary hand gestures." },
  { id: "app-automation", name: "AppAutomation", role: "Approved application workflows & safety previews", mode: "pc", tier: "EXECUTE", quickPrompt: "Draft a safe, owner-approved checklist for launching a daily focus workspace." },
  { id: "notification-hub", name: "NotificationHub", role: "Task reminders, alerts & priority digests", mode: "productivity", tier: "OBSERVE", quickPrompt: "Create a concise daily briefing template for tasks, deadlines, and priority alerts." },
  { id: "comms-assistant", name: "CommsAssistant", role: "Email & message drafts for manual owner send", mode: "social", tier: "ASSIST", quickPrompt: "Draft a polite, concise project update message ready for my review before sending." },
  { id: "system-settings", name: "SystemSettings", role: "ANIS settings, profiles & safe config previews", mode: "settings", tier: "EXECUTE", quickPrompt: "Recommend balanced ANIS 3.0 voice, face, and layout settings for a standard laptop." },
  { id: "self-code-dev", name: "SelfCodeDev", role: "Code inspection, diagnostics & dry-run patches", mode: "dev", tier: "ASSIST", quickPrompt: "Review common TypeScript strict-mode pitfalls and suggest a clean verification checklist." },
  { id: "memory-watchdog", name: "MemoryWatchdog", role: "Memory validation, cleanup & backup audits", mode: "settings", tier: "ASSIST", quickPrompt: "Audit my current ANIS workspace data hygiene and suggest a safe backup routine." },
  { id: "browser-reader", name: "BrowserReader", role: "Summarize selected pages with brief quotes", mode: "research", tier: "OBSERVE", quickPrompt: "Explain how to structure a crisp 5-bullet summary of a long technical article." },
  { id: "gis-geo", name: "GISGeoAnalyst", role: "GIS, coordinate systems & spatial analysis", mode: "research", tier: "OBSERVE", quickPrompt: "Explain WGS84 vs UTM coordinate projections and when to use each in GIS mapping." },
  { id: "math-science", name: "MathScienceTutor", role: "Stepwise math & science verification", mode: "research", tier: "OBSERVE", quickPrompt: "Walk through solving a quadratic equation using both factoring and the quadratic formula." },
  { id: "file-workspace", name: "FileWorkspaceManager", role: "Reversible folder organization & search plans", mode: "dev", tier: "EXECUTE", quickPrompt: "Propose a clean, reversible folder structure for video projects, scripts, and exports." },
  { id: "scheduler", name: "SchedulerWorkflow", role: "Routines, deadlines & recurring workflows", mode: "productivity", tier: "ASSIST", quickPrompt: "Design a realistic 3-block deep work routine with Pomodoro intervals and review checkpoints." },
  { id: "video-producer", name: "VideoProducer", role: "Storyboards, timelines, captions & QA", mode: "video", tier: "ASSIST", quickPrompt: "Create a 4-scene 45-second video storyboard with hook, narration lines, and visual cues." },
  { id: "music-composer", name: "MusicAudioComposer", role: "Original melodies, chord progressions & audio", mode: "studio", tier: "ASSIST", quickPrompt: "Compose an original 8-bar ambient synth chord progression and tempo guide for a tech intro." },
  { id: "data-analyst", name: "DataAnalyst", role: "Structured data summaries & metrics", mode: "dev", tier: "OBSERVE", quickPrompt: "Show how to summarize a CSV dataset with key descriptive statistics and anomaly checks." },
  { id: "qa-security", name: "QASecurityAuditor", role: "Smoke tests, permissions & security audits", mode: "settings", tier: "OBSERVE", quickPrompt: "Run a quick conceptual security checklist covering permission tiers, approvals, and API key hygiene." },
];