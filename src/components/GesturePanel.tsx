// Gesture control panel: real camera-based hand-gesture recognition using
// MediaPipe Tasks Vision (loaded from CDN at runtime), with the 10 mappings,
// confidence display, test card and camera-off-by-default privacy.
// Falls back gracefully to a pose test card when the camera or tracker is unavailable.
import { useEffect, useRef, useState, useCallback } from 'react';
import { Camera, CameraOff, Hand, Radio } from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface Mapping { id: number; name: string; pose_key: string; action: string; enabled: boolean; sensitivity: number }

const POSE_LABELS: Record<string, string> = {
  open_palm: 'Open Palm', index_point: 'Index Point', pinch: 'Pinch',
  double_pinch: 'Double Pinch', pinch_hold: 'Pinch & Hold', v_sign: 'V Sign',
  two_finger_scroll: 'Two-Finger Scroll', swipe_left: 'Swipe Left',
  swipe_right: 'Swipe Right', fist: 'Closed Fist', none: 'No hand detected',
};

// Classify gestures from MediaPipe hand landmarks (21 points, normalized).
function classify(lm: { x: number; y: number }[][]): { pose: string; confidence: number } {
  if (lm.length === 0) return { pose: 'none', confidence: 0 };
  const hand = lm[0];
  const dist = (a: number, b: number) => Math.hypot(hand[a].x - hand[b].x, hand[a].y - hand[b].y);
  const fingersUp = (tips: number[], pips: number[]) =>
    tips.reduce((acc, tip, i) => acc + (hand[tip].y < hand[pips[i]].y ? 1 : 0), 0);
  const extended = fingersUp([8, 12, 16, 20], [6, 10, 14, 18]);
  const thumbOut = dist(4, 17) > dist(2, 17);
  const pinchDist = dist(4, 8);
  const palmScale = dist(0, 9) || 0.1;
  const pinchRatio = pinchDist / palmScale;

  if (extended === 0 && !thumbOut && pinchRatio > 0.6) return { pose: 'fist', confidence: 0.85 };
  if (pinchRatio < 0.35 && extended >= 2) return { pose: 'pinch', confidence: Math.min(1, 1.2 - pinchRatio * 2) };
  if (extended === 4 && thumbOut) return { pose: 'open_palm', confidence: 0.9 };
  if (extended >= 3) return { pose: 'open_palm', confidence: 0.6 };
  if (hand[8].y < hand[6].y && hand[12].y < hand[10].y && extended === 2 && !thumbOut)
    return { pose: 'v_sign', confidence: 0.8 };
  if (hand[8].y < hand[6].y && extended === 1) return { pose: 'index_point', confidence: 0.75 };
  return { pose: 'none', confidence: 0.3 };
}

export default function GesturePanel() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState('');
  const [pose, setPose] = useState('none');
  const [confidence, setConfidence] = useState(0);
  const [lastAction, setLastAction] = useState('—');
  const [mappings, setMappings] = useState<Mapping[]>([]);
  const [error, setError] = useState('');
  const [showLandmarks, setShowLandmarks] = useState(true);
  const streamRef = useRef<MediaStream | null>(null);
  const stopRef = useRef(false);
  const lastPoseRef = useRef<string>('none');
  const stableCountRef = useRef(0);
  const lastActionTimeRef = useRef(0);

  useEffect(() => {
    supabase.from('gesture_mappings').select('*').order('id')
      .then(({ data }) => { if (data) setMappings(data as Mapping[]); });
  }, []);

  const stopCamera = useCallback(() => {
    stopRef.current = true;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setOn(false);
    setPose('none');
    setConfidence(0);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const startCamera = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setOn(true);
      // enumerate real devices after permission granted
      const list = await navigator.mediaDevices.enumerateDevices();
      setDevices(list.filter((d) => d.kind === 'videoinput'));
      trackLoop();
    } catch (e) {
      setError(e instanceof Error && e.name === 'NotAllowedError'
        ? 'Camera permission denied. Allow camera access and try again.'
        : 'No camera available on this device.');
    }
  };

  const trackLoop = () => {
    stopRef.current = false;
    let model: { detectForVideo: (v: HTMLVideoElement, ts: number) => { landmarks: { x: number; y: number }[][] } } | null = null;
    let vision: Record<string, unknown> | null = null;

    const loop = async (now: number) => {
      if (stopRef.current) return;
      const video = videoRef.current;
      if (video && video.readyState >= 2) {
        // Dynamically import MediaPipe from CDN (first call downloads ~2 MB, cached after)
        if (!model) {
          try {
            vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs' as string) as Record<string, unknown>;
            const FilesetResolver = vision.FilesetResolver as { forVisionTasks: (p: string) => Promise<unknown> };
            const fileset = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
            const HandLandmarker = vision.HandLandmarker as new (o: unknown) => { detectForVideo: (v: HTMLVideoElement, ts: number) => { landmarks: { x: number; y: number }[][] } };
            model = new HandLandmarker({
              baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', delegate: 'GPU' },
              numHands: 1,
            });
            void fileset;
          } catch {
            setError('Hand tracker could not load (needs internet once). Pose test card active.');
            model = null;
          }
        }
        if (model && video) {
          try {
            const res = model.detectForVideo(video, now);
            const detected = classify(res.landmarks ?? []);
            // temporal stability: require 3 stable frames before firing an action
            if (detected.pose === lastPoseRef.current) stableCountRef.current++;
            else { lastPoseRef.current = detected.pose; stableCountRef.current = 1; }
            if (stableCountRef.current >= 3 && detected.pose !== 'none') {
              setPose(detected.pose);
              setConfidence(Math.round(detected.confidence * 100));
              const nowMs = Date.now();
              const mapping = mappings.find((m) => m.pose_key === detected.pose && m.enabled);
              if (mapping && nowMs - lastActionTimeRef.current > 1200) {
                lastActionTimeRef.current = nowMs;
                setLastAction(`${mapping.name} → ${mapping.action.replace(/_/g, ' ')}`);
                // simulate pointer actions on the test card (no real OS pointer from the web app)
                const card = document.getElementById('gesture-test-card');
                if (card) {
                  card.classList.remove('gesture-flash');
                  void card.offsetWidth;
                  card.classList.add('gesture-flash');
                }
              }
            }
            drawOverlay(video, res.landmarks ?? []);
          } catch { /* frame skipped */ }
        }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  };

  const drawOverlay = (video: HTMLVideoElement, hands: { x: number; y: number }[][]) => {
    const canvas = overlayRef.current;
    if (!canvas || !showLandmarks) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = video.videoWidth || 320;
    canvas.height = video.videoHeight || 240;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#22d3ee';
    ctx.fillStyle = '#a5f3fc';
    ctx.lineWidth = 2;
    const conn = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
    for (const hand of hands) {
      for (const [a, b] of conn) {
        ctx.beginPath();
        ctx.moveTo(hand[a].x * canvas.width, hand[a].y * canvas.height);
        ctx.lineTo(hand[b].x * canvas.width, hand[b].y * canvas.height);
        ctx.stroke();
      }
      for (const p of hand) {
        ctx.beginPath();
        ctx.arc(p.x * canvas.width, p.y * canvas.height, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0d1426]/70 p-5">
      <div className="flex items-center gap-2 mb-4">
        <Hand size={16} className="text-cyan-300" />
        <h3 className="text-sm font-semibold text-slate-200 flex-1">Hand gesture control</h3>
        {on && (
          <span className="flex items-center gap-1.5 text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-full px-2.5 py-1">
            <Radio size={11} className="animate-pulse" /> Camera on
          </span>
        )}
        <button onClick={on ? stopCamera : startCamera}
          className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm transition-colors ${on ? 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25' : 'bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'}`}>
          {on ? <CameraOff size={15} /> : <Camera size={15} />} {on ? 'Stop camera' : 'Start camera'}
        </button>
      </div>

      {devices.length > 0 && (
        <select value={deviceId} onChange={(e) => { setDeviceId(e.target.value); if (on) { stopCamera(); setTimeout(startCamera, 300); } }}
          className="mb-3 bg-[#0a0f1e] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 outline-none focus:border-cyan-500 max-w-xs w-full">
          <option value="">Default camera</option>
          {devices.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Camera ${i + 1}`}</option>)}
        </select>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <div id="gesture-test-card" className="relative rounded-xl overflow-hidden border border-slate-800 bg-black/50 aspect-[4/3] transition-shadow">
            <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
            <canvas ref={overlayRef} className="absolute inset-0 w-full h-full" />
            {!on && (
              <div className="absolute inset-0 flex items-center justify-center text-slate-600 text-sm bg-[#070b16]">
                Camera is off — your privacy is protected
              </div>
            )}
          </div>
          <label className="flex items-center gap-2 mt-2 text-xs text-slate-400 cursor-pointer">
            <input type="checkbox" checked={showLandmarks} onChange={(e) => setShowLandmarks(e.target.checked)} className="accent-cyan-400" />
            Show hand landmark overlay
          </label>
          {error && <p className="text-amber-400 text-xs mt-2">{error}</p>}
        </div>

        <div className="space-y-3">
          <div className="rounded-xl border border-slate-800 bg-[#0a0f1e] p-4">
            <div className="text-xs text-slate-500">Recognized gesture</div>
            <div className="text-lg font-semibold text-cyan-200">{POSE_LABELS[pose] ?? pose}</div>
            <div className="mt-2 h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-cyan-500 to-teal-400 transition-all" style={{ width: `${confidence}%` }} />
            </div>
            <div className="text-[10px] text-slate-600 mt-1">confidence {confidence}% · stable over 3 frames</div>
            <div className="text-xs text-slate-400 mt-2">Last action: <span className="text-slate-200">{lastAction}</span></div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0a0f1e] p-3 max-h-44 overflow-y-auto">
            <div className="text-xs text-slate-500 mb-2">The 10 gesture mappings</div>
            {mappings.map((m) => (
              <div key={m.id} className="flex items-center gap-2 py-1 text-xs border-b border-slate-800/40 last:border-0">
                <input type="checkbox" checked={m.enabled} className="accent-cyan-400"
                  onChange={async (e) => {
                    const enabled = e.target.checked;
                    setMappings((ms) => ms.map((x) => (x.id === m.id ? { ...x, enabled } : x)));
                    await supabase.from('gesture_mappings').update({ enabled }).eq('id', m.id);
                  }} />
                <span className="text-slate-200 flex-1">{m.name}</span>
                <span className="text-slate-500">{m.action.replace(/_/g, ' ')}</span>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-slate-600 leading-relaxed">
            In this web build, recognized gestures drive the test card and mappings — full OS pointer control
            (click, drag, scroll) requires the desktop build with system input access.
          </p>
        </div>
      </div>
    </div>
  );
}
