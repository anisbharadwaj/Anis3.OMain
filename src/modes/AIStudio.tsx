// AI Studio mode: creative project workspace — image prompt builder, storyboard,
// script writing, and voice-over script generation through the Gemini brain.
import { useState } from 'react';
import { Clapperboard, Film, Wand2, Mic, Loader2, FileText } from 'lucide-react';
import { brain } from '@/lib/supabase';
import { renderMarkdown } from '@/lib/markdown';

type Tab = 'prompt' | 'storyboard' | 'script' | 'voiceover';

export default function AIStudio({ model }: { model: string }) {
  const [tab, setTab] = useState<Tab>('prompt');
  const [idea, setIdea] = useState('');
  const [style, setStyle] = useState('cinematic');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');

  const tabs: { id: Tab; label: string; icon: typeof Film }[] = [
    { id: 'prompt', label: 'Image Prompt Builder', icon: Wand2 },
    { id: 'storyboard', label: 'Storyboard', icon: Film },
    { id: 'script', label: 'Video Script', icon: FileText },
    { id: 'voiceover', label: 'Voice-over', icon: Mic },
  ];

  const buildPrompt: Record<Tab, (idea: string, style: string) => string> = {
    prompt: (i, s) => `Build 3 detailed image-generation prompts for: "${i}". Style: ${s}. For each prompt give subject, composition, lighting, palette and camera details. Present as markdown.`,
    storyboard: (i, s) => `Create a 6-scene storyboard for a short video about: "${i}". Visual direction: ${s}. For each scene give: scene number, duration, visual description, on-screen text, camera movement. Markdown table.`,
    script: (i, s) => `Write a 60-second video script about: "${i}" in a ${s} tone. Include hook, 3 main beats, closing CTA, and stage directions in brackets. Markdown.`,
    voiceover: (i, s) => `Write a warm ${s} voice-over narration (about 150 words) for: "${i}". Mark pauses with [pause]. Then suggest background music mood. Markdown.`,
  };

  const run = async () => {
    if (!idea.trim()) return;
    setBusy(true); setError(''); setResult('');
    try {
      const res = await brain.chat({
        model,
        system: 'You are ANIS, an expert creative director. Produce polished, production-ready creative content in clean markdown.',
        messages: [{ role: 'user', content: buildPrompt[tab](idea, style) }],
      });
      setResult(res.text);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed.');
    } finally { setBusy(false); }
  };

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2.5 rounded-xl bg-fuchsia-500/10 border border-fuchsia-500/25"><Clapperboard size={20} className="text-fuchsia-300" /></div>
          <div>
            <h2 className="text-lg font-semibold text-slate-100">AI Studio</h2>
            <p className="text-xs text-slate-500">Prompts · storyboards · scripts · voice-over — production-ready drafts</p>
          </div>
        </div>

        <div className="flex gap-2 mb-4 flex-wrap">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => { setTab(id); setResult(''); setError(''); }}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm transition-colors ${tab === id ? 'bg-fuchsia-500/15 text-fuchsia-200 border border-fuchsia-500/30' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'}`}>
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>

        <div className="flex gap-2 mb-3">
          <input value={idea} onChange={(e) => setIdea(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && run()}
            placeholder="Your idea — e.g. a short video about exploring the ocean"
            className="flex-1 rounded-xl bg-[#0d1426] border border-slate-800 focus:border-fuchsia-500/50 outline-none px-4 py-3 text-slate-100 placeholder:text-slate-600" />
          <select value={style} onChange={(e) => setStyle(e.target.value)}
            className="rounded-xl bg-[#0d1426] border border-slate-800 focus:border-fuchsia-500/50 outline-none px-3 text-sm text-slate-300">
            {['cinematic', 'playful', 'documentary', 'dramatic', 'minimal'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button onClick={run} disabled={busy || !idea.trim()}
            className="rounded-xl bg-fuchsia-500/15 text-fuchsia-200 hover:bg-fuchsia-500/25 px-5 flex items-center gap-2 disabled:opacity-40 transition-colors">
            {busy ? <Loader2 size={17} className="animate-spin" /> : <Wand2 size={17} />} Create
          </button>
        </div>

        {error && <p className="text-rose-400 text-sm mt-3">{error}</p>}
        {result && (
          <div className="mt-5 rounded-2xl border border-slate-800 bg-[#0d1426]/70 p-5 text-slate-200 md-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(result) }} />
        )}
      </div>
    </div>
  );
}
