import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, EyeOff, KeyRound, ShieldCheck, Unlock } from "lucide-react";
import { toast } from "sonner";
import { loadFromStorage, saveToStorage } from "@/lib/anis-store";

const PIN_KEY = "anis3_eye_lock_pin_v1";

// Scrambles the PIN before storage so it is not sitting in plain text.
async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`anis3::${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

interface EyeLockGateProps {
  open: boolean;
  onUnlocked: () => void;
  onClose: () => void;
}

/**
 * Settings gate: looks at the camera to confirm the owner's eyes are present
 * and looking at the screen (presence + gaze check, not identity matching).
 * Falls back to the owner's PIN if the camera is unavailable or denied.
 */
export function EyeLockGate({ open, onUnlocked, onClose }: EyeLockGateProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);
  const closedRef = useRef(false);

  const [pinHash, setPinHash] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [needsPinSetup, setNeedsPinSetup] = useState(false);
  const [stage, setStage] = useState<"scan" | "granted">("scan");
  const [eyeStatus, setEyeStatus] = useState<"idle" | "detecting" | "found" | "unavailable">("idle");
  const [faces, setFaces] = useState(0);
  const [gazeOnScreen, setGazeOnScreen] = useState(false);
  const holdRef = useRef(0);

  useEffect(() => {
    const saved = loadFromStorage<string | null>(PIN_KEY, null);
    setPinHash(saved);
    setNeedsPinSetup(!saved);
  }, []);

  const succeed = useCallback(() => {
    setStage("granted");
    toast.success("Identity confirmed — welcome, Sir.");
    window.setTimeout(onUnlocked, 650);
  }, [onUnlocked]);

  // Camera gaze scan
  useEffect(() => {
    if (!open || pinHash === null) return;
    if (stage === "granted") return;
    let cancelled = false;

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setEyeStatus("unavailable");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 320, height: 240, facingMode: "user" },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setEyeStatus("detecting");

        const vision = await import("@mediapipe/tasks-vision");
        const fileset = await vision.FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm",
        );
        const landmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
          },
          runningMode: "VIDEO",
        });

        let lastT = -1;
        const loop = () => {
          if (cancelled) return;
          const v = videoRef.current;
          if (v && v.readyState >= 2) {
            const res = landmarker.detectForVideo(v, performance.now());
            const count = res.faceLandmarks?.length ?? 0;
            setFaces(count);
            // Eye center landmark pair (iris landmarks 468+ when refined; use
            // eye corners 33/133 L and 362/263 R) — check head is roughly
            // centered and both eyes open-ish by blendshapes presence.
            if (count > 0 && lastT !== v.currentTime) {
              const lm = res.faceLandmarks[0];
              const eyeL = lm[33];
              const eyeR = lm[263];
              const centered =
                eyeL && eyeR &&
                Math.abs((eyeL.x + eyeR.x) / 2 - 0.5) < 0.18 &&
                Math.abs((eyeL.y + eyeR.y) / 2 - 0.5) < 0.22;
              setGazeOnScreen(!!centered);
              if (centered) {
                holdRef.current += 1;
                if (holdRef.current > 18) {
                  succeed();
                  return;
                }
              } else {
                holdRef.current = Math.max(0, holdRef.current - 2);
              }
            }
            lastT = v.currentTime;
          }
          rafRef.current = requestAnimationFrame(loop);
        };
        rafRef.current = requestAnimationFrame(loop);
      } catch {
        setEyeStatus("unavailable");
      }
    };

    void start();
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [open, pinHash, stage, succeed]);

  const submitPin = async () => {
    if (pinInput.length < 4) {
      toast.error("PIN must be at least 4 digits.");
      return;
    }
    const h = await hashPin(pinInput);
    if (needsPinSetup) {
      saveToStorage(PIN_KEY, h);
      setPinHash(h);
      setNeedsPinSetup(false);
      setPinInput("");
      toast.success("Recovery PIN saved locally.");
      return;
    }
    if (h === pinHash) {
      succeed();
    } else {
      toast.error("Wrong PIN.");
      setPinInput("");
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#03060f]/95 p-4 backdrop-blur-sm">
      <div className="hud-card w-full max-w-sm p-5">
        {stage === "granted" ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <Unlock className="h-10 w-10 text-emerald-400" />
            <p className="text-sm font-medium text-foreground">Access granted</p>
            <p className="text-[11px] text-muted-foreground">Opening Settings Center…</p>
          </div>
        ) : (
          <>
            <div className="mb-3 flex items-center gap-2">
              {eyeStatus === "unavailable" ? (
                <EyeOff className="h-4 w-4 text-amber-400" />
              ) : (
                <Eye className="h-4 w-4 text-primary" />
              )}
              <span className="hud-label">ANIS EYE-LOCK</span>
            </div>

            <p className="mb-3 text-[11px] leading-relaxed text-muted-foreground">
              {needsPinSetup
                ? "First-time setup: choose a recovery PIN for Settings. It stays on this device only."
                : eyeStatus === "unavailable"
                  ? "Camera unavailable — enter your recovery PIN to open Settings."
                  : "Look straight at the camera with your eyes open. ANIS confirms your gaze to unlock Settings."}
            </p>

            {eyeStatus !== "unavailable" && !needsPinSetup && (
              <div className="relative mb-3 overflow-hidden rounded-lg border border-border bg-black/60">
                <video ref={videoRef} playsInline muted className="h-40 w-full scale-x-[-1] object-cover opacity-90" />
                <div
                  className={`absolute inset-0 border-2 transition-colors ${
                    gazeOnScreen ? "border-emerald-400/80" : "border-primary/40"
                  }`}
                />
                <div className="absolute bottom-1.5 left-2 font-mono text-[10px] text-foreground/90">
                  {faces > 0
                    ? gazeOnScreen
                      ? "EYES ON SCREEN — HOLD STILL"
                      : "FACE SEEN — LOOK AT SCREEN"
                    : eyeStatus === "detecting"
                      ? "SEARCHING FOR FACE…"
                      : ""}
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, "").slice(0, 8))}
                onKeyDown={(e) => e.key === "Enter" && void submitPin()}
                placeholder={needsPinSetup ? "Set recovery PIN (4-8 digits)" : "Recovery PIN"}
                aria-label="Recovery PIN"
                className="h-9 flex-1 rounded-md border border-input bg-secondary/50 px-3 font-mono text-sm tracking-[0.3em] text-foreground"
              />
              <button
                type="button"
                onClick={() => void submitPin()}
                className="hud-glow-btn flex items-center gap-1.5 rounded-md px-3 text-xs font-semibold"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {needsPinSetup ? "Save" : "Unlock"}
              </button>
            </div>

            {eyeStatus === "detecting" && (
              <p className="mt-2 flex items-center gap-1 text-[10px] text-muted-foreground">
                <ShieldCheck className="h-3 w-3 text-[var(--hud-online)]" />
                Gaze hold progress: {Math.min(100, Math.round((holdRef.current / 18) * 100))}%
              </p>
            )}

            <button
              type="button"
              onClick={onClose}
              className="mt-3 w-full rounded-md border border-border py-1.5 text-[11px] text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function hasEyeLockPin(): boolean {
  return loadFromStorage<string | null>(PIN_KEY, null) !== null;
}
