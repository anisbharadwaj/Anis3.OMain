import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  Command,
  Download,
  HelpCircle,
  OctagonX,
  PanelRightClose,
  PanelRightOpen,
  Settings,
} from "lucide-react";
import { toast } from "sonner";
import {
  ANIS_APP_VERSION,
  DEFAULT_SETTINGS,
  INITIAL_GREETING,
  STORAGE_KEYS,
  buildGreetingMessage,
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
import { VideoForgePanel } from "@/components/anis/panels/VideoForgePanel";
import { ProductivityAgentsPanel } from "@/components/anis/ProductivityAgentsPanel";
import { SocialHubPanel } from "@/components/anis/SocialHubPanel";
import { SettingsSecurityPanel } from "@/components/anis/SettingsSecurityPanel";
import { CommandPaletteDialog } from "@/components/anis/CommandPaletteDialog";
import { IntroSequence } from "@/components/anis/IntroSequence";
import { EyeLockGate } from "@/components/anis/EyeLockGate";
import {
  AgentHeadquartersPanel,
  AutomationWorkshopPanel,
  KnowledgeVaultPanel,
} from "@/components/anis/panels/WorkforcePanels";
import { SocialCenterPanel } from "@/components/anis/panels/SocialCenterPanel";
import { PCManagementPanel } from "@/components/anis/panels/PCManagementPanel";
import { TravelPanel } from "@/components/anis/panels/TravelPanel";
import { NewsPanel } from "@/components/anis/panels/NewsPanel";
import { LifeCenterPanel } from "@/components/anis/panels/LifeCenterPanel";
import { ToolboxPanel } from "@/components/anis/panels/ToolboxPanel";
import { FocusPanel } from "@/components/anis/panels/FocusPanel";
import { CompanionPanel } from "@/components/anis/panels/CompanionPanel";
import { HolographicHUD } from "@/components/anis/hud/HolographicHUD";
import { cloudLoad, cloudSave } from "@/lib/cloud-sync";
import {
  endStudySession,
  generateDailyReport,
  guardianNudge,
  listSubjects,
  setGuardian,
  startStudySession,
} from "@/lib/anis/life";
import { createClapDetector, type ClapDetector } from "@/lib/clap-detect";
import { anisLedger, anisOrchestrator, recoverInterruptedTasks } from "@/lib/anis/runtime";
import { modesFor } from "@/lib/anis-store";

export const MODE_ORDER: AnisMode[] = [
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

const CHAT_WIDTHS = [340, 400, 460] as const;
const CHAT_WIDTH_KEY = "anis3_chat_width_v1";

function useLayoutProfile(): {
  profile: string;
  overflowX: boolean;
  dpr: number;
  viewport: string;
} {
  const [info, setInfo] = useState({ profile: "normal", overflowX: false, dpr: 1, viewport: "" });
  useEffect(() => {
    const measure = () => {
      const w = window.innerWidth;
      const profile =
        w <= 768 ? "compact" : w <= 1100 ? "narrow" : w <= 1600 ? "normal" : "expanded";
      const overflowX = document.documentElement.scrollWidth > window.innerWidth + 1;
      setInfo({
        profile,
        overflowX,
        dpr: window.devicePixelRatio || 1,
        viewport: `${window.innerWidth} × ${window.innerHeight}`,
      });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  return info;
}

export function Dashboard() {
  const telemetry = useSystemTelemetry();
  const pwa = usePwaInstall();
  const layout = useLayoutProfile();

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
  // The owner disabled the boot intro: it only plays when both intro flags are
  // explicitly re-enabled in settings, and never on first paint otherwise.
  const [introDone, setIntroDone] = useState(
    () => !(DEFAULT_SETTINGS.introEnabled && DEFAULT_SETTINGS.showIntro),
  );
  const [eyeLockOpen, setEyeLockOpen] = useState(false);
  const [settingsUnlocked, setSettingsUnlocked] = useState(false);
  const [chatOpen, setChatOpen] = useState(true);
  const [chatWidthIdx, setChatWidthIdx] = useState(0);
  const [diagOpen, setDiagOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const clapRef = useRef<ClapDetector | null>(null);
  const toggleVoiceRef = useRef<() => void>(() => {});

  useEffect(() => {
    // Visible proof of which build is running — the owner can check this in
    // DevTools console when diagnosing a stale cache.
    console.log(`ANIS 3.0 v${ANIS_APP_VERSION} — boot OK`);
    (async () => {
      // Cloud mirror takes precedence when present so memories follow the
      // owner across devices; otherwise local storage is the source of truth.
      const cloudSettings = await cloudLoad<AnisSettings | null>(STORAGE_KEYS.settings);
      if (cloudSettings) {
        setSettings({ ...DEFAULT_SETTINGS, ...cloudSettings });
      } else {
        setSettings(loadFromStorage<AnisSettings>(STORAGE_KEYS.settings, DEFAULT_SETTINGS));
      }
      const cloudMessages = await cloudLoad<ChatMessage[] | null>(STORAGE_KEYS.messages);
      const storedMessages = cloudMessages?.length
        ? cloudMessages
        : loadFromStorage<ChatMessage[]>(STORAGE_KEYS.messages, [INITIAL_GREETING]);
      // Fresh time-of-day greeting on every open: replaces the old greeting
      // entry and speaks it aloud. Runs client-side only (no SSR mismatch).
      const greeting = buildGreetingMessage();
      setMessages([greeting, ...storedMessages.filter((m) => m.id !== INITIAL_GREETING.id)]);
      try {
        if ("speechSynthesis" in window) {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(greeting.content);
          utterance.rate = 1.02;
          window.speechSynthesis.speak(utterance);
        }
      } catch {
        // Speech is optional; the greeting still shows in chat.
      }
      setTasks(loadFromStorage<AnisTask[]>(STORAGE_KEYS.tasks, []));
      setNotes(loadFromStorage<AnisNote[]>(STORAGE_KEYS.notes, []));
      setActivity(loadFromStorage<ActivityEntry[]>(STORAGE_KEYS.activity, []));
      setScenes(loadFromStorage<VideoScene[]>(STORAGE_KEYS.scenes, []));
      setApprovals(loadFromStorage<ApprovalItem[]>(STORAGE_KEYS.approvals, []));
      setSocialDrafts(loadFromStorage<SocialDraft[]>(STORAGE_KEYS.social, []));
      setHabits(loadFromStorage<HabitItem[]>(STORAGE_KEYS.habits, []));
      setChatWidthIdx(loadFromStorage<number>(CHAT_WIDTH_KEY, 0));
      setHydrated(true);
    })();

    // Task ledger recovery: detect tasks whose worker was lost to a refresh
    // or restart and surface them instead of silently dropping them.
    const recovered = recoverInterruptedTasks();
    if (recovered > 0) {
      setActivity((prev) =>
        [
          {
            id: makeId("act"),
            text: `Recovered ${recovered} interrupted task(s) from the ledger — review them in Knowledge Vault.`,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
          ...prev,
        ].slice(0, 40),
      );
    }
    return () => {
      anisOrchestrator.cancelAll();
      clapRef.current?.stop();
    };
  }, []);

  const persist = useCallback(
    <K extends keyof typeof STORAGE_KEYS>(key: K, value: unknown) => {
      if (!hydrated) return;
      saveToStorage(STORAGE_KEYS[key], value);
      void cloudSave(STORAGE_KEYS[key], value);
    },
    [hydrated],
  );

  useEffect(() => {
    persist("messages", messages);
  }, [persist, messages]);
  useEffect(() => {
    persist("tasks", tasks);
  }, [persist, tasks]);
  useEffect(() => {
    persist("notes", notes);
  }, [persist, notes]);
  useEffect(() => {
    persist("activity", activity);
  }, [persist, activity]);
  useEffect(() => {
    persist("settings", settings);
  }, [persist, settings]);
  useEffect(() => {
    persist("scenes", scenes);
  }, [persist, scenes]);
  useEffect(() => {
    persist("approvals", approvals);
  }, [persist, approvals]);
  useEffect(() => {
    persist("social", socialDrafts);
  }, [persist, socialDrafts]);
  useEffect(() => {
    persist("habits", habits);
  }, [persist, habits]);
  useEffect(() => {
    if (hydrated) saveToStorage(CHAT_WIDTH_KEY, chatWidthIdx);
  }, [hydrated, chatWidthIdx]);

  const logAction = useCallback((text: string) => {
    const timestamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setActivity((prev) => [{ id: makeId("act"), text, timestamp }, ...prev].slice(0, 40));
  }, []);

  const speakText = useCallback(
    (text: string) => {
      if (!settings.speakReplies || typeof window === "undefined" || !("speechSynthesis" in window))
        return;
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
    [
      settings.language,
      settings.speakReplies,
      settings.speechPitch,
      settings.speechRate,
      settings.voiceName,
    ],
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

      // Voice/text shortcuts for the holographic HUD.
      const lower = text.toLowerCase();
      if (
        /activate( the)? holographic hud|holographic (mode|hud) on|open holographic/.test(lower)
      ) {
        setSettings((s) => ({ ...s, holographicHud: true }));
        logAction("Holographic HUD activated by command");
        return;
      }
      if (/hide( the)? holographic hud|holographic (mode|hud) off|close holographic/.test(lower)) {
        setSettings((s) => ({ ...s, holographicHud: false }));
        logAction("Holographic HUD hidden by command");
        return;
      }

      // Study & Life HQ voice commands (local, deterministic — no model call).
      if (/(open |show )?toolbox|open tools|open my tools/.test(lower)) {
        setSettings((s) => ({ ...s, optionalModesEnabled: true }));
        setMode("toolbox");
        logAction("Toolbox opened by command");
        return;
      }
      if (
        /(open |show |start )?(focus guardian|focus mode|focus timer|pomodoro)|study timer on|force me to study/.test(
          lower,
        )
      ) {
        setSettings((s) => ({ ...s, optionalModesEnabled: true }));
        setMode("focus");
        logAction("Focus Guardian opened by command");
        return;
      }
      if (/(open |show |activate )?(study|life) (mode|hq|center)|study mode on/.test(lower)) {
        setSettings((s) => ({ ...s, optionalModesEnabled: true }));
        setMode("study");
        logAction("Study & Life HQ opened by command");
        return;
      }
      if (/start (a )?(study|focus) (session|timer)|start studying/.test(lower)) {
        try {
          const subjects = listSubjects();
          startStudySession(subjects[0]?.id ?? "");
          toast.success("Study session started — ANIS is timing you.");
        } catch {
          toast.error("A study session is already running.");
        }
        return;
      }
      if (/end (my )?(study|focus) (session|timer)|stop studying/.test(lower)) {
        try {
          const ended = endStudySession("good");
          toast.success(`Session banked: ${ended.minutes} minutes.`);
        } catch {
          toast.error("No active study session.");
        }
        return;
      }
      if (
        /daily (report|summary)|end of (the )?day (report|summary)|how (did|was) (i|my) (do|today)/.test(
          lower,
        )
      ) {
        const report = generateDailyReport();
        toast.success(
          `Study ${report.studyMinutes} min · focus ${report.focusScore}/100 · overdue ${report.assignmentsOverdue}`,
        );
        return;
      }
      if (
        /guardian mode (on|off|enable|disable)|be (my|strict like) (mom|dad|parent)/.test(lower)
      ) {
        const enable = /on|enable|parent/.test(lower);
        setGuardian({ enabled: enable });
        toast.success(enable ? guardianNudge() : "Guardian mode off.");
        return;
      }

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

      const historyPayload = [...messages, userMsg]
        .slice(-20)
        .map((m) => ({ role: m.role, content: m.content }));
      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setIsStreaming(true);
      setStatus("THINKING");
      logAction(
        agentName ? `${agentName}: ${text.slice(0, 30)}` : `Asked ANIS: ${text.slice(0, 36)}`,
      );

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
          const errData = (await res.json().catch(() => ({}))) as {
            error?: string;
            version?: string;
          };
          const base = errData.error || "Gemini Brain is temporarily unavailable.";
          throw new Error(errData.version ? `${base} [server v${errData.version}]` : base);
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
              const parsed = JSON.parse(payload) as {
                delta?: string;
                error?: string;
                provider?: string;
                model?: string;
                fellBack?: boolean;
              };
              if (parsed.error) throw new Error(parsed.error);
              if (parsed.provider) {
                logAction(
                  `Reply via ${parsed.provider}${parsed.model ? ` (${parsed.model})` : ""}`,
                );
                if (parsed.fellBack) {
                  toast.info(
                    `Answered via ${parsed.provider} — your preferred provider was unavailable. Check Settings → Diagnostics for the exact reason.`,
                  );
                }
              }
              if (parsed.delta) {
                fullReply += parsed.delta;
                setMessages((prev) =>
                  prev.map((m) => (m.id === assistantId ? { ...m, content: fullReply } : m)),
                );
              }
            } catch (parseErr) {
              if (
                parseErr instanceof Error &&
                parseErr.message !== "Unexpected end of JSON input"
              ) {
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
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: `Unable to reply: ${msg}` } : m,
          ),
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
      setSocialDrafts((prev) =>
        prev.map((d) => (d.id === draft.id ? { ...d, status: "awaiting_approval" } : d)),
      );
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
          prev.map((d) =>
            d.id === draftId ? { ...d, status: decision === "approved" ? "ready" : "draft" } : d,
          ),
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
    abortRef.current?.abort();
    const cancelled = anisOrchestrator.cancelAll();
    setStatus("STOPPED");
    logAction(
      cancelled > 0
        ? `Emergency STOP triggered — ${cancelled} queued job(s) cancelled`
        : "Emergency STOP triggered",
    );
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
    const SpeechRec =
      (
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

  toggleVoiceRef.current = handleToggleVoice;

  // Two-clap wake: the owner claps twice to toggle voice listening. The mic
  // is opened only while this setting is enabled and analysis is on-device.
  useEffect(() => {
    if (!settings.doubleClapWake || typeof window === "undefined") {
      clapRef.current?.stop();
      clapRef.current = null;
      return;
    }
    const detector = createClapDetector({
      onDoubleClap: () => {
        logAction("Two-clap detected — toggling voice");
        toggleVoiceRef.current();
      },
    });
    if (!detector) return;
    clapRef.current = detector;
    void detector.start().then((ok) => {
      if (!ok) logAction("Two-clap wake unavailable (microphone permission denied)");
    });
    return () => {
      detector.stop();
      clapRef.current = null;
    };
  }, [logAction, settings.doubleClapWake]);

  const handleSwipeMode = useCallback(
    (dir: "prev" | "next") => {
      const order = modesFor(settings.optionalModes);
      setMode((cur) => {
        const idx = order.indexOf(cur);
        const nextIdx =
          dir === "next" ? (idx + 1) % order.length : (idx - 1 + order.length) % order.length;
        return order[nextIdx] ?? "assistant";
      });
    },
    [settings.optionalModes],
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

  const handleSaveNote = (
    kind: "studio" | "research",
    title: string,
    body: string,
    existingId?: string,
  ) => {
    const updatedAt = new Date().toISOString();
    if (existingId) {
      setNotes((prev) =>
        prev.map((n) => (n.id === existingId ? { ...n, title, body, updatedAt } : n)),
      );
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

  // Opening Settings (mode or dialog) requires the eye-lock when enabled.
  const openSettingsMode = useCallback(() => {
    if (settings.eyeLockEnabled && !settingsUnlocked) {
      setEyeLockOpen(true);
      return;
    }
    setMode("settings");
    logAction("Opened Settings Center");
  }, [logAction, settings.eyeLockEnabled, settingsUnlocked]);

  const pendingApprovals = approvals.filter((a) => a.status === "pending").length;
  const openTasks = tasks.filter((t) => !t.completed).length;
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

  const latestAssistant = [...messages]
    .reverse()
    .find((m) => m.role === "assistant" && m.content.trim().length > 0);

  const dockVisible =
    chatOpen && mode !== "settings" && layout.profile !== "compact" && layout.profile !== "narrow";

  const chatDock = dockVisible && (
    <aside
      className="hidden min-h-0 shrink-0 flex-col border-l border-border/60 bg-card/30 md:flex"
      style={{ width: CHAT_WIDTHS[chatWidthIdx] }}
    >
      <ConversationCore
        messages={messages}
        isStreaming={isStreaming}
        isListening={status === "LISTENING"}
        speakReplies={settings.speakReplies}
        onToggleSpeak={() => setSettings((s) => ({ ...s, speakReplies: !s.speakReplies }))}
        onToggleVoice={handleToggleVoice}
        onSend={(text) => void handleSendMessage(text)}
        onClear={() => {
          setMessages([INITIAL_GREETING]);
          logAction("Cleared conversation");
        }}
        onExportChat={() => {
          downloadJsonFile("anis-chat-transcript.json", messages);
          logAction("Downloaded chat transcript");
        }}
      />
    </aside>
  );

  const chatToggle = (
    <button
      type="button"
      onClick={() => setChatOpen((v) => !v)}
      title={chatOpen ? "Collapse chat panel" : "Expand chat panel"}
      aria-label={chatOpen ? "Collapse chat panel" : "Expand chat panel"}
      className="rounded-md border border-border p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      {chatOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
    </button>
  );

  if (!introDone) {
    return (
      <IntroSequence
        ownerName={settings.ownerName}
        enabled={settings.introEnabled && settings.showIntro}
        music={settings.introMusic}
        greetingLanguage={settings.greetingLanguage}
        onDone={() => {
          setIntroDone(true);
          setSettings((s) => ({ ...s, showIntro: false }));
        }}
      />
    );
  }

  return (
    <div
      className={`flex h-[100dvh] w-full flex-col overflow-hidden bg-background ${layout.profile === "compact" ? "text-[13px]" : ""}`}
    >
      {/* Top header */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border/70 bg-card/60 px-3 sm:px-4">
        <div className="flex items-center gap-2.5">
          <Activity className="h-5 w-5 text-primary" />
          <div className="leading-tight">
            <div className="hud-title text-sm font-bold text-foreground">ANIS 3.0</div>
            <div className="hidden font-mono text-[9px] tracking-[0.18em] text-muted-foreground sm:block">
              HOLOGRAM MODULE · GEMINI BRAIN
            </div>
          </div>
        </div>

        <div className="mx-2 hidden items-center gap-2 font-mono text-[11px] md:flex">
          <span className="h-2 w-2 rounded-full bg-[var(--hud-online)] shadow-[0_0_8px_var(--hud-online)]" />
          <span className="text-[var(--hud-online)]">
            {status === "STOPPED" ? "STOPPED" : "ONLINE"}
          </span>
          <span className="text-muted-foreground">{telemetry.clock}</span>
        </div>

        <div className="flex-1" />

        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          aria-label="Open command palette"
          className="flex items-center gap-1 rounded-md border border-border px-2 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Command className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Ctrl+K</span>
        </button>
        <button
          type="button"
          onClick={handleInstallClick}
          aria-label="Install ANIS on this PC"
          className="hud-glow-btn flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Install</span>
        </button>
        {chatToggle}
        <button
          type="button"
          onClick={openSettingsMode}
          aria-label="Open settings"
          className="rounded-md border border-border p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Settings className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          aria-label="Open help"
          className="rounded-md border border-border p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <HelpCircle className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleEmergencyStop}
          aria-label="Emergency stop"
          className="hud-stop-btn flex items-center gap-1.5 rounded-md px-3 py-1.5 font-mono text-xs font-bold tracking-wider"
        >
          <OctagonX className="h-3.5 w-3.5" />
          <span>STOP</span>
        </button>
      </header>

      {/* Main three-region layout */}
      <div className="flex min-h-0 flex-1">
        <SystemSidebar
          telemetry={telemetry}
          mode={mode}
          optionalModesEnabled={settings.optionalModes}
          onSelectMode={(next) => {
            if (next === "settings") {
              openSettingsMode();
              return;
            }
            setMode(next);
            logAction(`Switched mode to ${next.toUpperCase()}`);
          }}
          onExportData={handleExportAll}
        />

        <main className="flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
          <section className="hud-card flex min-h-0 shrink-0 flex-col justify-center px-4 py-3">
            <AnisCoreOrb
              status={status}
              mood={orbMood}
              faceStyle={settings.faceStyle}
              reducedMotion={settings.reducedMotion}
              liveCaption={
                settings.liveCaptions ? latestAssistant?.content.slice(0, 160) : undefined
              }
              activeAgent={activeAgent}
              onSelectFace={(faceStyle) => {
                setSettings((s) => ({ ...s, faceStyle }));
                logAction(`Switched face to ${faceStyle.toUpperCase()}`);
              }}
              onToggleVoice={handleToggleVoice}
            />
          </section>

          <section className="flex min-h-0 flex-1 flex-col">
            {mode === "assistant" && (
              <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-2">
                <TasksAndActivity
                  tasks={tasks}
                  activity={activity}
                  onAddTask={handleAddTask}
                  onToggleTask={(id) => {
                    setTasks((prev) =>
                      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)),
                    );
                    logAction("Updated task status");
                  }}
                  onDeleteTask={(id) => {
                    setTasks((prev) => prev.filter((t) => t.id !== id));
                    logAction("Deleted task");
                  }}
                />
                <div className="hud-card flex min-h-0 flex-col p-3.5">
                  <div className="hud-label mb-2">GLOBAL MONITOR</div>
                  <div className="min-h-0 flex-1 overflow-hidden">
                    <GlobalMonitorGlobe />
                  </div>
                </div>
              </div>
            )}

            {mode === "studio" && (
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
            )}

            {mode === "video" && (
              <>
                <VideoForgePanel />
                <VideoStudioPanel
                  scenes={scenes}
                  onChangeScenes={setScenes}
                  onSpeakPreview={speakText}
                  onRunAgentPrompt={(agent, prompt) => handleRunAgent(agent, prompt, "video")}
                />
              </>
            )}

            {mode === "pc" && (
              <div className="space-y-4">
                <GestureControlPanel
                  active={gesturesActive}
                  pinchSensitivity={settings.pinchSensitivity}
                  onPinchSensitivityChange={(val) =>
                    setSettings((s) => ({ ...s, pinchSensitivity: val }))
                  }
                  onToggleActive={setGesturesActive}
                  onSwipeMode={handleSwipeMode}
                  onLogAction={logAction}
                />
                <PCManagementPanel />
                <CompanionPanel />
              </div>
            )}

            {mode === "research" && (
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
            )}

            {mode === "dev" && <DeveloperLabPanel />}

            {mode === "productivity" && (
              <ProductivityAgentsPanel
                activeAgent={activeAgent}
                habits={habits}
                onChangeHabits={setHabits}
                onRunAgent={(agent, prompt) => handleRunAgent(agent, prompt)}
              />
            )}

            {mode === "social" && (
              <div className="space-y-4">
                <SocialHubPanel
                  drafts={socialDrafts}
                  onChangeDrafts={setSocialDrafts}
                  onRequestApproval={handleRequestSocialApproval}
                  onRunAgentPrompt={(agent, prompt) => handleRunAgent(agent, prompt, "social")}
                />
                <SocialCenterPanel />
              </div>
            )}

            {mode === "settings" && (
              <SettingsSecurityPanel
                settings={settings}
                approvals={approvals}
                onChangeSettings={setSettings}
                onResolveApproval={handleResolveApproval}
                onCreateDryRunApproval={handleCreateDryRunApproval}
                onOpenEyeLockSetup={() => setEyeLockOpen(true)}
              />
            )}

            {mode === "hq" && <AgentHeadquartersPanel />}

            {mode === "vault" && <KnowledgeVaultPanel />}

            {mode === "automation" && <AutomationWorkshopPanel />}

            {mode === "travel" && <TravelPanel />}

            {mode === "news" && <NewsPanel />}

            {mode === "study" && <LifeCenterPanel />}

            {mode === "toolbox" && <ToolboxPanel />}

            {mode === "focus" && <FocusPanel />}

            {!dockVisible && mode !== "settings" && (
              <div className="hud-card flex min-h-[320px] flex-col p-3">
                <ConversationCore
                  compact
                  messages={messages}
                  isStreaming={isStreaming}
                  isListening={status === "LISTENING"}
                  speakReplies={settings.speakReplies}
                  onToggleSpeak={() =>
                    setSettings((s) => ({ ...s, speakReplies: !s.speakReplies }))
                  }
                  onToggleVoice={handleToggleVoice}
                  onSend={(text) => void handleSendMessage(text)}
                  onClear={() => setMessages([INITIAL_GREETING])}
                  onExportChat={() => downloadJsonFile("anis-chat-transcript.json", messages)}
                />
              </div>
            )}
          </section>
        </main>

        {chatDock}
      </div>

      {/* Bottom status bar */}
      <footer className="flex h-9 shrink-0 items-center gap-3 border-t border-border/70 bg-card/60 px-3 font-mono text-[10px] text-muted-foreground sm:px-4">
        <span className="text-foreground/80">
          VOICE:{" "}
          {status === "LISTENING" ? "LISTENING" : status === "SPEAKING" ? "SPEAKING" : "IDLE"}
        </span>
        <span className="hidden sm:inline">
          {activeAgent
            ? `AGENT: ${activeAgent.toUpperCase()}`
            : openTasks > 0
              ? `OPEN TASKS: ${openTasks}`
              : "AGENT: —"}
        </span>
        {pendingApprovals > 0 && (
          <span className="text-amber-400">APPROVALS PENDING: {pendingApprovals}</span>
        )}
        <span className="hidden md:inline">GESTURES: {gesturesActive ? "ACTIVE" : "OFF"}</span>
        <div className="flex-1" />
        <button
          type="button"
          onClick={() => setDiagOpen((v) => !v)}
          className="rounded px-1.5 py-0.5 transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          title="Layout diagnostics"
        >
          {layout.profile.toUpperCase()} · {layout.viewport} · DPR {layout.dpr.toFixed(2)}
          {layout.overflowX ? " · OVERFLOW!" : ""}
        </button>
        <span className="hidden lg:inline">STOP: Ctrl+Alt+S · PALETTE: Ctrl+K</span>
      </footer>

      {diagOpen && (
        <div className="fixed bottom-12 right-4 z-50 w-72 rounded-xl border border-border bg-popover p-3 font-mono text-[11px] text-popover-foreground shadow-2xl">
          <div className="hud-label mb-2">LAYOUT DIAGNOSTICS</div>
          <div className="space-y-1">
            <div className="flex justify-between">
              <span>Viewport</span>
              <span>{layout.viewport}</span>
            </div>
            <div className="flex justify-between">
              <span>Profile</span>
              <span>{layout.profile}</span>
            </div>
            <div className="flex justify-between">
              <span>Pixel ratio</span>
              <span>{layout.dpr.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Horizontal overflow</span>
              <span className={layout.overflowX ? "text-red-400" : "text-emerald-400"}>
                {layout.overflowX ? "DETECTED" : "NONE"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Chat panel</span>
              <span>{chatOpen ? `OPEN ${CHAT_WIDTHS[chatWidthIdx]}px` : "COLLAPSED"}</span>
            </div>
            <div className="flex justify-between">
              <span>Mode</span>
              <span>{mode.toUpperCase()}</span>
            </div>
          </div>
        </div>
      )}

      <EyeLockGate
        open={eyeLockOpen}
        onUnlocked={() => {
          setSettingsUnlocked(true);
          setEyeLockOpen(false);
          setSettingsOpen(true);
        }}
        onClose={() => setEyeLockOpen(false)}
      />

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        onChange={setSettings}
      />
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
          if (next === "settings") {
            openSettingsMode();
            return;
          }
          setMode(next);
          logAction(`Switched mode to ${next.toUpperCase()}`);
        }}
        onRunAgent={(agent, agentMode, prompt) => handleRunAgent(agent, prompt, agentMode)}
        onToggleVoice={handleToggleVoice}
        onEmergencyStop={handleEmergencyStop}
        onExportData={handleExportAll}
      />
      <HolographicHUD
        open={settings.holographicHud}
        settings={settings}
        status={status}
        speaking={status === "SPEAKING"}
        listening={status === "LISTENING"}
        activeTasks={anisOrchestrator.activeJobs() + anisOrchestrator.queueDepth()}
        cpuLike={telemetry.memoryPercent}
        onToggle={() => setSettings((s) => ({ ...s, holographicHud: !s.holographicHud }))}
        onSettingsChange={(patch) => setSettings((s) => ({ ...s, ...patch }))}
      />
    </div>
  );
}
