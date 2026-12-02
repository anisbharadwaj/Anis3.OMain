// ANIS 3.0 — Two-clap wake detection (Web Audio, browser-local).
// Detects two sharp broadband transients ("claps") within a short window.
// The microphone is only opened when the owner enables the wake system;
// analysis happens on-device and no audio is recorded or transmitted.

export interface ClapDetectorOptions {
  /** RMS amplitude above which a transient counts as a clap (0–1). */
  threshold?: number;
  /** Min ms between the two claps. */
  minGapMs?: number;
  /** Max ms between the two claps. */
  maxGapMs?: number;
  /** Min ms of quiet required before a new clap sequence can start. */
  refractoryMs?: number;
  onDoubleClap?: () => void;
  onLevel?: (rms: number) => void;
}

export interface ClapDetector {
  start: () => Promise<boolean>;
  stop: () => void;
  isRunning: () => boolean;
}

export function createClapDetector(options: ClapDetectorOptions = {}): ClapDetector | null {
  const threshold = options.threshold ?? 0.28;
  const minGapMs = options.minGapMs ?? 90;
  const maxGapMs = options.maxGapMs ?? 900;
  const refractoryMs = options.refractoryMs ?? 600;

  let ctx: AudioContext | null = null;
  let stream: MediaStream | null = null;
  let analyser: AnalyserNode | null = null;
  let raf: number | null = null;
  let running = false;
  let firstClapAt = 0;
  let lastClapAt = 0;

  if (typeof window === "undefined" || typeof AudioContext === "undefined") return null;

  const stop = () => {
    running = false;
    if (raf !== null) cancelAnimationFrame(raf);
    raf = null;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    void ctx?.close().catch(() => undefined);
    ctx = null;
    analyser = null;
    firstClapAt = 0;
  };

  const loop = () => {
    if (!running || !analyser) return;
    const buf = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    const rms = Math.sqrt(sum / buf.length);
    options.onLevel?.(rms);
    const now = performance.now();

    if (rms > threshold && now - lastClapAt > refractoryMs) {
      if (firstClapAt > 0 && now - firstClapAt >= minGapMs && now - firstClapAt <= maxGapMs) {
        firstClapAt = 0;
        lastClapAt = now;
        options.onDoubleClap?.();
      } else if (firstClapAt === 0 || now - firstClapAt > maxGapMs) {
        firstClapAt = now;
        lastClapAt = now;
      } else {
        lastClapAt = now;
      }
    }
    raf = requestAnimationFrame(loop);
  };

  const start = async (): Promise<boolean> => {
    if (running) return true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      running = true;
      raf = requestAnimationFrame(loop);
      return true;
    } catch {
      stop();
      return false;
    }
  };

  return { start, stop, isRunning: () => running };
}
