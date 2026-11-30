// Research & Learning mode: cited research, summarize topic, flashcards, quiz, math solver.
import { useState } from 'react';
import { Globe, GraduationCap, Layers, HelpCircle, Calculator, Loader2, BookOpen } from 'lucide-react';
import { brain } from '@/lib/supabase';
import { renderMarkdown } from '@/lib/markdown';

const MODELS_FALLBACK = ['gemini-2.0-flash'];

type Tab = 'research' | 'flashcards' | 'quiz' | 'math';

export default function Research({ model }: { model: string }) {
  const [tab, setTab] = useState<Tab>('research');
  const [topic, setTopic] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');

  const m = model || MODELS_FALLBACK[0];

  const run = async (prompt: string) => {
    setBusy(true); setError(''); setResult('');
    try {
      const res = await brain.chat({ model: m, system: 'You are ANIS, a rigorous research and study assistant. Always cite real sources with URLs when doing research. Use clear markdown.', messages: [{ role: 'user', content: prompt }] });
      setResult(res.text);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed.');
    } finally { setBusy(false); }
  };

  const tabs: { id: Tab; label: string; icon: typeof Globe }[] = [
    { id: 'research', label: 'Research', icon: Globe },
    { id: 'flashcards', label: 'Flashcards', icon: Layers },
    { id: 'quiz', label: 'Quiz me', icon: HelpCircle },
    { id: 'math', label: 'Math Solver', icon: Calculator },
  ];

  const placeholder: Record<Tab, string> = {
    research: 'e.g. Latest advances in solid-state batteries',
    flashcards: 'e.g. Make flashcards for photosynthesis basics',
    quiz: 'e.g. Quiz me on world capitals, 5 questions',
    math: 'e.g. Solve x^2 - 5x + 6 = 0 with steps',
  };

  const runPrompt: Record<Tab, (t: string) => string> = {
    research: (t) => `Research this topic thoroughly: "${t}". Return a structured report with key findings and a Sources section with real URLs.`,
    flashcards: (t) => `Create 8 flashcards on: "${t}". Format each as **Q:** question then **A:** answer, markdown.`,
    quiz: (t) => `Create a 5-question quiz on "${t}". After each question, hide the answer under an "Answer:" line so I can self-test.`,
    math: (t) => `Solve step by step, showing every step clearly: ${t}`,
  };

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2.5 rounded-xl bg-teal-500/10 border border-teal-500/25"><GraduationCap size={20} className="text-teal-300" /></div>
          <div>
            <h2 className="text-lg font-semibold text-slate-100">Research & Learning</h2>
            <p className="text-xs text-slate-500">Cited research · flashcards · quizzes · step-by-step math</p>
          </div>
        </div>

        <div className="flex gap-2 mb-4 flex-wrap">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => { setTab(id); setResult(''); setError(''); }}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm transition-colors ${tab === id ? 'bg-teal-500/15 text-teal-200 border border-teal-500/30' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'}`}>
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <input value={topic} onChange={(e) => setTopic(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && topic.trim() && run(runPrompt[tab](topic))}
            placeholder={placeholder[tab]}
            className="flex-1 rounded-xl bg-[#0d1426] border border-slate-800 focus:border-teal-500/50 outline-none px-4 py-3 text-slate-100 placeholder:text-slate-600" />
          <button onClick={() => topic.trim() && run(runPrompt[tab](topic))} disabled={busy}
            className="rounded-xl bg-teal-500/15 text-teal-200 hover:bg-teal-500/25 px-5 flex items-center gap-2 disabled:opacity-40 transition-colors">
            {busy ? <Loader2 size={17} className="animate-spin" /> : <BookOpen size={17} />} Go
          </button>
        </div>

        {error && <p className="text-rose-400 text-sm mt-4">{error}</p>}
        {result && (
          <div className="mt-6 rounded-2xl border border-slate-800 bg-[#0d1426]/70 p-5 text-slate-200 md-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(result) }} />
        )}
      </div>
    </div>
  );
}
