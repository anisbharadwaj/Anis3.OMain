// Browser voice engine: speech recognition (STT) + speech synthesis (TTS).
// Gracefully degrades when the browser or platform lacks support.

export const sttSupported = () =>
  'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;

export const ttsSupported = () => 'speechSynthesis' in window;

type RecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { resultIndex: number; results: { isFinal: boolean; 0: { transcript: string } }[] & { length: number } }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

export function createSTT(lang: string, onFinal: (text: string) => void, onEnd?: () => void): RecognitionLike | null {
  const W = window as unknown as { webkitSpeechRecognition?: new () => RecognitionLike; SpeechRecognition?: new () => RecognitionLike };
  const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = lang;
  rec.continuous = false;
  rec.interimResults = true;
  rec.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) {
        const t = e.results[i][0].transcript.trim();
        if (t) onFinal(t);
      }
    }
  };
  rec.onerror = () => { onEnd?.(); };
  rec.onend = () => { onEnd?.(); };
  return rec;
}

export function speak(
  text: string,
  opts: { rate?: number; pitch?: number; voiceName?: string; lang?: string } = {},
  onState: (s: 'speaking' | 'done') => void
) {
  if (!ttsSupported()) { onState('done'); return; }
  window.speechSynthesis.cancel();
  // strip markdown noise for cleaner speech
  const clean = text
    .replace(/```[\s\S]*?```/g, ' code block. ')
    .replace(/[*_#>`~|]/g, '')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .slice(0, 3000);
  const u = new SpeechSynthesisUtterance(clean);
  u.rate = opts.rate ?? 1;
  u.pitch = opts.pitch ?? 1;
  if (opts.lang) u.lang = opts.lang;
  const voices = window.speechSynthesis.getVoices();
  const v = opts.voiceName ? voices.find((x) => x.name === opts.voiceName) : undefined;
  if (v) u.voice = v;
  u.onstart = () => onState('speaking');
  u.onend = () => onState('done');
  u.onerror = () => onState('done');
  window.speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if (ttsSupported()) window.speechSynthesis.cancel();
}

export function listVoices(): SpeechSynthesisVoice[] {
  if (!ttsSupported()) return [];
  return window.speechSynthesis.getVoices();
}
