import { useState } from 'react';
import { KeyRound, Loader2, ShieldCheck, ExternalLink, Sparkles } from 'lucide-react';
import { brain } from '@/lib/supabase';
import AnisFace from '@/components/AnisFace';

interface Props {
  onReady: (models: string[]) => void;
}

// First-launch doctor: asks for the Gemini API key, verifies it with a real
// Google request, then unlocks the app. The key is stored server-side only.
export default function SetupWizard({ onReady }: Props) {
  const [key, setKey] = useState('');
  const [state, setState] = useState<'idle' | 'checking' | 'ok' | 'bad'>('idle');
  const [error, setError] = useState('');

  const submit = async () => {
    const k = key.trim();
    if (!k) { setError('Paste your Gemini API key first.'); setState('bad'); return; }
    setState('checking');
    setError('');
    try {
      const res = await brain.setKey(k);
      if (res.ok) {
        setState('ok');
        setTimeout(() => onReady(res.models ?? []), 700);
      } else {
        setState('bad');
        setError(res.error ?? 'Key rejected.');
      }
    } catch (e) {
      setState('bad');
      setError(e instanceof Error ? e.message : 'Verification failed.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#05070f]">
      <div className="w-full max-w-lg rounded-3xl border border-cyan-500/20 bg-[#0a0f1e]/80 backdrop-blur-xl p-8 shadow-[0_0_80px_rgba(34,211,238,0.12)]">
        <div className="flex justify-center mb-4">
          <div className="w-40 h-40"><AnisFace mood={state === 'checking' ? 'thinking' : state === 'ok' ? 'happy' : state === 'bad' ? 'warning' : 'idle'} className="w-full h-full" /></div>
        </div>
        <h1 className="text-center text-2xl font-semibold text-white tracking-wide">ANIS 3.0</h1>
        <p className="text-center text-slate-400 text-sm mt-1 mb-6">First launch — connect your free Gemini brain</p>

        <div className="rounded-2xl border border-cyan-500/15 bg-cyan-500/5 p-4 mb-5 text-sm text-slate-300 leading-relaxed">
          <div className="flex items-center gap-2 font-medium text-cyan-300 mb-1.5">
            <KeyRound size={16} /> GEMINI API KEY REQUIRED
          </div>
          ANIS runs on Google Gemini's free tier. Create a free key at{' '}
          <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-cyan-300 underline hover:text-cyan-200">
            aistudio.google.com/app/apikey <ExternalLink size={12} />
          </a>, paste it below, and the doctor will verify it with a real connection test. Your key is stored on the server and is never shown again or exposed to the page.
        </div>

        <input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && state !== 'checking' && submit()}
          placeholder="Paste your Gemini API key (AIza...)"
          className="w-full rounded-xl bg-[#0d1426] border border-slate-700 focus:border-cyan-400 outline-none px-4 py-3 text-slate-100 placeholder:text-slate-600 transition-colors"
          disabled={state === 'checking'}
        />

        {error && <p className="text-rose-400 text-sm mt-3">{error}</p>}

        <button
          onClick={submit}
          disabled={state === 'checking' || state === 'ok'}
          className="mt-5 w-full rounded-xl bg-gradient-to-r from-cyan-500 to-teal-400 text-slate-950 font-semibold py-3 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.99] transition disabled:opacity-70"
        >
          {state === 'checking' && <><Loader2 size={18} className="animate-spin" /> Verifying key…</>}
          {state === 'ok' && <><ShieldCheck size={18} /> Verified — starting ANIS</>}
          {(state === 'idle' || state === 'bad') && <><Sparkles size={18} /> Verify & start ANIS</>}
        </button>

        <p className="text-center text-xs text-slate-500 mt-5">
          Free tier: selected Gemini models are free within Google's quota limits. No billing is ever enabled.
        </p>
      </div>
    </div>
  );
}
