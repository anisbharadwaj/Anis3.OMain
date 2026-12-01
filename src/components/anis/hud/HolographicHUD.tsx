import { useEffect, useRef } from "react";
import type { AnisSettings } from "@/lib/anis-store";

interface HolographicHUDProps {
  open: boolean;
  settings: AnisSettings;
  status: string;
  speaking: boolean;
  listening: boolean;
  activeTasks: number;
  cpuLike: number;
  onToggle: () => void;
  onSettingsChange: (patch: Partial<AnisSettings>) => void;
}

const QUALITY_SCALE: Record<AnisSettings["hudQuality"], number> = {
  low: 0.5,
  balanced: 0.75,
  high: 1,
  cinematic: 1,
};

/**
 * Original holographic HUD — an original sci-fi design (no copyrighted
 * artwork). Canvas-rendered: rings, arcs, waveform, particles. Respects
 * reduced-motion and quality tiers to protect chat performance.
 */
export function HolographicHUD({
  open,
  settings,
  status,
  speaking,
  listening,
  activeTasks,
  cpuLike,
  onToggle,
  onSettingsChange,
}: HolographicHUDProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number>(0);
  const frameRef = useRef(0);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = settings.reducedMotion;
    const scale =
      settings.hudQuality === "low" ? 0.5 : settings.hudQuality === "balanced" ? 0.75 : 1;
    const particles = Math.round(
      40 * settings.hudParticleDensity * (settings.hudQuality === "cinematic" ? 1.6 : 1) * scale,
    );

    const render = () => {
      frameRef.current += reduced ? 1 : 2;
      const t = frameRef.current / 60;
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      ctx.clearRect(0, 0, w, h);

      const face = settings.hudFaceColor;
      const eye = settings.hudEyeColor;

      // Outer scanning rings
      for (let i = 0; i < 3; i++) {
        const r = 60 + i * 26 + (reduced ? 0 : Math.sin(t + i) * 4);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = `${face}${i === 0 ? "55" : "33"}`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Rotating data arcs
      for (let i = 0; i < 4; i++) {
        const start = (i * Math.PI) / 2 + (reduced ? i : t * (0.4 + i * 0.12));
        ctx.beginPath();
        ctx.arc(cx, cy, 118, start, start + Math.PI / 3);
        ctx.strokeStyle = i % 2 === 0 ? `${eye}66` : `${face}66`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Central face core
      const pulse = speaking
        ? 1 + Math.sin(t * 6) * 0.06
        : listening
          ? 1 + Math.sin(t * 3) * 0.03
          : 1;
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46 * pulse);
      grad.addColorStop(0, face);
      grad.addColorStop(1, "rgba(20,20,30,0)");
      ctx.beginPath();
      ctx.arc(cx, cy, 46 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Eyes
      ctx.fillStyle = eye;
      ctx.fillRect(cx - 22, cy - 10, 12, 4);
      ctx.fillRect(cx + 10, cy - 10, 12, 4);

      // Voice waveform
      ctx.beginPath();
      const amp = speaking ? 22 : listening ? 10 : 4;
      for (let x = 0; x <= 160; x += 4) {
        const y = cy + 78 + Math.sin(x / 10 + t * 8) * amp * Math.sin(x / 40);
        if (x === 0) ctx.moveTo(cx - 80 + x, y);
        else ctx.lineTo(cx - 80 + x, y);
      }
      ctx.strokeStyle = `${eye}aa`;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Particles
      ctx.fillStyle = `${eye}88`;
      for (let i = 0; i < particles; i++) {
        const a = (i / particles) * Math.PI * 2 + t * 0.3;
        const r = 130 + ((i * 37 + frameRef.current * (reduced ? 0 : 1)) % 40);
        ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9, 2, 2);
      }

      // Floating status text
      ctx.font = "11px monospace";
      ctx.fillStyle = `${eye}cc`;
      ctx.fillText(`STATUS ${status.toUpperCase()}`, cx - 60, cy - 130);
      ctx.fillText(`TASKS ${activeTasks}`, cx - 60, cy + 122);
      ctx.fillText(`LOAD ${cpuLike}%`, cx - 60, cy + 136);

      rafRef.current = requestAnimationFrame(render);
    };
    render();
    return () => cancelAnimationFrame(rafRef.current);
  }, [open, settings, status, speaking, listening, activeTasks, cpuLike]);

  if (!open) {
    return (
      <button
        onClick={onToggle}
        className="fixed bottom-24 z-50 rounded-full border border-cyan-400/40 bg-violet-900/40 px-3 py-2 text-xs text-cyan-200 backdrop-blur transition hover:bg-violet-800/60"
        style={settings.hudSide === "right" ? { right: 12 } : { left: 12 }}
        aria-label="Activate holographic HUD"
      >
        ◈ HUD
      </button>
    );
  }

  return (
    <aside
      className="fixed bottom-20 z-50 overflow-hidden rounded-2xl border border-cyan-400/30 bg-slate-950/60 shadow-[0_0_40px_rgba(124,92,255,0.35)] backdrop-blur-xl transition-all"
      style={{
        width: settings.hudWidth,
        height: settings.hudWidth,
        ...(settings.hudSide === "right" ? { right: 12 } : { left: 12 }),
      }}
      role="complementary"
      aria-label="ANIS holographic HUD"
    >
      <div className="flex items-center justify-between border-b border-cyan-400/20 px-3 py-1.5 text-[10px] uppercase tracking-widest text-cyan-300/80">
        <span>ANIS · Holographic HUD</span>
        <div className="flex gap-2">
          <button
            onClick={() =>
              onSettingsChange({ hudSide: settings.hudSide === "right" ? "left" : "right" })
            }
            className="hover:text-white"
            aria-label="Move panel"
          >
            ⇄
          </button>
          <button
            onClick={() =>
              onSettingsChange({ hudWidth: Math.max(240, Math.min(480, settings.hudWidth + 40)) })
            }
            className="hover:text-white"
            aria-label="Widen panel"
          >
            ＋
          </button>
          <button
            onClick={() => onSettingsChange({ hudWidth: Math.max(240, settings.hudWidth - 40) })}
            className="hover:text-white"
            aria-label="Shrink panel"
          >
            －
          </button>
          <button onClick={onToggle} className="hover:text-white" aria-label="Hide holographic HUD">
            ✕
          </button>
        </div>
      </div>
      <canvas
        ref={canvasRef}
        width={settings.hudWidth}
        height={settings.hudWidth - 28}
        className="block"
        style={{ opacity: 0.6 + settings.hudGlow * 0.4 }}
      />
    </aside>
  );
}
