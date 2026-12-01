import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, CameraOff, Download, RotateCcw, Zap } from "lucide-react";
import { toast } from "sonner";
import { usePwaInstall } from "@/lib/anis-telemetry";

export const Route = createFileRoute("/hologram")({
  head: () => ({
    meta: [
      { title: "ANIS · SUIT — Hand-Tracked Hologram Assembly" },
      {
        name: "description",
        content: "16-part interactive hologram suit with webcam hand tracking, pinch-grab detach, snap-back, charge blast, and 3D rotation.",
      },
      { property: "og:title", content: "ANIS · SUIT — Hand-Tracked Hologram Assembly" },
      {
        property: "og:description",
        content: "16-part interactive hologram suit with webcam hand tracking, pinch-grab detach, snap-back, charge blast, and 3D rotation.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HologramSuitPage,
});

interface SuitPart {
  id: string;
  name: string;
  hx: number;
  hy: number;
  rx: number;
  ry: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  detached: boolean;
  pts: Array<{ lx: number; ly: number; lz: number }>;
}

function createSuitParts(): SuitPart[] {
  const specs = [
    { id: "head", name: "Helmet", hx: 0, hy: -215, rx: 32, ry: 40, count: 160 },
    { id: "chest", name: "Chest Core", hx: 0, hy: -120, rx: 64, ry: 52, count: 290 },
    { id: "abs", name: "Abdomen", hx: 0, hy: -44, rx: 46, ry: 34, count: 170 },
    { id: "pelvis", name: "Pelvis", hx: 0, hy: 14, rx: 50, ry: 26, count: 150 },
    { id: "l_shoulder", name: "Left Shoulder", hx: -84, hy: -135, rx: 24, ry: 28, count: 105 },
    { id: "r_shoulder", name: "Right Shoulder", hx: 84, hy: -135, rx: 24, ry: 28, count: 105 },
    { id: "l_upper_arm", name: "Left Bicep", hx: -96, hy: -82, rx: 22, ry: 40, count: 120 },
    { id: "r_upper_arm", name: "Right Bicep", hx: 96, hy: -82, rx: 22, ry: 40, count: 120 },
    { id: "l_forearm", name: "Left Forearm", hx: -108, hy: -10, rx: 19, ry: 40, count: 115 },
    { id: "r_forearm", name: "Right Forearm", hx: 108, hy: -10, rx: 19, ry: 40, count: 115 },
    { id: "l_hand", name: "Left Gauntlet", hx: -112, hy: 48, rx: 17, ry: 20, count: 80 },
    { id: "r_hand", name: "Right Gauntlet", hx: 112, hy: 48, rx: 17, ry: 20, count: 80 },
    { id: "l_thigh", name: "Left Thigh", hx: -34, hy: 96, rx: 26, ry: 56, count: 155 },
    { id: "r_thigh", name: "Right Thigh", hx: 34, hy: 96, rx: 26, ry: 56, count: 155 },
    { id: "l_shin", name: "Left Shin", hx: -36, hy: 198, rx: 21, ry: 52, count: 140 },
    { id: "r_shin", name: "Right Shin", hx: 36, hy: 198, rx: 21, ry: 52, count: 140 },
  ];

  return specs.map((s) => {
    const pts: Array<{ lx: number; ly: number; lz: number }> = [];
    for (let i = 0; i < s.count; i++) {
      const theta = (i * 2.39996) % (Math.PI * 2);
      const phi = Math.acos(1 - (2 * (i + 0.5)) / s.count);
      pts.push({
        lx: s.rx * Math.sin(phi) * Math.cos(theta),
        ly: s.ry * Math.cos(phi),
        lz: s.rx * 0.72 * Math.sin(phi) * Math.sin(theta),
      });
    }
    return { ...s, x: s.hx, y: s.hy, vx: 0, vy: 0, detached: false, pts };
  });
}

function HologramSuitPage() {
  const pwa = usePwaInstall();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const partsRef = useRef<SuitPart[] | null>(null);
  const rotRef = useRef(0);
  const chargeRef = useRef(0);
  const dragRef = useRef<{ partId: string | null; bgDrag: boolean; lastX: number }>({
    partId: null,
    bgDrag: false,
    lastX: 0,
  });

  const [cameraOn, setCameraOn] = useState(false);
  const [handsCount, setHandsCount] = useState(0);
  const [fingersCount, setFingersCount] = useState(0);
  const [detachedCount, setDetachedCount] = useState(0);
  const [statusText, setStatusText] = useState("Press Start camera — or drag any suit part with your mouse");

  const syncDetached = () => {
    const parts = partsRef.current;
    if (!parts) return;
    setDetachedCount(parts.filter((p) => p.detached).length);
  };

  const triggerBlast = () => {
    const parts = partsRef.current;
    if (!parts) return;
    for (const p of parts) {
      const angle = Math.atan2(p.y, p.x || 1);
      p.vx = Math.cos(angle) * (6 + Math.abs(p.hx) * 0.04);
      p.vy = Math.sin(angle) * (6 + Math.abs(p.hy) * 0.03);
      p.detached = true;
    }
    chargeRef.current = 0;
    syncDetached();
    setStatusText("Repulsor blast — parts scattered");
  };

  const reassembleSuit = () => {
    const parts = partsRef.current;
    if (!parts) return;
    for (const p of parts) {
      p.x = p.hx;
      p.y = p.hy;
      p.vx = 0;
      p.vy = 0;
      p.detached = false;
    }
    syncDetached();
    setStatusText("All 16 parts snapped back to suit");
  };

  useEffect(() => {
    partsRef.current = createSuitParts();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2 + 12;
      const scale = Math.min(1.15, Math.min(w, h) / 680);
      const cos = Math.cos(rotRef.current);
      const sin = Math.sin(rotRef.current);
      const parts = partsRef.current ?? [];

      for (const p of parts) {
        if (Math.abs(p.vx) > 0.05 || Math.abs(p.vy) > 0.05) {
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= 0.93;
          p.vy *= 0.93;
        }
        const px = cx + p.x * scale;
        const py = cy + p.y * scale;
        for (const pt of p.pts) {
          const rx = pt.lx * cos - pt.lz * sin;
          const rz = pt.lx * sin + pt.lz * cos;
          const alpha = Math.max(0.22, Math.min(0.95, 0.56 + rz / 75));
          ctx.fillStyle = p.detached ? `rgba(56, 189, 248, ${alpha})` : `rgba(125, 211, 252, ${alpha * 0.85})`;
          ctx.fillRect(px + rx * scale, py + pt.ly * scale, 1.8, 1.8);
        }
      }

      // Glowing chest arc reactor
      const chest = parts.find((p) => p.id === "chest");
      if (chest) {
        const ax = cx + (chest.x + Math.sin(rotRef.current) * 14) * scale;
        const ay = cy + (chest.y - 4) * scale;
        const r = (15 + chargeRef.current * 14) * scale;
        ctx.save();
        ctx.shadowColor = "rgba(56, 189, 248, 0.95)";
        ctx.shadowBlur = 18 + chargeRef.current * 24;
        ctx.strokeStyle = "rgba(186, 230, 253, 0.96)";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(ax, ay, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      raf = window.requestAnimationFrame(draw);
    };

    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!cameraOn) {
      setHandsCount(0);
      setFingersCount(0);
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;
    let raf = 0;
    const grabbed = new Map<number, string>();
    let prevRotX: number | null = null;
    let fistStart = 0;

    const startCam = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: 480, height: 360 } });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setStatusText("Camera active — pinch to grab parts, fist to charge, open palm to rotate");
        const vision = await import("@mediapipe/tasks-vision");
        const fileset = await vision.FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm",
        );
        const landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
          },
          runningMode: "VIDEO",
          numHands: 2,
        });

        const loop = () => {
          if (cancelled) return;
          const video = videoRef.current;
          const parts = partsRef.current;
          if (video && parts && video.readyState >= 2) {
            const res = landmarker.detectForVideo(video, performance.now());
            const hands = res.landmarks ?? [];
            setHandsCount(hands.length);

            let totalFingers = 0;
            const scale = Math.min(1.15, Math.min(window.innerWidth, window.innerHeight) / 680);
            const cx = window.innerWidth / 2;
            const cy = window.innerHeight / 2 + 12;

            hands.forEach((lm, hi) => {
              const tips = [8, 12, 16, 20];
              const pips = [6, 10, 14, 18];
              const ext = tips.filter((t, i) => (lm[t]?.y ?? 1) < (lm[pips[i] ?? 0]?.y ?? 0)).length;
              totalFingers += ext;
              const thumb = lm[4];
              const idx = lm[8];
              const pinch = thumb && idx ? Math.hypot(thumb.x - idx.x, thumb.y - idx.y) < 0.065 : false;

              if (pinch && idx) {
                const sx = ((1 - idx.x) * window.innerWidth - cx) / scale;
                const sy = (idx.y * window.innerHeight - cy) / scale;
                let targetId = grabbed.get(hi);
                if (!targetId) {
                  const hit = parts.find((p) => Math.hypot(p.x - sx, p.y - sy) < Math.max(p.rx, p.ry) + 28);
                  if (hit) {
                    targetId = hit.id;
                    grabbed.set(hi, hit.id);
                  }
                }
                const part = parts.find((p) => p.id === targetId);
                if (part) {
                  part.x = sx;
                  part.y = sy;
                  part.detached = Math.hypot(part.x - part.hx, part.y - part.hy) > 26;
                  syncDetached();
                }
              } else if (grabbed.has(hi)) {
                const part = parts.find((p) => p.id === grabbed.get(hi));
                if (part && Math.hypot(part.x - part.hx, part.y - part.hy) < 55) {
                  part.x = part.hx;
                  part.y = part.hy;
                  part.detached = false;
                  syncDetached();
                }
                grabbed.delete(hi);
              }

              if (hands.length === 1 && ext === 0) {
                if (!fistStart) fistStart = performance.now();
                chargeRef.current = Math.min(1, (performance.now() - fistStart) / 900);
              } else if (fistStart > 0 && ext >= 4 && chargeRef.current > 0.65) {
                fistStart = 0;
                triggerBlast();
              } else if (hands.length === 1 && ext >= 4 && lm[0]) {
                fistStart = 0;
                chargeRef.current = Math.max(0, chargeRef.current - 0.06);
                if (prevRotX !== null) rotRef.current += (lm[0].x - prevRotX) * 5;
                prevRotX = lm[0].x;
              } else {
                prevRotX = null;
              }
            });
            setFingersCount(totalFingers);
          }
          raf = window.requestAnimationFrame(loop);
        };
        raf = window.requestAnimationFrame(loop);
      } catch {
        toast.error("Camera permission denied or unavailable.");
        setCameraOn(false);
      }
    };

    void startCam();
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [cameraOn]);

  const toSuitCoords = (clientX: number, clientY: number) => {
    const scale = Math.min(1.15, Math.min(window.innerWidth, window.innerHeight) / 680);
    return {
      sx: (clientX - window.innerWidth / 2) / scale,
      sy: (clientY - (window.innerHeight / 2 + 12)) / scale,
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const parts = partsRef.current;
    if (!parts) return;
    const { sx, sy } = toSuitCoords(e.clientX, e.clientY);
    const hit = parts.find((p) => Math.hypot(p.x - sx, p.y - sy) < Math.max(p.rx, p.ry) + 14);
    if (hit) {
      dragRef.current = { partId: hit.id, bgDrag: false, lastX: e.clientX };
      setStatusText(`Grabbed ${hit.name}`);
    } else {
      dragRef.current = { partId: null, bgDrag: true, lastX: e.clientX };
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    const parts = partsRef.current;
    if (!parts) return;
    if (d.partId) {
      const part = parts.find((p) => p.id === d.partId);
      if (!part) return;
      const { sx, sy } = toSuitCoords(e.clientX, e.clientY);
      part.x = sx;
      part.y = sy;
      part.detached = Math.hypot(part.x - part.hx, part.y - part.hy) > 24;
      syncDetached();
    } else if (d.bgDrag) {
      rotRef.current += (e.clientX - d.lastX) * 0.01;
      d.lastX = e.clientX;
    }
  };

  const onPointerUp = () => {
    const d = dragRef.current;
    const parts = partsRef.current;
    if (d.partId && parts) {
      const part = parts.find((p) => p.id === d.partId);
      if (part && Math.hypot(part.x - part.hx, part.y - part.hy) < 55) {
        part.x = part.hx;
        part.y = part.hy;
        part.detached = false;
        syncDetached();
        setStatusText(`${part.name} snapped back`);
      }
    }
    dragRef.current = { partId: null, bgDrag: false, lastX: 0 };
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-background">
      <video ref={videoRef} playsInline muted className="hidden" />
      <canvas
        ref={canvasRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        className="block h-full w-full cursor-grab active:cursor-grabbing"
      />

      <div className="pointer-events-none fixed inset-x-0 top-0 flex flex-wrap items-start justify-between gap-3 p-5">
        <div className="pointer-events-auto">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 font-mono text-xs tracking-[0.18em] text-muted-foreground transition-colors hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>BACK TO ANIS</span>
          </Link>
          <h1 className="hud-title mt-2 text-lg font-bold text-foreground sm:text-xl">ANIS · SUIT</h1>
          <p className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground">
            HAND-TRACKED HOLOGRAM ASSEMBLY
          </p>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={triggerBlast}
            className="flex items-center gap-1.5 rounded-md border border-border bg-card/80 px-3 py-1.5 text-xs text-foreground transition-colors hover:border-primary hover:text-primary"
          >
            <Zap className="h-3.5 w-3.5 text-primary" />
            <span>Blast</span>
          </button>
          {detachedCount > 0 && (
            <button
              type="button"
              onClick={reassembleSuit}
              className="flex items-center gap-1.5 rounded-md border border-border bg-card/80 px-3 py-1.5 text-xs text-foreground transition-colors hover:border-primary hover:text-primary"
            >
              <RotateCcw className="h-3.5 w-3.5 text-primary" />
              <span>Reassemble</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void pwa.triggerInstall()}
            className="hud-glow-btn flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Install</span>
          </button>
          <button
            type="button"
            onClick={() => setCameraOn((v) => !v)}
            className="flex items-center gap-1.5 rounded-md border border-primary/50 bg-accent/60 px-3.5 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            {cameraOn ? <CameraOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
            <span>{cameraOn ? "Stop camera" : "Start camera"}</span>
          </button>
        </div>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 p-5 font-mono text-[11px]">
        <div className="space-y-1">
          <div className="flex w-44 justify-between">
            <span className="text-muted-foreground">HANDS</span>
            <span className="text-foreground">{handsCount}</span>
          </div>
          <div className="flex w-44 justify-between">
            <span className="text-muted-foreground">FINGERS</span>
            <span className="text-foreground">{fingersCount}</span>
          </div>
          <div className="flex w-44 justify-between">
            <span className="text-muted-foreground">TOTAL PARTS</span>
            <span className="text-foreground">16</span>
          </div>
          <div className="flex w-44 justify-between">
            <span className="text-muted-foreground">PARTS DETACHED</span>
            <span className="text-primary">{detachedCount}</span>
          </div>
          <div className="pt-2 text-primary">{statusText}</div>
        </div>

        <div className="max-w-md space-y-1 text-right text-[11px] text-muted-foreground">
          <p>
            <strong className="text-foreground">Thumb + index touch</strong> — grab a suit part, move to detach
          </p>
          <p>
            <strong className="text-foreground">Both hands</strong> — grab two parts at once
          </p>
          <p>
            <strong className="text-foreground">Release near suit</strong> — part snaps back
          </p>
          <p>
            <strong className="text-foreground">Fist + hold</strong> — charge, open hand to blast
          </p>
          <p>
            <strong className="text-foreground">One open hand sideways</strong> — rotate
          </p>
        </div>
      </div>
    </div>
  );
}