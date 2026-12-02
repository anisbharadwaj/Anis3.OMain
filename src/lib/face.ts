export type Mood =
  | 'idle' | 'listening' | 'thinking' | 'speaking'
  | 'happy' | 'warning' | 'success' | 'executing' | 'paused' | 'error';

export const MOOD_COLORS: Record<Mood, { core: string; ring: string; glow: string }> = {
  idle:      { core: '#22d3ee', ring: '#0e7490', glow: 'rgba(34,211,238,0.55)' },
  listening: { core: '#34d399', ring: '#059669', glow: 'rgba(52,211,153,0.55)' },
  thinking:  { core: '#818cf8', ring: '#4f46e5', glow: 'rgba(129,140,248,0.55)' },
  speaking:  { core: '#38bdf8', ring: '#0284c7', glow: 'rgba(56,189,248,0.55)' },
  happy:     { core: '#fbbf24', ring: '#d97706', glow: 'rgba(251,191,36,0.55)' },
  warning:   { core: '#fb923c', ring: '#ea580c', glow: 'rgba(251,146,60,0.55)' },
  success:   { core: '#4ade80', ring: '#16a34a', glow: 'rgba(74,222,128,0.55)' },
  executing: { core: '#f472b6', ring: '#db2777', glow: 'rgba(244,114,182,0.55)' },
  paused:    { core: '#94a3b8', ring: '#475569', glow: 'rgba(148,163,184,0.45)' },
  error:     { core: '#f87171', ring: '#dc2626', glow: 'rgba(248,113,113,0.55)' },
};

export const MOOD_LABELS: Record<Mood, string> = {
  idle: 'Idle', listening: 'Listening', thinking: 'Thinking', speaking: 'Speaking',
  happy: 'Happy', warning: 'Warning', success: 'Success', executing: 'Executing',
  paused: 'Paused', error: 'Error',
};

interface FaceState {
  mood: Mood;
  mouthLevel: number;   // 0..1 audio level for lip-sync
  gaze: { x: number; y: number }; // -1..1 cursor direction
  reducedMotion: boolean;
}

// Shared mutable state so the canvas loop and React stay in sync cheaply.
export const faceState: FaceState = {
  mood: 'idle',
  mouthLevel: 0,
  gaze: { x: 0, y: 0 },
  reducedMotion: false,
};

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function smoothGaze(target: { x: number; y: number }) {
  faceState.gaze.x = lerp(faceState.gaze.x, target.x, 0.08);
  faceState.gaze.y = lerp(faceState.gaze.y, target.y, 0.08);
}
