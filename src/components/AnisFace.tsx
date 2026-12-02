import { useEffect, useRef } from 'react';
import { faceState, MOOD_COLORS, type Mood } from '@/lib/face';

interface Props {
  mood: Mood;
  className?: string;
}

// Animated holographic ANIS face: glowing core orb, orbiting particles,
// mood ring, eye gaze that follows the cursor, and lip-sync driven by faceState.mouthLevel.
export default function AnisFace({ mood, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const moodRef = useRef<Mood>(mood);
  moodRef.current = mood;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let t = 0;
    let blink = 0;
    let nextBlink = 120;
    const smooth = { core: MOOD_COLORS.idle.core, ring: MOOD_COLORS.idle.ring, glow: MOOD_COLORS.idle.glow, mouth: 0 };

    const hexToRgb = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
    };
    const mix = (a: string, b: string, tt: number) => {
      const A = hexToRgb(a), B = hexToRgb(b);
      return `rgb(${Math.round(A[0] + (B[0] - A[0]) * tt)},${Math.round(A[1] + (B[1] - A[1]) * tt)},${Math.round(A[2] + (B[2] - A[2]) * tt)})`;
    };

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
        canvas.width = Math.max(1, rect.width * dpr);
        canvas.height = Math.max(1, rect.height * dpr);
      }
      const w = canvas.width, h = canvas.height;
      const cx = w / 2, cy = h / 2;
      const R = Math.min(w, h) * 0.32;
      t += faceState.reducedMotion ? 0.002 : 0.016;
      if (faceState.reducedMotion) t = Math.round(t * 100) / 100;

      // smooth palette toward current mood
      const target = MOOD_COLORS[moodRef.current];
      smooth.core = mix(smooth.core.startsWith('#') ? smooth.core : rgbToHex(smooth.core), target.core, 0.06);
      smooth.ring = mix(smooth.ring.startsWith('#') ? smooth.ring : rgbToHex(smooth.ring), target.ring, 0.06);
      // smooth mouth toward audio level
      smooth.mouth += (faceState.mouthLevel - smooth.mouth) * 0.25;

      ctx.clearRect(0, 0, w, h);

      // ambient glow
      const breath = 1 + Math.sin(t * 1.4) * 0.03;
      const g = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 2.1);
      g.addColorStop(0, target.glow);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;

      // orbiting particles
      const count = faceState.reducedMotion ? 24 : 64;
      for (let i = 0; i < count; i++) {
        const a = t * (0.35 + (i % 5) * 0.1) + (i * Math.PI * 2) / count;
        const orbit = R * (1.25 + 0.35 * Math.sin(t * 0.8 + i * 1.7));
        const px = cx + Math.cos(a) * orbit;
        const py = cy + Math.sin(a * 0.9 + i) * orbit * 0.62;
        const size = 1.2 + Math.abs(Math.sin(t * 2 + i)) * 1.8;
        ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(t + i * 0.6));
        ctx.fillStyle = smooth.core;
        ctx.beginPath();
        ctx.arc(px, py, size * dpr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // rotating ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.4);
      ctx.strokeStyle = smooth.ring;
      ctx.lineWidth = 2 * dpr;
      ctx.setLineDash([R * 0.35, R * 0.22]);
      ctx.beginPath();
      ctx.arc(0, 0, R * 1.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.rotate(-t * 0.85);
      ctx.globalAlpha = 0.5;
      ctx.setLineDash([R * 0.08, R * 0.3]);
      ctx.beginPath();
      ctx.arc(0, 0, R * 1.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;

      // core orb
      const coreGrad = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.3, R * 0.1, cx, cy, R * breath);
      coreGrad.addColorStop(0, '#ffffff');
      coreGrad.addColorStop(0.35, smooth.core);
      coreGrad.addColorStop(1, smooth.ring);
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, R * breath, 0, Math.PI * 2);
      ctx.fill();

      // eyes follow gaze
      const gx = faceState.gaze.x * R * 0.16;
      const gy = faceState.gaze.y * R * 0.14;
      const eyeY = cy - R * 0.16 + gy;
      const eyeDX = R * 0.3;

      // blink
      if (blink <= 0 && t * 60 > nextBlink) { blink = 12; nextBlink = t * 60 + 140 + Math.random() * 220; }
      if (blink > 0) blink--;
      const eyeH = blink > 0 ? Math.max(0.08, Math.abs(blink - 6) / 6) : 1;

      const mood = moodRef.current;
      const eyeScaleY = mood === 'happy' || mood === 'success' ? 0.45 : 1;

      ctx.fillStyle = 'rgba(3,12,24,0.85)';
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + sx * eyeDX + gx, eyeY, R * 0.1, R * 0.16 * eyeH * eyeScaleY, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // eye glints
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(cx + sx * eyeDX + gx - R * 0.03, eyeY - R * 0.05, R * 0.025, 0, Math.PI * 2);
        ctx.fill();
      }

      // mouth (lip-sync)
      const speak = mood === 'speaking' || mood === 'happy';
      const open = speak ? smooth.mouth : mood === 'idle' ? 0.06 : 0.04;
      const mw = R * 0.34;
      const mh = R * (0.03 + open * 0.22);
      ctx.fillStyle = 'rgba(3,12,24,0.85)';
      ctx.beginPath();
      ctx.ellipse(cx + gx * 0.6, cy + R * 0.28 + gy * 0.5, mw, Math.max(R * 0.02, mh), 0, 0, Math.PI * 2);
      ctx.fill();
      if (speak && open > 0.15) {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.beginPath();
        ctx.ellipse(cx + gx * 0.6, cy + R * 0.28 + gy * 0.5 + mh * 0.25, mw * 0.55, mh * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // scanning line for thinking
      if (mood === 'thinking' || mood === 'executing') {
        const sy = cy + Math.sin(t * 3) * R * 0.6;
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1.5 * dpr;
        ctx.beginPath();
        ctx.moveTo(cx - R * 0.8, sy);
        ctx.lineTo(cx + R * 0.8, sy);
        ctx.stroke();
      }

      // warning pulse
      if (mood === 'warning' || mood === 'error') {
        ctx.strokeStyle = target.core;
        ctx.globalAlpha = 0.4 + 0.3 * Math.sin(t * 6);
        ctx.lineWidth = 3 * dpr;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 1.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      raf = requestAnimationFrame(draw);
    };

    function rgbToHex(rgb: string): string {
      const m = rgb.match(/\d+/g);
      if (!m) return '#22d3ee';
      return '#' + m.slice(0, 3).map((x) => parseInt(x).toString(16).padStart(2, '0')).join('');
    }

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={canvasRef} className={className} aria-label={`ANIS face, ${mood}`} />;
}
