import { useEffect, useRef } from "react";
import type { AnisFaceStyle, AnisMood, CoreStatus } from "@/lib/anis-store";

interface AnisCoreOrbProps {
  status: CoreStatus;
  mood: AnisMood;
  faceStyle: AnisFaceStyle;
  reducedMotion?: boolean;
  liveCaption?: string;
  activeAgent?: string | null;
  onSelectFace: (face: AnisFaceStyle) => void;
  onToggleVoice: () => void;
}

const FACE_OPTIONS: Array<{ id: AnisFaceStyle; label: string }> = [
  { id: "orb", label: "Orb" },
  { id: "wireglobe", label: "Wire Globe" },
  { id: "particle", label: "Particle" },
  { id: "reactor", label: "Reactor" },
  { id: "prism", label: "Prism Halo" },
  { id: "aurora", label: "Aurora Matrix" },
];

function moodPalette(mood: AnisMood): { primary: string; glow: string; speed: number } {
  switch (mood) {
    case "listening":
      return { primary: "34, 211, 238", glow: "103, 232, 249", speed: 0.032 };
    case "thinking":
      return { primary: "139, 92, 246", glow: "167, 139, 250", speed: 0.04 };
    case "speaking":
      return { primary: "56, 189, 248", glow: "125, 211, 252", speed: 0.028 };
    case "happy":
    case "success":
      return { primary: "16, 185, 129", glow: "52, 211, 153", speed: 0.018 };
    case "warning":
      return { primary: "245, 158, 11", glow: "251, 191, 36", speed: 0.024 };
    case "executing":
      return { primary: "168, 85, 247", glow: "34, 211, 238", speed: 0.036 };
    case "paused":
      return { primary: "148, 163, 184", glow: "203, 213, 225", speed: 0.004 };
    case "error":
      return { primary: "239, 68, 68", glow: "248, 113, 113", speed: 0.005 };
    default:
      return { primary: "59, 130, 246", glow: "96, 165, 250", speed: 0.012 };
  }
}

export function AnisCoreOrb({
  status,
  mood,
  faceStyle,
  reducedMotion = false,
  liveCaption,
  activeAgent,
  onSelectFace,
  onToggleVoice,
}: AnisCoreOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ mood, faceStyle, reducedMotion });
  stateRef.current = { mood, faceStyle, reducedMotion };
  const gazeRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const dx = ((e.clientX - (rect.left + rect.width / 2)) / Math.max(rect.width, 1)) * 12;
      const dy = ((e.clientY - (rect.top + rect.height / 2)) / Math.max(rect.height, 1)) * 12;
      gazeRef.current = {
        x: Math.max(-10, Math.min(10, dx)),
        y: Math.max(-10, Math.min(10, dy)),
      };
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    let raf = 0;
    let t = 0;
    const particles = Array.from({ length: 72 }, (_, i) => ({
      angle: (i / 72) * Math.PI * 2,
      radius: 0.35 + ((i * 37) % 100) / 145,
      speed: 0.4 + ((i * 19) % 10) * 0.07,
      size: 1.2 + (i % 3) * 0.8,
    }));

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const size = Math.min(canvas.clientWidth || 340, canvas.clientHeight || 340);
      if (canvas.width !== Math.round(size * dpr) || canvas.height !== Math.round(size * dpr)) {
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      const { mood: curMood, faceStyle: curFace, reducedMotion: rm } = stateRef.current;
      const pal = moodPalette(curMood);
      t += rm ? pal.speed * 0.25 : pal.speed;

      const cx = size / 2 + gazeRef.current.x * 0.35;
      const cy = size / 2 + gazeRef.current.y * 0.35;
      const baseR = size * 0.36;
      const huePrimary = pal.primary;
      const hueGlow = pal.glow;
      const speakingPulse = curMood === "speaking" || curMood === "listening" ? Math.sin(t * 6) * 4.5 : 0;

      // Radial ambient aura
      const aura = ctx.createRadialGradient(cx, cy, baseR * 0.2, cx, cy, baseR * 1.4);
      aura.addColorStop(0, `rgba(${huePrimary}, 0.18)`);
      aura.addColorStop(0.65, `rgba(${huePrimary}, 0.07)`);
      aura.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Outer perimeter tick marks
      const ticks = 56;
      for (let i = 0; i < ticks; i++) {
        const a = (i / ticks) * Math.PI * 2 + t * 0.12;
        const isMajor = i % 4 === 0;
        const r1 = baseR * 1.13;
        const r2 = r1 + (isMajor ? 7 : 3.5);
        ctx.strokeStyle = `rgba(${hueGlow}, ${isMajor ? 0.38 : 0.15})`;
        ctx.lineWidth = isMajor ? 1.2 : 0.8;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();
      }

      if (curFace === "orb") {
        const rings = 20;
        for (let i = 0; i < rings; i++) {
          const phase = (i / rings) * Math.PI * 2;
          const pulse = Math.sin(t * 3 + i * 0.55) * (speakingPulse ? 5.5 : 2.2);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(phase + t * (i % 2 === 0 ? 0.35 : -0.28));
          ctx.strokeStyle = `rgba(${huePrimary}, ${0.1 + (i % 5) * 0.045})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(0, 0, baseR * (0.72 + (i % 6) * 0.046) + pulse, baseR * (0.68 + ((i + 3) % 6) * 0.05), 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      } else if (curFace === "wireglobe") {
        ctx.strokeStyle = `rgba(${hueGlow}, 0.35)`;
        ctx.lineWidth = 1;
        for (let i = -3; i <= 3; i++) {
          const yOff = (i / 4) * baseR;
          const rx = Math.sqrt(Math.max(1, baseR * baseR - yOff * yOff));
          ctx.beginPath();
          ctx.ellipse(cx, cy + yOff, rx, rx * 0.25, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        for (let j = 0; j < 8; j++) {
          const lon = (j / 8) * Math.PI + t * 0.45;
          ctx.beginPath();
          ctx.ellipse(cx, cy, Math.abs(Math.cos(lon)) * baseR + 4, baseR, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (curFace === "particle") {
        for (const p of particles) {
          const a = p.angle + t * p.speed;
          const r = baseR * p.radius + Math.sin(t * 2.5 + p.angle * 3) * (4 + Math.abs(speakingPulse));
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          ctx.fillStyle = `rgba(${hueGlow}, 0.72)`;
          ctx.beginPath();
          ctx.arc(px, py, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (curFace === "reactor") {
        const bands = [0.42, 0.64, 0.84, 1.0];
        bands.forEach((mult, idx) => {
          const segs = 6 + idx * 3;
          for (let s = 0; s < segs; s++) {
            const start = (s / segs) * Math.PI * 2 + t * (idx % 2 === 0 ? 0.5 : -0.4);
            const arcLen = (Math.PI * 2) / segs - 0.16;
            ctx.strokeStyle = `rgba(${idx % 2 === 0 ? hueGlow : huePrimary}, ${0.42 + idx * 0.12})`;
            ctx.lineWidth = idx === 3 ? 3 : 2;
            ctx.beginPath();
            ctx.arc(cx, cy, baseR * mult + speakingPulse * 0.4, start, start + arcLen);
            ctx.stroke();
          }
        });
      } else if (curFace === "prism") {
        for (let layer = 0; layer < 4; layer++) {
          const sides = 6;
          const r = baseR * (0.48 + layer * 0.16) + speakingPulse * 0.5;
          const rot = t * (layer % 2 === 0 ? 0.4 : -0.35) + layer * 0.45;
          ctx.strokeStyle = `rgba(${layer % 2 === 0 ? hueGlow : huePrimary}, ${0.65 - layer * 0.11})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let i = 0; i <= sides; i++) {
            const a = rot + (i / sides) * Math.PI * 2;
            const vx = cx + Math.cos(a) * r;
            const vy = cy + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
          ctx.stroke();
        }
      } else {
        // Aurora Matrix Face
        const cols = 14;
        for (let c = 0; c < cols; c++) {
          const x = cx - baseR * 0.82 + (c / (cols - 1)) * baseR * 1.64;
          const h = baseR * (0.42 + 0.35 * Math.sin(t * 2.2 + c * 0.7)) + Math.abs(speakingPulse) * 2.5;
          const grad = ctx.createLinearGradient(x, cy - h, x, cy + h);
          grad.addColorStop(0, "rgba(0,0,0,0)");
          grad.addColorStop(0.5, `rgba(${c % 2 === 0 ? hueGlow : huePrimary}, 0.72)`);
          grad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.strokeStyle = grad;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(x, cy - h);
          ctx.lineTo(x, cy + h);
          ctx.stroke();
        }
      }

      // Main bright core ring
      ctx.save();
      ctx.shadowColor = `rgba(${hueGlow}, 0.85)`;
      ctx.shadowBlur = 18;
      ctx.strokeStyle = `rgba(${hueGlow}, 0.92)`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR + speakingPulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
      raf = window.requestAnimationFrame(draw);
    };

    raf = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, []);

  const bars = Array.from({ length: 35 }, (_, i) => {
    const dist = Math.abs(i - 17);
    const active = status === "LISTENING" || status === "SPEAKING" || status === "THINKING" || mood === "executing";
    const h = Math.max(3, Math.round((active ? 18 : 11) - dist * (active ? 0.8 : 0.55)));
    return { idx: i, height: h };
  });

  return (
    <div className="flex flex-1 flex-col items-center justify-between py-4">
      <div className="text-center">
        <h1 className="hud-title text-2xl font-bold tracking-[0.38em] text-foreground sm:text-3xl">ANIS 3.0</h1>
        <p className="mt-1 font-mono text-[11px] tracking-[0.24em] text-primary">
          CORE: {status} · MOOD: {mood.toUpperCase()}
          {activeAgent ? ` · AGENT: ${activeAgent.toUpperCase()}` : ""}
        </p>
      </div>

      <button
        type="button"
        onClick={onToggleVoice}
        aria-label={status === "LISTENING" ? "Stop listening" : "Tap the core to talk"}
        className="group relative my-2 flex aspect-square w-full max-w-[320px] cursor-pointer items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <canvas ref={canvasRef} className="h-full w-full transition-transform duration-300 group-hover:scale-[1.02]" />
      </button>

      {liveCaption && (
        <div className="mb-2 max-w-md rounded-md border border-primary/30 bg-secondary/70 px-3 py-1.5 text-center text-xs text-foreground">
          {liveCaption}
        </div>
      )}

      <div className="flex flex-col items-center gap-2.5">
        <div className="flex h-5 items-center gap-[3px]" aria-hidden="true">
          {bars.map((b) => (
            <span
              key={b.idx}
              className={`w-[2px] rounded-full bg-primary/80 transition-all duration-150 ${
                status === "LISTENING" || status === "SPEAKING" ? "animate-pulse" : ""
              }`}
              style={{ height: `${b.height}px` }}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={onToggleVoice}
          className="hud-label cursor-pointer transition-colors hover:text-primary"
        >
          {status === "LISTENING"
            ? "LISTENING… TAP TO STOP"
            : status === "THINKING"
              ? "PROCESSING WITH GEMINI…"
              : status === "SPEAKING"
                ? "SPEAKING… TAP TO INTERRUPT"
                : "TAP THE CORE TO TALK"}
        </button>
        <div className="flex flex-wrap items-center justify-center gap-1 pt-1" role="group" aria-label="ANIS face styles">
          {FACE_OPTIONS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onSelectFace(f.id)}
              className={`rounded-full px-2 py-0.5 font-mono text-[10px] transition-colors ${
                faceStyle === f.id
                  ? "border border-primary/60 bg-primary/20 text-primary"
                  : "border border-border/70 bg-secondary/40 text-muted-foreground hover:text-foreground"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}