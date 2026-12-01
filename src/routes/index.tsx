import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { CircleDot, Command, Download, HelpCircle, OctagonX, Settings } from "lucide-react";
import { toast } from "sonner";
import {
  DEFAULT_SETTINGS,
  INITIAL_GREETING,
  STORAGE_KEYS,
  downloadJsonFile,
  extractTaskCommand,
  loadFromStorage,
  makeId,
  saveToStorage,
  type ActivityEntry,
  type AnisMode,
  type AnisMood,
  type AnisNote,
  type AnisSettings,
  type AnisTask,
  type ApprovalItem,
  type ChatMessage,
  type CoreStatus,
  type HabitItem,
  type SocialDraft,
  type VideoScene,
} from "@/lib/anis-store";
import { usePwaInstall, useSystemTelemetry } from "@/lib/anis-telemetry";
import { AnisCoreOrb } from "@/components/anis/AnisCoreOrb";
import { GlobalMonitorGlobe } from "@/components/anis/MiniHologramAndGlobe";
import { SystemSidebar } from "@/components/anis/SystemSidebar";
import { ConversationCore } from "@/components/anis/ConversationCore";
import { DeveloperLabPanel, NotebookPanel } from "@/components/anis/StudioAndResearchPanels";
import { GestureControlPanel } from "@/components/anis/GestureControlPanel";
import { TasksAndActivity } from "@/components/anis/TasksAndActivity";
import { HelpDialog, InstallDialog, SettingsDialog } from "@/components/anis/AnisDialogs";
import { VideoStudioPanel } from "@/components/anis/VideoStudioPanel";
import { ProductivityAgentsPanel } from "@/components/anis/ProductivityAgentsPanel";
import { SocialHubPanel } from "@/components/anis/SocialHubPanel";
import { SettingsSecurityPanel } from "@/components/anis/SettingsSecurityPanel";
import { CommandPaletteDialog } from "@/components/anis/CommandPaletteDialog";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ANIS 3.0 — Hologram Module · Gemini Brain" },
      {
        name: "description",
        content: "ANIS 3.0 AI command center with voice core, Gemini streaming chat, hand gestures, tasks, and hologram suit.",
      },
      { property: "og:title", content: "ANIS 3.0 — Hologram Module · Gemini Brain" },
      {
        property: "og:description",
        content: "ANIS 3.0 AI command center with voice core, Gemini streaming chat, hand gestures, tasks, and hologram suit.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AnisDashboard,
});

const MODE_ORDER: AnisMode[] = [
  "assistant",
  "studio",
  "video",
  "pc",
  "research",
  "dev",
  "productivity",
  "social",
  "settings",
];

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

function AnisDashboard() {
  const telemetry = useSystemTelemetry();
  const pwa = usePwaInstall();

  const [mode, setMode] = useState<AnisMode>("assistant");
  const [status, setStatus] = useState<CoreStatus>("ONLINE");
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_GREETING]);
  const [tasks, setTasks] = useState<AnisTask[]>([]);
  const [notes, setNotes] = useState<AnisNote[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [scenes, setScenes] = useState<VideoScene[]>([]);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [socialDrafts, setSocialDrafts] = useState<SocialDraft[]>([]);
  const [habits, setHabits] = useState<HabitItem[]>([]);
  const [settings, setSettings] = useState<AnisSettings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [activeAgent, setActiveAgent] = useState<string | null>(null);
  const [gesturesActive, setGesturesActive] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    setMessages(loadFromStorage<ChatMessage[]>(STORAGE_KEYS.messages, [INITIAL_GREETING]));
    setTasks(loadFromStorage<AnisTask[]>(STORAGE_KEYS.tasks, []));
    setNotes(loadFromStorage<AnisNote[]>(STORAGE_KEYS.notes, []));
    setActivity(loadFromStorage<ActivityEntry[]>(STORAGE_KEYS.activity, []));
    setScenes(loadFromStorage<VideoScene[]>(STORAGE_KEYS.scenes, []));
    setApprovals(loadFromStorage<ApprovalItem[]>(STORAGE_KEYS.approvals, []));
    setSocialDrafts(loadFromStorage<SocialDraft[]>(STORAGE_KEYS.social, []));
    setHabits(loadFromStorage<HabitItem[]>(STORAGE_KEYS.habits, []));
    setSettings(loadFromStorage<AnisSettings>(STORAGE_KEYS.settings, DEFAULT_SETTINGS));
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveToStorage(STORAGE_KEYS.messages, messages);
  }, [hydrated, messages]);

  useEffect(() => {
    if (!hydrated) return;
    saveToStorage(STORAGE_KEYS.tasks, tasks);
  }, [hydrated, tasks]);

  useEffect(() => {
    if (!hydrated) return;
    saveToStorage(STORAGE_KEYS.notes, notes);
  }, [hydrated, notes]);

  useEffect(() => {
    if (!hydrated) return;
    saveToStorage(STORAGE_KEYS.activity, activity);
  }, [hydrated, activity]);

  useEffect(() => {
    if (!hydrated) return;
    saveToStorage(STORAGE_KEYS.settings, settings);
  }, [hydrated, settings]);

  useEffect(() => {
    if (!hydrated) return;
    saveToStorage(STORAGE_KEYS.scenes, scenes);
  }, [hydrated, scenes]);

  useEffect(() => {
    if (!hydrated) return;
    saveToStorage(STORAGE_KEYS.approvals, approvals);
  }, [hydrated, approvals]);

  useEffect(() => {
    if (!hydrated) return;
    saveToStorage(STORAGE_KEYS.social, socialDrafts);
  }, [hydrated, socialDrafts]);

  useEffect(() => {
    if (!hydrated) return;
    saveToStorage(STORAGE_KEYS.habits, habits);
  }, [hydrated, habits]);

  const logAction = useCallback((text: string) => {
    const timestamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setActivity((prev) => [{ id: makeId("act"), text, timestamp }, ...prev].slice(0, 40));
  }, []);

  const speakText = useCallback(
    (text: string) => {
      if (!settings.speakReplies || typeof window === "undefined" || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const clean = text.replace(/[#*_`]/g, "").slice(0, 700);
      const utter = new SpeechSynthesisUtterance(clean);
      utter.rate = settings.speechRate;
      utter.pitch = settings.speechPitch;
      utter.lang = settings.language;
      if (settings.voiceName) {
        const found = window.speechSynthesis.getVoices().find((v) => v.name === settings.voiceName);
        if (found) utter.voice = found;
      }
      utter.onstart = () => setStatus("SPEAKING");
      utter.onend = () => setStatus("ONLINE");
      utter.onerror = () => setStatus("ONLINE");
      window.speechSynthesis.speak(utter);
    },
    [settings.language, settings.speakReplies, settings.speechPitch, settings.speechRate, settings.voiceName],
  );

  const handleAddTask = useCallback(
    (title: string) => {
      const newTask: AnisTask = {
        id: makeId("task"),
        title,
        completed: false,
        createdAt: new Date().toISOString(),
      };
      setTasks((prev) => [newTask, ...prev]);
      logAction(`Added task: ${title}`);
    },
    [logAction],
  );

  const handleSendMessage = useCallback(
    async (rawText: string, options?: { modeOverride?: AnisMode; agentName?: string }) => {
      const text = rawText.trim();
      if (!text) return;

      const extractedTask = extractTaskCommand(text);
      if (extractedTask) {
        handleAddTask(extractedTask);
        toast.success(`Task added: ${extractedTask}`);
      }

      const targetMode = options?.modeOverride ?? mode;
      const agentName = options?.agentName;
      setActiveAgent(agentName ?? null);

      const userMsg: ChatMessage = {
        id: makeId("msg"),
        role: "user",
        content: text,
        createdAt: new Date().toISOString(),
      };
      const assistantId = makeId("msg");
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        createdAt: new Date().toISOString(),
      };

      const historyPayload = [...messages, userMsg].slice(-20).map((m) => ({ role: m.role, content: m.content }));
      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setIsStreaming(true);
      setStatus("THINKING");
      logAction(agentName ? `${agentName}: ${text.slice(0, 30)}` : `Asked ANIS: ${text.slice(0, 36)}`);

      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: targetMode,
            ...(agentName ? { agentName } : {}),
            language: settings.language,
            messages: historyPayload,
          }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error || "Gemini Brain is temporarily unavailable.");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let fullReply = "";
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const payload = line.slice(6).trim();
            if (payload === "[DONE]") break;
            try {
              const parsed = JSON.parse(payload) as { delta?: string; error?: string };
              if (parsed.error) throw new Error(parsed.error);
              if (parsed.delta) {
                fullReply += parsed.delta;
                setMessages((prev) =>
                  prev.map((m) => (m.id === assistantId ? { ...m, content: fullReply } : m)),
                );
              }
            } catch (parseErr) {
              if (parseErr instanceof Error && parseErr.message !== "Unexpected end of JSON input") {
                throw parseErr;
              }
            }
          }
        }

        setIsStreaming(false);
        setStatus("ONLINE");
        setActiveAgent(null);
        if (fullReply) speakText(fullReply);
      } catch (err) {
        setIsStreaming(false);
        setActiveAgent(null);
        if (controller.signal.aborted) {
          setStatus("STOPPED");
          return;
        }
        const msg = err instanceof Error ? err.message : "Could not reach Gemini Brain.";
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: `Unable to reply: ${msg}` } : m)),
        );
        setStatus("ONLINE");
        toast.error(msg);
      }
    },
    [handleAddTask, logAction, messages, mode, settings.language, speakText],
  );

  const handleRunAgent = useCallback(
    (agentName: string, prompt: string, modeOverride?: AnisMode) => {
      if (modeOverride && modeOverride !== mode) setMode(modeOverride);
      void handleSendMessage(prompt, { modeOverride: modeOverride ?? mode, agentName });
    },
    [handleSendMessage, mode],
  );

  const handleRequestSocialApproval = useCallback(
    (draft: SocialDraft) => {
      const item: ApprovalItem = {
        id: makeId("appr"),
        title: `Approve ${draft.platform} post: ${draft.title}`,
        target: `social:${draft.id}`,
        action: "Publish-ready review",
        risk: "medium",
        reversible: true,
        status: "pending",
        createdAt: new Date().toISOString(),
      };
      setApprovals((prev) => [item, ...prev]);
      setSocialDrafts((prev) => prev.map((d) => (d.id === draft.id ? { ...d, status: "awaiting_approval" } : d)));
      logAction(`Queued approval for ${draft.platform} post`);
      toast.info("Sent to Central Approval Inbox (Mode 9).");
    },
    [logAction],
  );

  const handleResolveApproval = useCallback(
    (id: string, decision: "approved" | "rejected") => {
      const targetItem = approvals.find((a) => a.id === id);
      setApprovals((prev) => prev.map((a) => (a.id === id ? { ...a, status: decision } : a)));
      if (targetItem?.target.startsWith("social:")) {
        const draftId = targetItem.target.slice(7);
        setSocialDrafts((prev) =>
          prev.map((d) => (d.id === draftId ? { ...d, status: decision === "approved" ? "ready" : "draft" } : d)),
        );
      }
      logAction(`${decision === "approved" ? "Approved" : "Rejected"}: ${targetItem?.title ?? id}`);
      toast.success(`Action ${decision}.`);
    },
    [approvals, logAction],
  );

  const handleCreateDryRunApproval = useCallback(() => {
    const item: ApprovalItem = {
      id: makeId("appr"),
      title: "Dry-run: Workspace folder organization plan",
      target: "FileWorkspaceManager",
      action: "Preview reversible rename plan",
      risk: "low",
      reversible: true,
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    setApprovals((prev) => [item, ...prev]);
    logAction("Created dry-run approval preview");
  }, [logAction]);

  const handleEmergencyStop = useCallback(() => {
    abortRef.current?.abort();
    recognitionRef.current?.stop();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setGesturesActive(false);
    setIsStreaming(false);
    setStatus("STOPPED");
    logAction("Emergency STOP triggered");
    toast.error("Emergency STOP: voice, gestures, and AI output halted.");
  }, [logAction]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleEmergencyStop();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleEmergencyStop]);

  const handleToggleVoice = useCallback(() => {
    if (typeof window === "undefined") return;
    if (status === "SPEAKING" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setStatus("ONLINE");
      return;
    }
    if (status === "LISTENING") {
      recognitionRef.current?.stop();
      setStatus("ONLINE");
      return;
    }
    const SpeechRec = (
      window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      }
    ).SpeechRecognition ??
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => SpeechRecognitionLike;
        }
      ).webkitSpeechRecognition;

    if (!SpeechRec) {
      toast.info("Voice input requires Chrome or Edge. You can type in Conversation Core.");
      return;
    }

    const rec = new SpeechRec();
    rec.lang = settings.language;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      const transcript = ev.results[0]?.[0]?.transcript?.trim();
      setStatus("ONLINE");
      if (transcript) void handleSendMessage(transcript);
    };
    rec.onerror = () => {
      setStatus("ONLINE");
      toast.error("Microphone permission was denied or unavailable.");
    };
    rec.onend = () => {
      setStatus((prev) => (prev === "LISTENING" ? "ONLINE" : prev));
    };
    recognitionRef.current = rec;
    setStatus("LISTENING");
    logAction("Voice listening started");
    rec.start();
  }, [handleSendMessage, logAction, settings.language, status]);

  const handleSwipeMode = useCallback(
    (dir: "prev" | "next") => {
      setMode((cur) => {
        const idx = MODE_ORDER.indexOf(cur);
        const nextIdx = dir === "next" ? (idx + 1) % MODE_ORDER.length : (idx - 1 + MODE_ORDER.length) % MODE_ORDER.length;
        return MODE_ORDER[nextIdx] ?? "assistant";
      });
    },
    [],
  );

  const handleInstallClick = async () => {
    if (pwa.canNativeInstall) {
      const res = await pwa.triggerInstall();
      if (res === "accepted") {
        logAction("Installed ANIS desktop app");
        toast.success("ANIS 3.0 installed.");
      }
    } else {
      setInstallOpen(true);
    }
  };

  const handleSaveNote = (kind: "studio" | "research", title: string, body: string, existingId?: string) => {
    const updatedAt = new Date().toISOString();
    if (existingId) {
      setNotes((prev) => prev.map((n) => (n.id === existingId ? { ...n, title, body, updatedAt } : n)));
      logAction(`Updated note: ${title}`);
    } else {
      setNotes((prev) => [{ id: makeId("note"), kind, title, body, updatedAt }, ...prev]);
      logAction(`Saved note: ${title}`);
    }
    toast.success("Note saved locally.");
  };

  const handleExportAll = () => {
    downloadJsonFile(`anis-3-backup-${new Date().toISOString().slice(0, 10)}.json`, {
      exportedAt: new Date().toISOString(),
      messages,
      tasks,
      notes,
      scenes,
      approvals,
      socialDrafts,
      habits,
      activity,
    });
    logAction("Exported ANIS data backup");
    toast.success("Exported ANIS data JSON.");
  };

  const pendingApprovals = approvals.filter((a) => a.status === "pending").length;
  const orbMood: AnisMood =
    status === "STOPPED"
      ? "error"
      : status === "LISTENING"
        ? "listening"
        : status === "THINKING"
          ? activeAgent
            ? "executing"
            : "thinking"
          : status === "SPEAKING"
            ? "speaking"
            : pendingApprovals > 0
              ? "warning"
              : "idle";

  const latestAssistant = [...messages].reverse().find((m) => m.role === "assistant" && m.content.trim().length > 0);
  const densityPad =
    settings.density === "compact" ? "px-2 py-1.5" : settings.density === "expanded" ? "px-5 py-3.5" : "px-3 py-2.5 sm:px-4";

  return (
    <div className={`flex min-h-screen flex-col ${densityPad}`}>
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-2.5">
        <div className="flex items-center gap-2.5">
          <CircleDot className="h-5 w-5 text-primary" />
          <div>
            <div className="hud-title text-sm font-bold text-foreground">ANIS 3.0</div>
            <div className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground">
              HOLOGRAM MODULE · GEMINI BRAIN
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-1 flex items-center gap-2 font-mono text-xs">
            <span className="h-2 w-2 rounded-full bg-[var(--hud-online)] shadow-[0_0_8px_var(--hud-online)]" />
            <span className="text-[var(--hud-online)]">{status === "STOPPED" ? "STOPPED" : "ONLINE"}</span>
            <span className="text-muted-foreground">{telemetry.clock}</span>
          </div>
          <button
            type="button"
            onClick={handleInstallClick}
            className="hud-glow-btn flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Install on PC</span>
          </button>
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Open command palette"
            className="flex items-center gap-1 rounded-md border border-border px-2 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <Command className="h-3.5 w-3.5" />
            <span>Ctrl+K</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open settings"
            className="rounded-md border border-border p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <Settings className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            aria-label="Open help"
            className="rounded-md border border-border p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleEmergencyStop}
            className="hud-stop-btn flex items-center gap-1.5 rounded-md px-3 py-1.5 font-mono text-xs font-bold tracking-wider"
          >
            <OctagonX className="h-3.5 w-3.5" />
            <span>STOP</span>
          </button>
        </div>
      </header>

      <main className="grid flex-1 grid-cols-1 gap-3 lg:grid-cols-[248px_minmax(0,1fr)_320px]">
        <SystemSidebar
          telemetry={telemetry}
          mode={mode}
          onSelectMode={(next) => {
            setMode(next);
            logAction(`Switched mode to ${next.toUpperCase()}`);
          }}
          onExportData={handleExportAll}
        />

        <section className="hud-card flex min-h-[460px] flex-col justify-center px-4">
          <AnisCoreOrb
            status={status}
            mood={orbMood}
            faceStyle={settings.faceStyle}
            reducedMotion={settings.reducedMotion}
            onSelectFace={(faceStyle) => {
              setSettings((s) => ({ ...s, faceStyle }));
              logAction(`Switched face to ${faceStyle.toUpperCase()}`);
            }}
            onToggleVoice={handleToggleVoice}
          />
          {activeAgent && (
            <div className="mx-auto mt-2 rounded-full border border-primary/40 bg-accent/60 px-3 py-0.5 font-mono text-[10px] text-primary">
              ACTIVE AGENT: {activeAgent}
            </div>
          )}
          {settings.liveCaptions && latestAssistant && (
            <div className="mx-auto mt-3 max-w-md rounded-md border border-border/70 bg-secondary/40 px-3 py-1.5 text-center text-[11px] text-foreground/90">
              <span className="line-clamp-2">{latestAssistant.content}</span>
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-3">
          <section className="hud-card p-3.5">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="hud-label">GLOBAL MONITOR</span>
              <span className="truncate font-mono text-[10px] text-muted-foreground">{telemetry.timezone}</span>
            </div>
            <GlobalMonitorGlobe />
          </section>

          {mode === "assistant" && (
            <ConversationCore
              messages={messages}
              isStreaming={isStreaming}
              isListening={status === "LISTENING"}
              speakReplies={settings.speakReplies}
              onToggleSpeak={() => setSettings((s) => ({ ...s, speakReplies: !s.speakReplies }))}
              onToggleVoice={handleToggleVoice}
              onSend={handleSendMessage}
              onClear={() => {
                setMessages([INITIAL_GREETING]);
                logAction("Cleared conversation");
              }}
              onExportChat={() => {
                downloadJsonFile("anis-chat-transcript.json", messages);
                logAction("Downloaded chat transcript");
              }}
            />
          )}

          {mode === "studio" && (
            <>
              <NotebookPanel
                kind="studio"
                notes={notes}
                onSaveNote={(t, b, id) => handleSaveNote("studio", t, b, id)}
                onDeleteNote={(id) => {
                  setNotes((prev) => prev.filter((n) => n.id !== id));
                  logAction("Deleted studio note");
                }}
                onRunPrompt={(prompt) => void handleSendMessage(prompt)}
              />
              <ConversationCore
                compact
                messages={messages}
                isStreaming={isStreaming}
                isListening={status === "LISTENING"}
                speakReplies={settings.speakReplies}
                onToggleSpeak={() => setSettings((s) => ({ ...s, speakReplies: !s.speakReplies }))}
                onToggleVoice={handleToggleVoice}
                onSend={handleSendMessage}
                onClear={() => setMessages([INITIAL_GREETING])}
                onExportChat={() => downloadJsonFile("anis-studio-chat.json", messages)}
              />
            </>
          )}

          {mode === "pc" && (
            <GestureControlPanel
              active={gesturesActive}
              pinchSensitivity={settings.pinchSensitivity}
              onPinchSensitivityChange={(val) => setSettings((s) => ({ ...s, pinchSensitivity: val }))}
              onToggleActive={setGesturesActive}
              onSwipeMode={handleSwipeMode}
              onLogAction={logAction}
            />
          )}

          {mode === "research" && (
            <>
              <ConversationCore
                compact
                messages={messages}
                isStreaming={isStreaming}
                isListening={status === "LISTENING"}
                speakReplies={settings.speakReplies}
                onToggleSpeak={() => setSettings((s) => ({ ...s, speakReplies: !s.speakReplies }))}
                onToggleVoice={handleToggleVoice}
                onSend={handleSendMessage}
                onClear={() => setMessages([INITIAL_GREETING])}
                onExportChat={() => downloadJsonFile("anis-research-chat.json", messages)}
              />
              <NotebookPanel
                kind="research"
                notes={notes}
                onSaveNote={(t, b, id) => handleSaveNote("research", t, b, id)}
                onDeleteNote={(id) => {
                  setNotes((prev) => prev.filter((n) => n.id !== id));
                  logAction("Deleted research note");
                }}
                onRunPrompt={(prompt) => void handleSendMessage(prompt)}
              />
            </>
          )}

          {mode === "dev" && <DeveloperLabPanel />}

          {mode === "video" && (
            <>
              <VideoStudioPanel
                scenes={scenes}
                onChangeScenes={setScenes}
                onSpeakPreview={speakText}
                onRunAgentPrompt={(agent, prompt) => handleRunAgent(agent, prompt, "video")}
              />
              <ConversationCore
                compact
                messages={messages}
                isStreaming={isStreaming}
                isListening={status === "LISTENING"}
                speakReplies={settings.speakReplies}
                onToggleSpeak={() => setSettings((s) => ({ ...s, speakReplies: !s.speakReplies }))}
                onToggleVoice={handleToggleVoice}
                onSend={handleSendMessage}
                onClear={() => setMessages([INITIAL_GREETING])}
                onExportChat={() => downloadJsonFile("anis-video-chat.json", messages)}
              />
            </>
          )}

          {mode === "productivity" && (
            <>
              <ProductivityAgentsPanel
                activeAgent={activeAgent}
                habits={habits}
                onChangeHabits={setHabits}
                onRunAgent={(agent, prompt) => handleRunAgent(agent, prompt)}
              />
              <ConversationCore
                compact
                messages={messages}
                isStreaming={isStreaming}
                isListening={status === "LISTENING"}
                speakReplies={settings.speakReplies}
                onToggleSpeak={() => setSettings((s) => ({ ...s, speakReplies: !s.speakReplies }))}
                onToggleVoice={handleToggleVoice}
                onSend={handleSendMessage}
                onClear={() => setMessages([INITIAL_GREETING])}
                onExportChat={() => downloadJsonFile("anis-agents-chat.json", messages)}
              />
            </>
          )}

          {mode === "social" && (
            <>
              <SocialHubPanel
                drafts={socialDrafts}
                onChangeDrafts={setSocialDrafts}
                onRequestApproval={handleRequestSocialApproval}
                onRunAgentPrompt={(agent, prompt) => handleRunAgent(agent, prompt, "social")}
              />
              <ConversationCore
                compact
                messages={messages}
                isStreaming={isStreaming}
                isListening={status === "LISTENING"}
                speakReplies={settings.speakReplies}
                onToggleSpeak={() => setSettings((s) => ({ ...s, speakReplies: !s.speakReplies }))}
                onToggleVoice={handleToggleVoice}
                onSend={handleSendMessage}
                onClear={() => setMessages([INITIAL_GREETING])}
                onExportChat={() => downloadJsonFile("anis-social-chat.json", messages)}
              />
            </>
          )}

          {mode === "settings" && (
            <SettingsSecurityPanel
              settings={settings}
              approvals={approvals}
              onChangeSettings={setSettings}
              onResolveApproval={handleResolveApproval}
              onCreateDryRunApproval={handleCreateDryRunApproval}
            />
          )}
        </aside>
      </main>

      <footer className="mt-3">
        <TasksAndActivity
          tasks={tasks}
          activity={activity}
          onAddTask={handleAddTask}
          onToggleTask={(id) => {
            setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)));
            logAction("Updated task status");
          }}
          onDeleteTask={(id) => {
            setTasks((prev) => prev.filter((t) => t.id !== id));
            logAction("Deleted task");
          }}
        />
      </footer>

      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} settings={settings} onChange={setSettings} />
      <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
      <InstallDialog
        open={installOpen}
        onOpenChange={setInstallOpen}
        canNativeInstall={pwa.canNativeInstall}
        onNativeInstall={handleInstallClick}
      />
      <CommandPaletteDialog
        open={commandOpen}
        onOpenChange={setCommandOpen}
        onSelectMode={(next) => {
          setMode(next);
          logAction(`Switched mode to ${next.toUpperCase()}`);
        }}
        onRunAgent={(agent, agentMode, prompt) => handleRunAgent(agent, prompt, agentMode)}
        onToggleVoice={handleToggleVoice}
        onEmergencyStop={handleEmergencyStop}
        onExportData={handleExportAll}
      />
    </div>
  );
}
