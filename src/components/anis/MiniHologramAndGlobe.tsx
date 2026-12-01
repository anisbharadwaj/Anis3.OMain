import { useEffect, useRef } from "react";

export function CoreHologramPreview() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const parts = [
      { x: 0, y: -56, rx: 10, ry: 12, count: 48 },
      { x: 0, y: -28, rx: 19, ry: 15, count: 95 },
      { x: 0, y: -4, rx: 13, ry: 11, count: 52 },
      { x: 0, y: 14, rx: 14, ry: 8, count: 44 },
      { x: -24, y: -22, rx: 7, ry: 14, count: 40 },
      { x: 24, y: -22, rx: 7, ry: 14, count: 40 },
      { x: -27, y: 2, rx: 5.5, ry: 13, count: 34 },
      { x: 27, y: 2, rx: 5.5, ry: 13, count: 34 },
      { x: -9, y: 36, rx: 7, ry: 16, count: 46 },
      { x: 9, y: 36, rx: 7, ry: 16, count: 46 },
      { x: -10, y: 62, rx: 5.5, ry: 15, count: 40 },
      { x: 10, y: 62, rx: 5.5, ry: 15, count: 40 },
    ];

    const pts: Array<{ x: number; y: number; z: number }> = [];
    for (const p of parts) {
      for (let i = 0; i < p.count; i++) {
        const theta = ((i * 2.39996) % (Math.PI * 2));
        const phi = Math.acos(1 - (2 * (i + 0.5)) / p.count);
        pts.push({
          x: p.x + p.rx * Math.sin(phi) * Math.cos(theta),
          y: p.y + p.ry * Math.cos(phi),
          z: p.rx * 0.7 * Math.sin(phi) * Math.sin(theta),
        });
      }
    }

    let raf = 0;
    let angle = 0;
    const draw = () => {
      const w = 180;
      const h = 158;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      angle += 0.012;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      for (const pt of pts) {
        const rx = pt.x * cos - pt.z * sin;
        const rz = pt.x * sin + pt.z * cos;
        const alpha = Math.max(0.2, Math.min(0.95, 0.55 + rz / 42));
        ctx.fillStyle = `rgba(103, 232, 249, ${alpha})`;
        ctx.fillRect(w / 2 + rx, h / 2 + pt.y - 4, 1.4, 1.4);
      }

      // Arc reactor glow
      ctx.strokeStyle = "rgba(125, 211, 252, 0.95)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(w / 2 + Math.sin(angle) * 4, h / 2 - 32, 4.2, 0, Math.PI * 2);
      ctx.stroke();

      raf = window.requestAnimationFrame(draw);
    };

    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={canvasRef} className="mx-auto block h-[150px] w-[176px]" aria-label="Hologram suit preview" />;
}

export function GlobalMonitorGlobe() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dots: Array<{ lat: number; lon: number }> = [];
    for (let lat = -75; lat <= 75; lat += 12) {
      const rad = (lat * Math.PI) / 180;
      const ringCount = Math.max(8, Math.round(30 * Math.cos(rad)));
      for (let i = 0; i < ringCount; i++) {
        dots.push({ lat: rad, lon: (i / ringCount) * Math.PI * 2 });
      }
    }

    let raf = 0;
    let spin = 0;
    const draw = () => {
      const w = 160;
      const h = 112;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      spin += 0.008;
      const r = 46;
      const cx = w / 2;
      const cy = h / 2;

      ctx.strokeStyle = "rgba(56, 189, 248, 0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      for (const d of dots) {
        const lon = d.lon + spin;
        const x = r * Math.cos(d.lat) * Math.sin(lon);
        const y = r * Math.sin(d.lat);
        const z = r * Math.cos(d.lat) * Math.cos(lon);
        if (z > -10) {
          const alpha = Math.max(0.18, (z + r) / (2 * r));
          ctx.fillStyle = `rgba(56, 189, 248, ${alpha * 0.9})`;
          ctx.fillRect(cx + x, cy + y, 1.5, 1.5);
        }
      }

      raf = window.requestAnimationFrame(draw);
    };

    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={canvasRef} className="mx-auto block h-[108px] w-[156px]" aria-label="Global monitor globe" />;
}