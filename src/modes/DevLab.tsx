// Developer Lab mode: code explanation, debugging and patch proposals (dry-run by default).
import { useState } from 'react';
import { Code2, Loader2, FileSearch, Bug, GitPullRequest } from 'lucide-react';
import { brain } from '@/lib/supabase';
import { renderMarkdown } from '@/lib/markdown';

type Tab = 'explain' | 'debug' | 'patch';

export default function DevLab({ model }: { model: string }) {
  const [tab, setTab] = useState<Tab>('explain');
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');

  const tabs: { id: Tab; label: string; icon: typeof Bug }[] = [
    { id: 'explain', label: 'Explain code', icon: FileSearch },
    { id: 'debug', label: 'Find bugs', icon: Bug },
    { id: 'patch', label: 'Propose patch (dry-run)', icon: GitPullRequest },
  ];

  const systemByTab: Record<Tab, string> = {
    explain: 'You are ANIS DevLab. Explain code clearly: what it does, structure, complexity, edge cases. Markdown.',
    debug: 'You are ANIS DevLab. Find bugs and risks in the given code. List each with severity, why, and a fix. Markdown.',
    patch: 'You are ANIS DevLab. Propose a patch as unified diff plus explanation. This is a DRY-RUN — never claim changes were applied; the owner reviews and applies manually. Markdown.',
  };

  const run = async () => {
    if (!code.trim()) return;
    setBusy(true); setError(''); setResult('');
    const content = tab === 'debug' && note.trim()
      ? `Error/symptom: ${note}\n\nCode:\n${code}`
      : `Language/context note: ${note || 'n/a'}\n\nCode:\n${code}`;
    try {
      const res = await brain.chat({ model, system: systemByTab[tab], messages: [{ role: 'user', content }] });
      setResult(res.text);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed.');
    } finally { setBusy(false); }
  };

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/25"><Code2 size={20} className="text-sky-300" /></div>
          <div>
            <h2 className="text-lg font-semibold text-slate-100">Developer Lab</h2>
            <p className="text-xs text-slate-500">Explain · debug · propose patches — always dry-run, you apply the change</p>
          </div>
        </div>

        <div className="flex gap-2 mb-4 flex-wrap">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => { setTab(id); setResult(''); setError(''); }}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm transition-colors ${tab === id ? 'bg-sky-500/15 text-sky-200 border border-sky-500/30' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'}`}>
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>

        <textarea value={code} onChange={(e) => setCode(e.target.value)}
          placeholder="Paste your code here…"
          rows={9}
          className="w-full rounded-xl bg-[#0d1426] border border-slate-800 focus:border-sky-500/50 outline-none px-4 py-3 text-slate-100 font-mono text-sm placeholder:text-slate-600" />
        <input value={note} onChange={(e) => setNote(e.target.value)}
          placeholder={tab === 'debug' ? 'Error message or what goes wrong (optional)' : 'Language or context note (optional)'}
          className="w-full mt-3 rounded-xl bg-[#0d1426] border border-slate-800 focus:border-sky-500/50 outline-none px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-600" />
        <button onClick={run} disabled={busy || !code.trim()}
          className="mt-3 rounded-xl bg-sky-500/15 text-sky-200 hover:bg-sky-500/25 px-6 py-2.5 flex items-center gap-2 disabled:opacity-40 transition-colors">
          {busy ? <Loader2 size={17} className="animate-spin" /> : <Code2 size={17} />} Run analysis
        </button>

        {error && <p className="text-rose-400 text-sm mt-4">{error}</p>}
        {result && (
          <div className="mt-5 rounded-2xl border border-slate-800 bg-[#0d1426]/70 p-5 text-slate-200 md-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(result) }} />
        )}
      </div>
    </div>
  );
}
