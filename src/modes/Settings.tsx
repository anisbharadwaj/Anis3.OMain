// Settings: owner name, theme, voice, face quality, AI connection (replace/test/remove key).
import { useEffect, useState } from 'react';
import { Settings as SettingsIcon, Volume2, Palette, KeyRound, ExternalLink, Loader2, ShieldCheck, Trash2, RefreshCw } from 'lucide-react';
import { brain, supabase, type GeminiStatus } from '@/lib/supabase';
import { listVoices, ttsSupported } from '@/lib/voice';

interface Settings {
  owner_name: string;
  theme: string;
  voice_enabled: boolean;
  voice_rate: number;
  voice_pitch: number;
  voice_name: string;
  face_style: string;
  quality: string;
  language: string;
  reduced_motion: boolean;
}

export default function Settings({ status, onStatus, settings, onSettings }: {
  status: GeminiStatus;
  onStatus: (s: GeminiStatus) => void;
  settings: Settings | null;
  onSettings: (s: Settings) => void;
}) {
  const [busy, setBusy] = useState('');
  const [newKey, setNewKey] = useState('');
  const [keyMsg, setKeyMsg] = useState('');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => { setVoices(listVoices()); }, []);

  const save = async (patch: Partial<Settings>) => {
    if (!settings) return;
    const next = { ...settings, ...patch };
    onSettings(next);
    await supabase.from('app_settings').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', 1);
  };

  const testKey = async () => {
    setBusy('test'); setKeyMsg('');
    try {
      const s = await brain.status();
      onStatus(s);
      setKeyMsg(s.configured ? `Connected — ${s.models.length} models available.` : 'Key is not working.');
    } catch (e) { setKeyMsg(e instanceof Error ? e.message : 'Test failed.'); }
    finally { setBusy(''); }
  };

  const replaceKey = async () => {
    if (!newKey.trim()) { setKeyMsg('Paste the new key first.'); return; }
    setBusy('replace'); setKeyMsg('');
    try {
      const r = await brain.setKey(newKey.trim());
      if (r.ok) {
        setNewKey('');
        const s = await brain.status();
        onStatus(s);
        setKeyMsg('Key updated and verified.');
      } else setKeyMsg(r.error ?? 'Key rejected.');
    } catch (e) { setKeyMsg(e instanceof Error ? e.message : 'Failed.'); }
    finally { setBusy(''); }
  };

  const removeKey = async () => {
    setBusy('remove');
    await brain.removeKey();
    onStatus({ configured: false, models: [] });
    setKeyMsg('Key removed. ANIS will ask for a new one on next launch.');
    setBusy('');
  };

  if (!settings) return null;
  const voicesList = ttsSupported() ? voices : [];

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2.5 rounded-xl bg-slate-500/10 border border-slate-500/25"><SettingsIcon size={20} className="text-slate-300" /></div>
          <h2 className="text-lg font-semibold text-slate-100">Settings</h2>
        </div>

        {/* AI connection */}
        <div className="rounded-2xl border border-slate-800 bg-[#0d1426]/70 p-5">
          <div className="flex items-center gap-2 mb-3">
            <KeyRound size={16} className="text-cyan-300" />
            <h3 className="text-sm font-semibold text-slate-200 flex-1">AI connection (Gemini)</h3>
            <span className={`text-[11px] px-2 py-0.5 rounded-full ${status.configured ? 'bg-emerald-500/10 text-emerald-300' : 'bg-rose-500/10 text-rose-300'}`}>
              {status.configured ? 'Connected' : 'Not configured'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mb-3">
            {status.configured ? `${status.models.length} models discovered for your key.` : 'ANIS needs your free Gemini API key to think.'}{' '}
            <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="text-cyan-300 inline-flex items-center gap-0.5 hover:text-cyan-200">Get a free key <ExternalLink size={11} /></a>
          </p>
          <div className="flex gap-2 flex-wrap">
            <button onClick={testKey} disabled={busy !== ''} className="flex items-center gap-1.5 text-xs bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 rounded-lg px-3 py-2 disabled:opacity-40">{busy === 'test' ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />} Test connection</button>
            <button onClick={removeKey} disabled={busy !== '' || !status.configured} className="flex items-center gap-1.5 text-xs bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 rounded-lg px-3 py-2 disabled:opacity-40"><Trash2 size={12} /> Remove key</button>
          </div>
          <div className="flex gap-2 mt-3">
            <input type="password" value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder="Replace with a new key…"
              className="flex-1 rounded-lg bg-[#0a0f1e] border border-slate-800 focus:border-cyan-500 outline-none px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600" />
            <button onClick={replaceKey} disabled={busy !== ''} className="flex items-center gap-1.5 text-xs bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 rounded-lg px-3 py-2 disabled:opacity-40">{busy === 'replace' ? <Loader2 size={12} className="animate-spin" /> : <ShieldCheck size={12} />} Verify & save</button>
          </div>
          {keyMsg && <p className="text-xs text-slate-400 mt-2">{keyMsg}</p>}
          {status.configured && (
            <select className="mt-3 w-full bg-[#0a0f1e] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 outline-none" defaultValue="">
              <option value="" disabled>Available models (pick in chat toolbar per conversation)</option>
              {status.models.slice(0, 20).map((m) => <option key={m}>{m}</option>)}
            </select>
          )}
        </div>

        {/* Personalization */}
        <div className="rounded-2xl border border-slate-800 bg-[#0d1426]/70 p-5">
          <div className="flex items-center gap-2 mb-4"><Palette size={16} className="text-cyan-300" /><h3 className="text-sm font-semibold text-slate-200">Personalization</h3></div>
          <label className="block text-xs text-slate-500 mb-1">What should ANIS call you?</label>
          <input value={settings.owner_name} onChange={(e) => save({ owner_name: e.target.value })}
            className="w-full rounded-lg bg-[#0a0f1e] border border-slate-800 focus:border-cyan-500 outline-none px-3 py-2 text-sm text-slate-100 mb-4" />

          <label className="block text-xs text-slate-500 mb-1">Face style</label>
          <div className="flex gap-2 mb-4 flex-wrap">
            {[['orb', 'Orb'], ['halo', 'Prism Halo'], ['matrix', 'Aurora Matrix']].map(([v, l]) => (
              <button key={v} onClick={() => save({ face_style: v })}
                className={`px-3.5 py-1.5 rounded-lg text-xs transition-colors ${settings.face_style === v ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/30' : 'text-slate-400 hover:bg-slate-800/60 border border-transparent'}`}>{l}</button>
            ))}
          </div>

          <label className="block text-xs text-slate-500 mb-1">Visual quality</label>
          <div className="flex gap-2 mb-4">
            {['low', 'balanced', 'high'].map((q) => (
              <button key={q} onClick={() => save({ quality: q })}
                className={`px-3.5 py-1.5 rounded-lg text-xs capitalize transition-colors ${settings.quality === q ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/30' : 'text-slate-400 hover:bg-slate-800/60 border border-transparent'}`}>{q}</button>
            ))}
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
            <input type="checkbox" checked={settings.reduced_motion} onChange={(e) => save({ reduced_motion: e.target.checked })} className="accent-cyan-400" />
            Reduced motion (accessibility)
          </label>
        </div>

        {/* Voice */}
        <div className="rounded-2xl border border-slate-800 bg-[#0d1426]/70 p-5">
          <div className="flex items-center gap-2 mb-4"><Volume2 size={16} className="text-cyan-300" /><h3 className="text-sm font-semibold text-slate-200">Voice</h3></div>
          <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer mb-4">
            <input type="checkbox" checked={settings.voice_enabled} onChange={(e) => save({ voice_enabled: e.target.checked })} className="accent-cyan-400" />
            Speak replies aloud
          </label>
          {voicesList.length > 0 && (
            <>
              <label className="block text-xs text-slate-500 mb-1">Voice ({voicesList.length} installed on this system)</label>
              <select value={settings.voice_name} onChange={(e) => save({ voice_name: e.target.value })}
                className="w-full mb-4 rounded-lg bg-[#0a0f1e] border border-slate-800 focus:border-cyan-500 outline-none px-3 py-2 text-sm text-slate-300">
                <option value="">System default</option>
                {voicesList.map((v) => <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>)}
              </select>
            </>
          )}
          <label className="block text-xs text-slate-500 mb-1">Speed — {settings.voice_rate.toFixed(1)}x</label>
          <input type="range" min="0.5" max="2" step="0.1" value={settings.voice_rate} onChange={(e) => save({ voice_rate: Number(e.target.value) })} className="w-full accent-cyan-400 mb-3" />
          <label className="block text-xs text-slate-500 mb-1">Pitch — {settings.voice_pitch.toFixed(1)}</label>
          <input type="range" min="0.5" max="1.5" step="0.1" value={settings.voice_pitch} onChange={(e) => save({ voice_pitch: Number(e.target.value) })} className="w-full accent-cyan-400" />
        </div>
      </div>
    </div>
  );
}
