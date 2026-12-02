import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, CheckCircle2, Hand, Shield } from "lucide-react";

interface GestureControlPanelProps {
  active: boolean;
  pinchSensitivity: number;
  onPinchSensitivityChange: (val: number) => void;
  onToggleActive: (next: boolean) => void;
  onSwipeMode: (dir: "prev" | "next") => void;
  onLogAction: (text: string) => void;
}

const GESTURE_CARDS = [
  { name: "Open palm", detail: "All fingers open, hold → Arms the ANIS pointer" },
  { name: "Index pointing", detail: "Only index finger up → Moves the ANIS pointer" },
  { name: "Pinch", detail: "Thumb touches index, release → Click" },
  { name: "Double pinch", detail: "Two pinches quickly → Double-click" },
  { name: "Pinch and hold", detail: "Pinch, move, release → Drag" },
  { name: "V sign", detail: "Index + middle spread → Right-click (context)" },
  { name: "Two-finger move", detail: "Index + middle together, move up/down → Scroll the page" },
  { name: "Swipe left", detail: "Open hand moves left fast → Previous mode" },
  { name: "Swipe right", detail: "Open hand moves right fast → Next mode" },
  { name: "Closed fist", detail: "All fingers closed → Pause gesture input" },
];

interface Landmark {
  x: number;
  y: number;
  z: number;
}

function classifyHand(lm: Landmark[], pinchThreshold: number): string {
  const tipIds = [8, 12, 16, 20];
  const pipIds = [6, 10, 14, 18];
  const extended = tipIds.map((tip, idx) => (lm[tip]?.y ?? 1) < (lm[pipIds[idx] ?? 0]?.y ?? 0));
  const thumb = lm[4];
  const indexTip = lm[8];
  const middleTip = lm[12];
  const pinchDist =
    thumb && indexTip ? Math.hypot(thumb.x - indexTip.x, thumb.y - indexTip.y) : 1;

  if (pinchDist < pinchThreshold) return "Pinch";
  const count = extended.filter(Boolean).length;
  if (count === 0) return "Closed fist";
  if (count === 4) return "Open palm";
  if (extended[0] && !extended[1] && !extended[2] && !extended[3]) return "Index pointing";
  if (extended[0] && extended[1] && !extended[2] && !extended[3]) {
    const spread = indexTip && middleTip ? Math.hypot(indexTip.x - middleTip.x, indexTip.y - middleTip.y) : 0;
    return spread > 0.08 ? "V sign" : "Two-finger move";
  }
  return "Tracking";
}

export function GestureControlPanel({
  active,
  pinchSensitivity,
  onPinchSensitivityChange,
  onToggleActive,
  onSwipeMode,
  onLogAction,
}: GestureControlPanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [gesture, setGesture] = useState("—");
  const [armed, setArmed] = useState(false);
  const [lastAction, setLastAction] = useState("None yet");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  });

  const sensitivityRef = useRef(pinchSensitivity);
  sensitivityRef.current = pinchSensitivity;

  useEffect(() => {
    if (!active) {
      setGesture("—");
      setArmed(false);
      setPointer((p) => ({ ...p, visible: false }));
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;
    let raf = 0;
    let prevWristX: number | null = null;
    let prevPinchTime = 0;
    let wasPinching = false;
    let swipeCooldown = 0;
    let localArmed = false;
    let prevTwoFingerY: number | null = null;

    const start = async () => {
      setErrorMsg(null);
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 } });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        onLogAction("Gesture camera started");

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
          numHands: 1,
        });

        const loop = () => {
          if (cancelled) return;
          const video = videoRef.current;
          if (video && video.readyState >= 2) {
            const now = performance.now();
            const res = landmarker.detectForVideo(video, now);
            const hand = res.landmarks?.[0] as Landmark[] | undefined;
            if (hand && hand.length >= 21) {
              const threshold = 0.03 + sensitivityRef.current * 0.06;
              const g = classifyHand(hand, threshold);
              setGesture(g);
              const idx = hand[8];
              const wrist = hand[0];
              if (idx) {
                const px = (1 - idx.x) * window.innerWidth;
                const py = idx.y * window.innerHeight;
                setPointer({ x: px, y: py, visible: localArmed });

                if (g === "Open palm") {
                  if (!localArmed) {
                    localArmed = true;
                    setArmed(true);
                    setLastAction("Pointer armed");
                  }
                  if (wrist && prevWristX !== null && now > swipeCooldown) {
                    const dx = wrist.x - prevWristX;
                    if (dx > 0.14) {
                      swipeCooldown = now + 900;
                      setLastAction("Swipe left → prev mode");
                      onSwipeMode("prev");
                    } else if (dx < -0.14) {
                      swipeCooldown = now + 900;
                      setLastAction("Swipe right → next mode");
                      onSwipeMode("next");
                    }
                  }
                  prevWristX = wrist?.x ?? null;
                } else {
                  prevWristX = null;
                }

                if (g === "Closed fist" && localArmed) {
                  localArmed = false;
                  setArmed(false);
                  setLastAction("Paused (fist)");
                }

                if (localArmed && g === "Pinch" && !wasPinching) {
                  const el = document.elementFromPoint(px, py) as HTMLElement | null;
                  if (now - prevPinchTime < 450) {
                    setLastAction("Double pinch");
                    el?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
                  } else {
                    setLastAction("Pinch click");
                    el?.click();
                  }
                  prevPinchTime = now;
                }
                wasPinching = g === "Pinch";

                if (localArmed && g === "Two-finger move") {
                  if (prevTwoFingerY !== null) {
                    window.scrollBy({ top: (idx.y - prevTwoFingerY) * 900 });
                    setLastAction("Scrolling");
                  }
                  prevTwoFingerY = idx.y;
                } else {
                  prevTwoFingerY = null;
                }
              }
            } else {
              setGesture("—");
            }
          }
          raf = window.requestAnimationFrame(loop);
        };
        raf = window.requestAnimationFrame(loop);
      } catch {
        setErrorMsg("Camera permission denied or unavailable on this device.");
        onToggleActive(false);
      }
    };

    void start();

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [active, onLogAction, onSwipeMode, onToggleActive]);

  return (
    <>
      {pointer.visible && (
        <div
          className="pointer-events-none fixed z-50 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-primary/30 shadow-[0_0_16px_var(--primary)]"
          style={{ left: `${pointer.x}px`, top: `${pointer.y}px` }}
        />
      )}
      <section className="hud-card flex flex-1 flex-col gap-3 p-3.5">
        <div className="flex items-center gap-2">
          <Hand className="h-4 w-4 text-primary" />
          <span className="hud-label">GESTURE CONTROL</span>
        </div>

        <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-md border border-border bg-background/80">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`h-full w-full -scale-x-100 object-cover ${active ? "block" : "hidden"}`}
          />
          {!active && (
            <div className="flex flex-col items-center gap-1.5 text-muted-foreground">
              <CameraOff className="h-6 w-6 opacity-60" />
              <span className="hud-label text-[10px]">CAMERA IS OFF</span>
            </div>
          )}
        </div>

        {errorMsg && <p className="text-[11px] text-destructive">{errorMsg}</p>}

        <button
          type="button"
          onClick={() => onToggleActive(!active)}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-primary/50 bg-accent/60 py-2 text-xs font-medium text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
        >
          {active ? <CameraOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
          <span>{active ? "Stop gestures" : "Start gestures"}</span>
        </button>

        <div className="grid grid-cols-3 gap-1.5 font-mono">
          <div className="rounded border border-border bg-secondary/40 p-2">
            <div className="text-[9px] text-muted-foreground">GESTURE</div>
            <div className="mt-0.5 truncate text-xs text-primary">{gesture}</div>
          </div>
          <div className="rounded border border-border bg-secondary/40 p-2">
            <div className="text-[9px] text-muted-foreground">POINTER</div>
            <div className={`mt-0.5 text-xs ${armed ? "text-[var(--hud-online)]" : "text-foreground"}`}>
              {armed ? "ARMED" : "PAUSED"}
            </div>
          </div>
          <div className="rounded border border-border bg-secondary/40 p-2">
            <div className="text-[9px] text-muted-foreground">LAST ACTION</div>
            <div className="mt-0.5 truncate text-[11px] text-foreground">{lastAction}</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="pinch-sensitivity" className="shrink-0 text-xs text-muted-foreground">
            Pinch sensitivity
          </label>
          <input
            id="pinch-sensitivity"
            type="range"
            min={0.2}
            max={0.95}
            step={0.05}
            value={pinchSensitivity}
            onChange={(e) => onPinchSensitivityChange(Number(e.target.value))}
            className="w-full accent-primary"
          />
        </div>

        <div className="hud-scroll max-h-44 space-y-1.5 overflow-y-auto pr-1">
          <div className="hud-label text-[10px]">TEST CARD · 10 GESTURES</div>
          {GESTURE_CARDS.map((item) => (
            <div key={item.name} className="flex items-start gap-2 text-[11px] leading-snug">
              <CheckCircle2
                className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                  gesture === item.name ? "text-[var(--hud-online)]" : "text-muted-foreground/70"
                }`}
              />
              <span>
                <strong className="font-medium text-foreground">{item.name}</strong> —{" "}
                <span className="text-muted-foreground">{item.detail}</span>
              </span>
            </div>
          ))}
        </div>

        <div className="flex items-start gap-2 border-t border-border pt-2 text-[10px] leading-relaxed text-muted-foreground">
          <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          <span>
            Hand tracking runs on this computer; video is never uploaded. Gestures control the ANIS window only. Hold an
            open palm to arm, make a fist to pause.
          </span>
        </div>
      </section>
    </>
  );
}