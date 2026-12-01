import { useCallback, useEffect, useRef, useState } from "react";
import { greetingFor } from "@/lib/anis-store";

const INTRO_MUSIC_MS = 5000;

// Procedural cinematic intro chord, rendered with the Web Audio API — no
// external audio file needed and nothing to download.
function playIntroChord(): { stop: () => void } | null {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    const ctx = new Ctx();
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.15);
    master.gain.setValueAtTime(0.3, ctx.currentTime + INTRO_MUSIC_MS / 1000 - 0.6);
    master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + INTRO_MUSIC_MS / 1000);
    master.connect(ctx.destination);

    // Cmaj9 swell: sub C2 plus C3 E3 G3 B3 D4 for a bright cinematic chord
    const freqs = [65.4, 130.8, 164.8, 196, 246.9, 293.7];
    const oscs: OscillatorNode[] = [];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = f < 100 ? "sine" : "triangle";
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = f < 100 ? 0.5 : 0.2;
      osc.connect(g);
      g.connect(master);
      osc.start();
      oscs.push(osc);
    }

    const t0 = performance.now();
    const shimmer = () => {
      const t = (performance.now() - t0) / 1000;
      oscs.forEach((o, i) => {
        o.detune.value = Math.sin(t * 2 + i) * 8;
      });
    };
    const raf = window.setInterval(shimmer, 60);

    return {
      stop: () => {
        window.clearInterval(raf);
        try {
          master.gain.cancelScheduledValues(ctx.currentTime);
          master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.1);
          setTimeout(() => {
            oscs.forEach((o) => o.stop());
            void ctx.close();
          }, 400);
        } catch { /* already closed */ }
      },
    };
  } catch {
    return null;
  }
}

interface IntroSequenceProps {
  ownerName: string;
  enabled: boolean;
  music: boolean;
  greetingLanguage: string;
  onDone: () => void;
}

export function IntroSequence({ ownerName, enabled, music, greetingLanguage, onDone }: IntroSequenceProps) {
  const [phase, setPhase] = useState<"boot" | "core" | "greet">("boot");
  const [showSkip, setShowSkip] = useState(false);
  const musicRef = useRef<{ stop: () => void } | null>(null);
  const doneRef = useRef(false);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    musicRef.current?.stop();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    onDone();
  }, [onDone]);

  useEffect(() => {
    if (!enabled) {
      finish();
      return;
    }
    if (music) musicRef.current = playIntroChord();

    const timers: number[] = [];
    timers.push(window.setTimeout(() => setPhase("core"), 900));
    timers.push(window.setTimeout(() => setPhase("greet"), 2200));
    timers.push(
      window.setTimeout(() => {
        const first = ownerName.trim().split(" ")[0] || "";
        const text = greetingFor(greetingLanguage, new Date().getHours()).replace(
          "Sir",
          first ? `Sir ${first}` : "Sir",
        );
        if ("speechSynthesis" in window) {
          const u = new SpeechSynthesisUtterance(text);
          u.lang = greetingLanguage;
          u.rate = 1.02;
          u.pitch = 1.2;
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(u);
        }
        setShowSkip(true);
      }, 2400),
    );
    timers.push(window.setTimeout(finish, 7000));

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [enabled, finish, greetingLanguage, music, ownerName]);

  const firstName = ownerName.trim().split(" ")[0] || "";
  const greetText = greetingFor(greetingLanguage, new Date().getHours()).replace(
    "Sir",
    firstName ? `Sir ${firstName}` : "Sir",
  );

  return (
    <div
      className="fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center bg-[#03060f]"
      onClick={finish}
      role="button"
      aria-label="Skip intro"
    >
      <div className="pointer-events-none absolute inset-0 opacity-60">
        {Array.from({ length: 60 }, (_, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-cyan-200"
            style={{
              left: `${(i * 37) % 100}%`,
              top: `${(i * 61) % 100}%`,
              width: i % 5 === 0 ? 3 : 1.5,
              height: i % 5 === 0 ? 3 : 1.5,
              opacity: 0.2 + ((i * 13) % 60) / 100,
              animation: `coreBreathe ${2 + (i % 4)}s ease-in-out ${(i % 7) * 0.3}s infinite`,
            }}
          />
        ))}
      </div>

      <div
        className={`relative transition-all duration-1000 ${
          phase === "boot" ? "scale-50 opacity-0 blur-lg" : "scale-100 opacity-100 blur-0"
        }`}
      >
        <div className="core-orb-wrap" style={{ width: 220, height: 220, minWidth: 220, minHeight: 220 }}>
          <div className="core-orb-haze" />
          <div className="core-orb-ring core-orb-ring-a" />
          <div className="core-orb-ring core-orb-ring-b" />
          <div className="core-orb-arc core-orb-arc-a" />
          <div className="core-orb-core" />
          <div className="core-orb-light" />
        </div>
      </div>

      <h1
        className={`hud-title mt-8 text-3xl font-bold tracking-[0.42em] text-foreground transition-all duration-700 sm:text-4xl ${
          phase === "boot" ? "translate-y-4 opacity-0" : "translate-y-0 opacity-100"
        }`}
      >
        ANIS 3.0
      </h1>
      <p className="mt-2 font-mono text-[10px] tracking-[0.3em] text-primary/80">
        {phase === "boot" ? "INITIALIZING CORE…" : phase === "core" ? "SYSTEMS ONLINE" : "ALL SYSTEMS NOMINAL"}
      </p>

      {phase === "greet" && (
        <p className="mt-6 max-w-md px-6 text-center text-sm text-foreground/90">{greetText}</p>
      )}

      {showSkip && (
        <p className="absolute bottom-8 font-mono text-[10px] tracking-[0.2em] text-muted-foreground">
          CLICK ANYWHERE TO SKIP
        </p>
      )}
    </div>
  );
}
