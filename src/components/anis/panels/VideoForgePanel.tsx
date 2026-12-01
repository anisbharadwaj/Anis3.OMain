// ANIS 3.0 — Video Forge: real animated reel renderer with export and preview.
//
// What this actually does (honesty first):
// - Renders an animated 9:16 canvas video: moving gradient backgrounds,
//   particles, kinetic on-screen text, scene transitions and an ANIS avatar —
//   then records the canvas with MediaRecorder.
// - Export container is MP4 when the browser supports it, otherwise WebM
//   (labelled honestly; both upload to Instagram/YouTube after conversion or
//   direct acceptance).
// - Narration: browser TTS speaks each scene live during render/preview, but
//   browsers cannot capture TTS audio into a recording. A real voice-over can
//   be recorded from the microphone (explicit consent) and is mixed into the
//   exported file.
// - Script + hooks: Gemini writes them when a key is configured; otherwise a
//   curated local hook library is used. No live "trending" API exists.
// - Instagram publish: automated posting of personal accounts is not possible
//   through any official API — ANIS prepares the viral caption + hashtags,
//   requires one explicit approval tap, copies them, and opens Instagram.

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Clapperboard,
  Download,
  Flame,
  Instagram,
  Loader2,
  Mic,
  MicOff,
  Play,
  Sparkles,
  Square,
  Wand2,
} from "lucide-react";
import {
  aiScriptPrompt,
  buildLocalScript,
  chooseRecorderMime,
  fillHook,
  generateCaption,
  parseAiScenes,
  pickHooks,
  recordingFileName,
  sceneAt,
  totalDuration,
  type CaptionPack,
  type ForgeScript,
  type SceneStyle,
} from "@/lib/anis/video-forge";

const CANVAS_W = 720;
const CANVAS_H = 1280;
const FPS = 30;

interface Particle {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
}

const STYLE_THEMES: Record<SceneStyle, { bg: [string, string]; accent: string; text: string }> = {
  neon: { bg: ["#030812", "#0b2340"], accent: "#38bdf8", text: "#e0f2fe" },
  bold: { bg: ["#1a0505", "#4c0a2e"], accent: "#fb7185", text: "#ffe4e6" },
  minimal: { bg: ["#0a0a0a", "#1c1c1c"], accent: "#f5f5f5", text: "#fafafa" },
};

type RenderState = "idle" | "rendering" | "done" | "error";

export function VideoForgePanel() {
  const [topic, setTopic] = useState("");
  const [style, setStyle] = useState<SceneStyle>("neon");
  const [script, setScript] = useState<ForgeScript | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState("");
  const [renderState, setRenderState] = useState<RenderState>("idle");
  const [progress, setProgress] = useState(0);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [container, setContainer] = useState<"mp4" | "webm" | null>(null);
  const [fileName, setFileName] = useState("");
  const [micEnabled, setMicEnabled] = useState(false);
  const [micStream, setMicStream] = useState<MediaStream | null>(null);
  const [publishPack, setPublishPack] = useState<CaptionPack | null>(null);
  const [publishNote, setPublishNote] = useState("");
  const [captionBusy, setCaptionBusy] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const spokenSceneRef = useRef(-1);
  const ttsRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    particlesRef.current = Array.from({ length: 60 }, () => ({
      x: Math.random() * CANVAS_W,
      y: Math.random() * CANVAS_H,
      r: 1 + Math.random() * 3,
      speed: 12 + Math.random() * 40,
      phase: Math.random() * Math.PI * 2,
    }));
    return () => {
      cancelAnimationFrame(rafRef.current);
      window.speechSynthesis?.cancel();
      micStream?.getTracks().forEach((t) => t.stop());
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scenes = script?.scenes ?? [];
  const total = script ? totalDuration(scenes) : 0;

  // ---------------------------------------------------------------- drawing
  const drawFrame = useCallback(
    (t: number) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx || !script) return;
      const theme = STYLE_THEMES[style];
      const si = sceneAt(scenes, t);
      const scene = si >= 0 ? scenes[si] : scenes[scenes.length - 1];
      const sceneStart = scenes.slice(0, Math.max(0, si)).reduce((a, s) => a + s.seconds, 0);
      const local = Math.max(0, t - sceneStart);
      const sceneDur = scene?.seconds ?? 1;

      // Background — animated vertical gradient with drifting hue glow.
      const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
      grad.addColorStop(0, theme.bg[0]);
      grad.addColorStop(1, theme.bg[1]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      const glow = ctx.createRadialGradient(
        CANVAS_W / 2 + Math.sin(t * 0.8) * 120,
        CANVAS_H * 0.35 + Math.cos(t * 0.6) * 80,
        40,
        CANVAS_W / 2,
        CANVAS_H * 0.4,
        520,
      );
      glow.addColorStop(0, `${theme.accent}33`);
      glow.addColorStop(1, "transparent");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Particles.
      for (const p of particlesRef.current) {
        const py = (p.y - t * p.speed) % CANVAS_H;
        const y = py < 0 ? py + CANVAS_H : py;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(p.phase + t * 2));
        ctx.globalAlpha = tw * 0.7;
        ctx.fillStyle = theme.accent;
        ctx.beginPath();
        ctx.arc(p.x, y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Kinetic text — scale-in pop, gentle float.
      if (scene) {
        const pop = Math.min(1, local / 0.45);
        const scale = 0.85 + 0.15 * (1 - Math.pow(1 - pop, 3));
        const fade = pop * (local > sceneDur - 0.3 ? Math.max(0, (sceneDur - local) / 0.3) : 1);
        ctx.save();
        ctx.translate(CANVAS_W / 2, CANVAS_H * 0.44 + Math.sin(t * 1.4) * 6);
        ctx.scale(scale, scale);
        ctx.globalAlpha = fade;
        ctx.textAlign = "center";
        const words = scene.onScreen.split(/\s+/).filter(Boolean);
        const lines: string[] = [];
        let line = "";
        ctx.font = "700 54px system-ui, sans-serif";
        for (const w of words) {
          const test = line ? `${line} ${w}` : w;
          if (ctx.measureText(test).width > CANVAS_W - 140 && line) {
            lines.push(line);
            line = w;
          } else line = test;
        }
        if (line) lines.push(line);
        lines.forEach((ln, i) => {
          const yOff = (i - (lines.length - 1) / 2) * 68;
          ctx.shadowColor = theme.accent;
          ctx.shadowBlur = 24;
          ctx.fillStyle = theme.text;
          ctx.fillText(ln, 0, yOff);
        });
        ctx.restore();

        // ANIS avatar orb.
        ctx.save();
        ctx.globalAlpha = fade * 0.9;
        const ox = CANVAS_W - 92;
        const oy = 92;
        const orb = ctx.createRadialGradient(ox, oy, 4, ox, oy, 34);
        orb.addColorStop(0, "#ffffff");
        orb.addColorStop(0.4, theme.accent);
        orb.addColorStop(1, "transparent");
        ctx.fillStyle = orb;
        ctx.beginPath();
        ctx.arc(ox, oy, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = theme.text;
        ctx.font = "600 16px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("ANIS", ox, oy + 2);
        ctx.restore();
      }

      // Progress bar.
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      ctx.fillRect(60, CANVAS_H - 48, CANVAS_W - 120, 8);
      ctx.fillStyle = theme.accent;
      ctx.fillRect(
        60,
        CANVAS_H - 48,
        (CANVAS_W - 120) * Math.min(1, t / Math.max(total, 0.001)),
        8,
      );

      // Opening fade-in / closing fade-out.
      const edgeFade =
        t < 0.4 ? t / 0.4 : t > total - 0.5 && total > 1 ? Math.max(0, (total - t) / 0.5) : 1;
      if (edgeFade < 1) {
        ctx.fillStyle = `rgba(0,0,0,${1 - edgeFade})`;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }
    },
    [script, scenes, style, total],
  );

  const speakScene = useCallback(
    (idx: number) => {
      if (!("speechSynthesis" in window) || !script) return;
      const scene = script.scenes[idx];
      if (!scene?.narration) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(scene.narration);
      u.rate = 1.05;
      ttsRef.current = u;
      window.speechSynthesis.speak(u);
    },
    [script],
  );

  // ----------------------------------------------------------------- render
  const stopEverything = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    window.speechSynthesis?.cancel();
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);

  const startRender = useCallback(async () => {
    if (!script || !scenes.length) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(null);
    setPublishPack(null);
    setPublishNote("");

    const pick = chooseRecorderMime((m) =>
      typeof MediaRecorder !== "undefined" ? MediaRecorder.isTypeSupported(m) : false,
    );
    if (!pick || typeof MediaRecorder === "undefined") {
      setRenderState("error");
      setAiNote("This browser cannot record canvas video. Use current Chrome or Edge.");
      return;
    }
    setContainer(pick.container);

    const stream = canvas.captureStream(FPS);
    if (micEnabled && micStream) {
      try {
        const ac = new AudioContext();
        const dest = ac.createMediaStreamDestination();
        ac.createMediaStreamSource(micStream).connect(dest);
        dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
      } catch {
        setAiNote("Microphone mixing failed — exporting video without voice-over audio.");
      }
    }

    chunksRef.current = [];
    const recorder = new MediaRecorder(stream, {
      mimeType: pick.mime,
      videoBitsPerSecond: 4_000_000,
    });
    recorderRef.current = recorder;
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, {
        type: pick.container === "mp4" ? "video/mp4" : "video/webm",
      });
      setVideoUrl(URL.createObjectURL(blob));
      setFileName(recordingFileName(new Date(), pick.container));
      setRenderState("done");
      micStream?.getTracks().forEach((t) => t.stop());
      setMicStream(null);
      setMicEnabled(false);
    };

    setRenderState("rendering");
    setProgress(0);
    spokenSceneRef.current = -1;
    recorder.start(500);
    const startedAt = performance.now();
    let lastUi = 0;
    const loop = () => {
      const t = (performance.now() - startedAt) / 1000;
      if (t >= total) {
        drawFrame(total);
        stopEverything();
        return;
      }
      const si = sceneAt(scenes, t);
      if (si >= 0 && si !== spokenSceneRef.current) {
        spokenSceneRef.current = si;
        speakScene(si);
      }
      drawFrame(t);
      if (t - lastUi > 0.15) {
        lastUi = t;
        setProgress(t / total);
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  }, [
    script,
    scenes,
    micEnabled,
    micStream,
    videoUrl,
    total,
    drawFrame,
    speakScene,
    stopEverything,
  ]);

  // -------------------------------------------------------------------- AI
  const writeScriptWithAi = useCallback(async () => {
    if (!topic.trim()) {
      setAiNote("Enter a topic first — even three words is enough.");
      return;
    }
    setAiBusy(true);
    setAiNote("");
    try {
      const { brain, SUPABASE_CONFIGURED } = await import("@/lib/supabase");
      if (!SUPABASE_CONFIGURED) {
        setScript(buildLocalScript(topic, style));
        setAiNote("Cloud not configured — used the curated local hook library instead.");
        return;
      }
      const p = aiScriptPrompt(topic, style);
      const r = await brain.chat({
        model: "gemini-2.5-flash",
        system: p.system,
        messages: [{ role: "user", content: p.user }],
      });
      const parsed = parseAiScenes(r.text);
      setScript({
        topic: topic.trim(),
        hook: parsed.hook,
        scenes: parsed.scenes,
        totalSeconds: totalDuration(parsed.scenes),
        source: "AI",
      });
      setAiNote("Gemini wrote the script and hooks. Review, then render.");
    } catch (e) {
      setScript(buildLocalScript(topic, style));
      const m = e instanceof Error ? e.message : "AI request failed.";
      setAiNote(
        m.includes("NO_") || m.includes("INVALID")
          ? `Gemini output was unusable (${m}) — used the curated local hook library instead.`
          : `${m} — used the curated local hook library instead.`,
      );
    } finally {
      setAiBusy(false);
    }
  }, [topic, style]);

  const hookVariants = topic.trim() ? pickHooks(topic, 5) : [];

  // --------------------------------------------------------------- publish
  const prepareCaption = useCallback(async () => {
    if (!script) return;
    setCaptionBusy(true);
    setPublishNote("");
    try {
      const { brain, SUPABASE_CONFIGURED } = await import("@/lib/supabase");
      if (SUPABASE_CONFIGURED) {
        const r = await brain.chat({
          model: "gemini-2.5-flash",
          system:
            'Reply with STRICT JSON only: {"caption":"under 2200 chars, 1 hook line + 1 CTA line", "hashtags":["#tag", ...10]}',
          messages: [
            {
              role: "user",
              content: `Video topic: ${script.topic}. Hook used: ${script.hook}. Write an Instagram caption + hashtags.`,
            },
          ],
        });
        const fence = r.text.match(/\{[\s\S]*\}/);
        if (fence) {
          const parsed = JSON.parse(fence[0]) as { caption?: string; hashtags?: string[] };
          if (parsed.caption) {
            setPublishPack({
              caption: String(parsed.caption).slice(0, 2200),
              hashtags: (parsed.hashtags ?? [])
                .filter((t) => typeof t === "string" && t.startsWith("#"))
                .slice(0, 12),
              platform: "instagram",
            });
            setCaptionBusy(false);
            return;
          }
        }
      }
      setPublishPack(generateCaption(script.topic, script.hook, "instagram"));
    } catch {
      setPublishPack(generateCaption(script.topic, script.hook, "instagram"));
      setPublishNote("AI caption failed — used the deterministic local generator.");
    } finally {
      setCaptionBusy(false);
    }
  }, [script]);

  const openInstagram = useCallback(() => {
    if (!publishPack) return;
    const full = `${publishPack.caption}\n\n${publishPack.hashtags.join(" ")}`;
    void navigator.clipboard
      ?.writeText(full)
      .catch(() => setPublishNote("Clipboard blocked — select the caption text manually."));
    window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
    setPublishNote(
      "Caption + hashtags copied. Paste them in Instagram and attach the exported video. ANIS cannot post personal accounts automatically — Meta provides no official API for that, so the final tap is always yours.",
    );
  }, [publishPack]);

  const toggleMic = async () => {
    if (micEnabled) {
      micStream?.getTracks().forEach((t) => t.stop());
      setMicStream(null);
      setMicEnabled(false);
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      setMicStream(s);
      setMicEnabled(true);
    } catch {
      setAiNote("Microphone permission denied — export will have no voice-over audio.");
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <section className="hud-card p-4">
        <div className="flex items-center gap-2">
          <Clapperboard className="h-4 w-4 text-primary" />
          <span className="hud-label">VIDEO FORGE — AI SCRIPT · ANIMATED RENDER · EXPORT</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Topic — e.g. study like a topper"
            className="min-w-56 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
          />
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value as SceneStyle)}
            className="rounded-lg border border-border bg-background px-2 py-2 text-xs text-foreground outline-none"
          >
            <option value="neon">Neon</option>
            <option value="bold">Bold</option>
            <option value="minimal">Minimal</option>
          </select>
          <button
            type="button"
            onClick={() => void writeScriptWithAi()}
            disabled={aiBusy}
            className="flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 font-mono text-[11px] text-cyan-300 transition-colors hover:bg-cyan-500/20 disabled:opacity-40"
          >
            {aiBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Wand2 className="h-3.5 w-3.5" />
            )}
            {aiBusy ? "WRITING…" : "WRITE SCRIPT WITH GEMINI"}
          </button>
          <button
            type="button"
            onClick={() => {
              setScript(buildLocalScript(topic, style));
              setAiNote("Curated local hook library used — no model call.");
            }}
            className="rounded-lg border border-border px-3 py-2 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            USE LOCAL HOOK LIBRARY
          </button>
        </div>
        {aiNote && <p className="mt-2 text-[11px] text-muted-foreground">{aiNote}</p>}
      </section>

      {script && (
        <>
          <section className="hud-card p-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="hud-label">
                SCRIPT ({script.scenes.length} SCENES · {total.toFixed(1)}s · SOURCE:{" "}
                {script.source})
              </span>
            </div>
            <div className="mt-2 flex flex-col gap-1.5">
              {script.scenes.map((s, i) => (
                <div
                  key={s.id}
                  className="rounded-lg border border-border/60 bg-secondary/20 p-2 text-[11px]"
                >
                  <div className="font-semibold text-foreground">
                    {i + 1}. {s.onScreen}
                  </div>
                  <div className="mt-0.5 text-muted-foreground">🗣 {s.narration}</div>
                  <div className="mt-0.5 font-mono text-[9px] text-muted-foreground/70">
                    {s.seconds}s · {s.style}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="hud-card p-4">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-primary" />
              <span className="hud-label">VIRAL HOOK VARIANTS</span>
            </div>
            <p className="mt-1 text-[10px] text-muted-foreground">
              Curated hook patterns + AI analysis of your topic. Platforms expose no official
              "trending reels" API, so this is never presented as live trend data.
            </p>
            <div className="mt-2 flex flex-col gap-1.5">
              {hookVariants.map((h, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 rounded-lg border border-border/60 bg-secondary/20 p-2"
                >
                  <div className="flex-1">
                    <div className="text-[11px] text-foreground">{fillHook(h.pattern, topic)}</div>
                    <div className="font-mono text-[9px] text-muted-foreground">
                      {h.why} · {h.category}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setScript((prev) => {
                        if (!prev) return prev;
                        const filled = fillHook(h.pattern, topic);
                        const [first, ...rest] = prev.scenes;
                        if (!first) return prev;
                        return {
                          ...prev,
                          hook: filled,
                          scenes: [
                            { ...first, onScreen: filled, narration: filled, hook: filled },
                            ...rest,
                          ],
                        };
                      })
                    }
                    className="rounded border border-border px-2 py-0.5 font-mono text-[9px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  >
                    USE AS HOOK
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="hud-card p-4">
            <span className="hud-label">RENDER · VOICE-OVER · EXPORT</span>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void toggleMic()}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 font-mono text-[11px] transition-colors ${
                  micEnabled
                    ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                    : "border-border text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                {micEnabled ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                {micEnabled ? "MIC LIVE — CLICK TO STOP" : "RECORD MY VOICE-OVER (consent)"}
              </button>
              {renderState === "rendering" ? (
                <span className="flex items-center gap-2 font-mono text-[11px] text-amber-300">
                  <Square className="h-3.5 w-3.5" /> RECORDING {Math.round(progress * 100)}%
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void startRender()}
                  className="flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 font-mono text-[11px] text-cyan-300 transition-colors hover:bg-cyan-500/20 disabled:opacity-40"
                >
                  <Play className="h-3.5 w-3.5" /> RENDER & EXPORT ({total.toFixed(0)}s)
                </button>
              )}
            </div>
            <p className="mt-2 text-[10px] text-muted-foreground">
              ANIS narrates every scene with browser TTS during render/preview. Browsers cannot
              capture TTS audio into the file — tick the mic option to mix your real voice-over in.
            </p>
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="mx-auto mt-3 max-h-[420px] w-auto rounded-xl border border-border/60 bg-black"
            />
            {renderState === "done" && videoUrl && (
              <div className="mt-3 flex flex-col gap-2">
                <p className="flex items-center gap-1.5 text-xs text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Render complete — preview below (
                  {container?.toUpperCase()}).
                </p>
                <video
                  key={videoUrl}
                  src={videoUrl}
                  controls
                  className="mx-auto max-h-[420px] rounded-xl border border-border/60 bg-black"
                />
                <a
                  href={videoUrl}
                  download={fileName}
                  className="mx-auto flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 font-mono text-[11px] text-emerald-300 transition-colors hover:bg-emerald-500/20"
                >
                  <Download className="h-3.5 w-3.5" /> DOWNLOAD {fileName}
                </a>
              </div>
            )}
            {renderState === "error" && (
              <p className="mt-2 text-[11px] text-rose-300">{aiNote || "Render failed."}</p>
            )}
          </section>

          <section className="hud-card p-4">
            <div className="flex items-center gap-2">
              <Instagram className="h-4 w-4 text-primary" />
              <span className="hud-label">PUBLISH TO INSTAGRAM (APPROVAL-GATED)</span>
            </div>
            {!publishPack ? (
              <button
                type="button"
                onClick={() => void prepareCaption()}
                disabled={captionBusy}
                className="mt-2 flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 font-mono text-[11px] text-cyan-300 transition-colors hover:bg-cyan-500/20 disabled:opacity-40"
              >
                {captionBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5" />
                )}
                {captionBusy ? "PREPARING…" : "PREPARE VIRAL CAPTION + HASHTAGS"}
              </button>
            ) : (
              <div className="mt-2">
                <div className="rounded-lg border border-border/60 bg-secondary/20 p-2.5">
                  <div className="whitespace-pre-wrap text-[11px] text-foreground">
                    {publishPack.caption}
                  </div>
                  <div className="mt-1 text-[11px] text-cyan-300">
                    {publishPack.hashtags.join(" ")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openInstagram}
                  className="mt-2 flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 font-mono text-[11px] text-emerald-300 transition-colors hover:bg-emerald-500/20"
                >
                  <Instagram className="h-3.5 w-3.5" /> APPROVE — COPY & OPEN INSTAGRAM
                </button>
                <p className="mt-2 text-[10px] text-muted-foreground">
                  Meta provides no official posting API for personal accounts, so ANIS never
                  auto-posts and never bypasses Instagram's app: it prepares everything, waits for
                  this one approval, then hands off to you.
                </p>
              </div>
            )}
            {publishNote && <p className="mt-2 text-[11px] text-muted-foreground">{publishNote}</p>}
          </section>
        </>
      )}
    </div>
  );
}
