// Unified Task Center: the 20-agent registry, persistent task queue with real
// progress and states, and result cards. Tasks are durable rows in the database —
// they survive refresh and restart, and ANIS can answer "what did you finish?".
import { useCallback, useEffect, useState } from 'react';
import {
  Bot, Loader2, CheckCircle2, XCircle, Ban, Play, RefreshCw,
  ClipboardList, Globe, BookOpen, PenTool, Eye, MousePointerClick,
  BellRing, Mail, Settings2, Code2, Database, Layers, Compass,
  BookMarked, Map as MapIcon, Sigma, FolderCog, CalendarClock,
  Video, Music4, BarChart3, ShieldCheck, ChevronDown,
} from 'lucide-react';
import { brain, supabase } from '@/lib/supabase';
import { renderMarkdown } from '@/lib/markdown';

interface Task {
  id: string;
  title: string;
  description: string;
  mode: string;
  status: string;
  progress: number;
  progress_msg: string;
  agent: string;
  result_summary: string;
  error_detail: string;
  created_at: string;
  updated_at: string;
  completed_at?: string | null;
}

export const AGENTS = [
  { id: 'WebResearch', icon: Globe, desc: 'Cited research reports', tier: 'OBSERVE' },
  { id: 'LecturePDF', icon: BookOpen, desc: 'Structured lecture notes', tier: 'ASSIST' },
  { id: 'WhiteboardTutor', icon: PenTool, desc: 'Step-by-step teaching', tier: 'OBSERVE' },
  { id: 'CameraVision', icon: Eye, desc: 'Image analysis (with consent)', tier: 'ASSIST' },
  { id: 'AppAutomation', icon: MousePointerClick, desc: 'Approved app automation', tier: 'EXECUTE' },
  { id: 'NotificationHub', icon: BellRing, desc: 'Reminders and alerts', tier: 'OBSERVE' },
  { id: 'CommsAssistant', icon: Mail, desc: 'Draft-only messages', tier: 'ASSIST' },
  { id: 'SystemSettings', icon: Settings2, desc: 'Settings guidance', tier: 'ASSIST' },
  { id: 'SelfCodeDev', icon: Code2, desc: 'Code inspection and patches', tier: 'ASSIST' },
  { id: 'MemoryWatchdog', icon: Database, desc: 'Memory integrity checks', tier: 'OBSERVE' },
  { id: 'ANISOrchestrator', icon: Layers, desc: 'Task routing and synthesis', tier: 'ASSIST' },
  { id: 'BrowserReader', icon: BookMarked, desc: 'Page summaries with sources', tier: 'OBSERVE' },
  { id: 'GISGeoAnalyst', icon: MapIcon, desc: 'GIS and spatial analysis', tier: 'OBSERVE' },
  { id: 'MathScienceTutor', icon: Sigma, desc: 'Verified stepwise math', tier: 'OBSERVE' },
  { id: 'FileWorkspaceManager', icon: FolderCog, desc: 'Safe file organization', tier: 'ASSIST' },
  { id: 'SchedulerWorkflow', icon: CalendarClock, desc: 'Schedules and routines', tier: 'ASSIST' },
  { id: 'VideoProducer', icon: Video, desc: 'Video planning and scripting', tier: 'ASSIST' },
  { id: 'MusicAudioComposer', icon: Music4, desc: 'Original music and audio', tier: 'ASSIST' },
  { id: 'DataAnalyst', icon: BarChart3, desc: 'Data summaries and stats', tier: 'OBSERVE' },
  { id: 'QASecurityAuditor', icon: ShieldCheck, desc: 'Security and QA review', tier: 'OBSERVE' },
];

const STATUS_ICON: Record<string, typeof Loader2> = {
  NEW: ClipboardList, QUEUED: ClipboardList, RUNNING: Loader2,
  COMPLETED: CheckCircle2, FAILED: XCircle, CANCELLED: Ban,
  BLOCKED: Ban, PAUSED: ClipboardList, AWAITING_APPROVAL: ClipboardList,
};
const STATUS_COLOR: Record<string, string> = {
  NEW: 'text-slate-400', QUEUED: 'text-slate-400', RUNNING: 'text-cyan-300',
  COMPLETED: 'text-emerald-400', FAILED: 'text-rose-400', CANCELLED: 'text-slate-500',
  BLOCKED: 'text-amber-400', PAUSED: 'text-amber-300', AWAITING_APPROVAL: 'text-amber-300',
};

export default function TaskCenter({ model, onNotify }: { model: string; onNotify: (title: string, body: string) => void }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [goal, setGoal] = useState('');
  const [agent, setAgent] = useState('ANISOrchestrator');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from('tasks').select('*').order('updated_at', { ascending: false }).limit(30);
    if (data) setTasks(data as Task[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  const runTask = async (taskId: string, title: string, agentId: string, goalText: string) => {
    setBusyId(taskId);
    const patch = async (p: Partial<Task>) => {
      await supabase.from('tasks').update({ ...p, updated_at: new Date().toISOString() }).eq('id', taskId);
    };
    await patch({ status: 'RUNNING', progress: 10, progress_msg: `${agentId} analyzing the request…` });
    await supabase.from('task_events').insert({ task_id: taskId, event: 'RUNNING', detail: `${agentId} started` });
    load();
    try {
      const a = AGENTS.find((x) => x.id === agentId);
      const res = await brain.chat({
        model,
        system: `You are ANIS, operating as the ${agentId} agent (${a?.desc ?? 'general task'}). Permission tier: ${a?.tier ?? 'ASSIST'}. Do the assigned work faithfully, produce real substance (never placeholder text), and use markdown. If the task needs files, camera, or OS actions you cannot perform from chat, deliver the complete work product you CAN produce and clearly list what remains.`,
        messages: [{ role: 'user', content: goalText }],
      });
      await patch({ status: 'COMPLETED', progress: 100, progress_msg: 'Done', result_summary: res.text, completed_at: new Date().toISOString() });
      await supabase.from('task_events').insert({ task_id: taskId, event: 'COMPLETED', detail: `${agentId} finished` });
      onNotify('Task completed', title);
    } catch (e) {
      await patch({ status: 'FAILED', progress: 100, progress_msg: 'Failed', error_detail: e instanceof Error ? e.message : 'Unknown error' });
      await supabase.from('task_events').insert({ task_id: taskId, event: 'FAILED', detail: e instanceof Error ? e.message : '' });
      onNotify('Task failed', title);
    } finally {
      setBusyId(null);
      load();
    }
  };

  const createTask = async () => {
    if (!goal.trim()) return;
    const title = goal.trim().slice(0, 80);
    const { data, error } = await supabase.from('tasks')
      .insert({ title, description: goal.trim(), agent, status: 'QUEUED', progress_msg: 'Queued' })
      .select().maybeSingle();
    if (error || !data) return;
    setGoal('');
    load();
    // run after row exists so events FK resolves
    runTask((data as Task).id, title, agent, goal.trim());
  };

  const retry = (t: Task) => { runTask(t.id, t.title, t.agent, t.description || t.title); };
  const cancel = async (t: Task) => {
    await supabase.from('tasks').update({ status: 'CANCELLED', progress_msg: 'Cancelled by owner', updated_at: new Date().toISOString() }).eq('id', t.id);
    await supabase.from('task_events').insert({ task_id: t.id, event: 'CANCELLED', detail: 'Cancelled by owner' });
    load();
  };

  const counts = tasks.reduce<Record<string, number>>((acc, t) => { acc[t.status] = (acc[t.status] ?? 0) + 1; return acc; }, {});
  const done = counts.COMPLETED ?? 0;

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-violet-500/10 border border-violet-500/25"><Layers size={20} className="text-violet-300" /></div>
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-slate-100">Task Center</h2>
            <p className="text-xs text-slate-500">{AGENTS.length} agents · {tasks.length} tasks · {done} completed</p>
          </div>
          <button onClick={load} className="p-2 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800/50" title="Refresh"><RefreshCw size={16} /></button>
        </div>

        {/* Agent registry */}
        <div className="rounded-2xl border border-slate-800 bg-[#0d1426]/70 p-5">
          <h3 className="text-sm font-semibold text-slate-200 mb-3">Agent registry</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {AGENTS.map(({ id, icon: Icon, tier }) => (
              <button key={id} onClick={() => setAgent(id)}
                title={`${id} — permission tier ${tier}`}
                className={`flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] transition-colors ${agent === id ? 'bg-violet-500/15 text-violet-200 border border-violet-500/30' : 'text-slate-400 hover:bg-slate-800/50 border border-transparent'}`}>
                <Icon size={13} /> <span className="truncate">{id}</span>
              </button>
            ))}
          </div>
        </div>

        {/* New task */}
        <div className="flex gap-2">
          <input value={goal} onChange={(e) => setGoal(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && createTask()}
            placeholder={`Assign a task to ${agent} — e.g. "Research the history of computing with sources"`}
            className="flex-1 rounded-xl bg-[#0d1426] border border-slate-800 focus:border-violet-500/50 outline-none px-4 py-3 text-slate-100 placeholder:text-slate-600" />
          <button onClick={createTask} disabled={!goal.trim()}
            className="rounded-xl bg-violet-500/15 text-violet-200 hover:bg-violet-500/25 px-5 flex items-center gap-2 disabled:opacity-40 transition-colors">
            <Bot size={17} /> Dispatch
          </button>
        </div>

        {/* Task list */}
        <div className="space-y-3">
          {tasks.length === 0 && <p className="text-slate-600 text-sm">No tasks yet — dispatch your first one above.</p>}
          {tasks.map((t) => {
            const Icon = STATUS_ICON[t.status] ?? ClipboardList;
            const busy = busyId === t.id || t.status === 'RUNNING';
            return (
              <div key={t.id} className="rounded-2xl border border-slate-800 bg-[#0d1426]/70 overflow-hidden">
                <div className="p-4 flex items-center gap-3 cursor-pointer" onClick={() => setExpanded(expanded === t.id ? null : t.id)}>
                  <Icon size={17} className={`${STATUS_COLOR[t.status] ?? 'text-slate-400'} ${busy ? 'animate-spin' : ''}`} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-slate-200 truncate">{t.title}</div>
                    <div className="text-[11px] text-slate-500">{t.agent} · {new Date(t.updated_at).toLocaleString()}</div>
                  </div>
                  <span className={`text-[11px] font-medium ${STATUS_COLOR[t.status] ?? ''}`}>{t.status}</span>
                  {busy ? (
                    <span className="w-24 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <span className="block h-full bg-cyan-400 animate-pulse" style={{ width: `${t.progress}%` }} />
                    </span>
                  ) : (
                    <ChevronDown size={15} className={`text-slate-600 transition-transform ${expanded === t.id ? 'rotate-180' : ''}`} />
                  )}
                </div>
                {expanded === t.id && (
                  <div className="px-4 pb-4">
                    {t.status === 'RUNNING' && <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden mb-3"><span className="block h-full bg-cyan-400 animate-pulse" style={{ width: `${t.progress}%` }} /></div>}
                    {t.progress_msg && <p className="text-xs text-slate-500 mb-2">{t.progress_msg}</p>}
                    {t.result_summary && (
                      <div className="rounded-xl bg-[#0a0f1e] border border-slate-800 p-4 text-sm text-slate-300 md-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(t.result_summary) }} />
                    )}
                    {t.error_detail && <p className="text-rose-400 text-xs">{t.error_detail}</p>}
                    <div className="flex gap-2 mt-3">
                      {(t.status === 'FAILED' || t.status === 'CANCELLED') && (
                        <button onClick={() => retry(t)} className="flex items-center gap-1.5 text-xs text-cyan-300 hover:text-cyan-200 bg-cyan-500/10 rounded-lg px-3 py-1.5"><RefreshCw size={12} /> Retry</button>
                      )}
                      {(t.status === 'QUEUED' || t.status === 'RUNNING' || t.status === 'PAUSED') && (
                        <button onClick={() => cancel(t)} className="flex items-center gap-1.5 text-xs text-rose-300 hover:text-rose-200 bg-rose-500/10 rounded-lg px-3 py-1.5"><Ban size={12} /> Cancel</button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
