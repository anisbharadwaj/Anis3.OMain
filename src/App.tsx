import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Sparkles, Monitor, GraduationCap, Clapperboard, Layers, Bell, X, CircleStop,
} from 'lucide-react';
import AnisFace from '@/components/AnisFace';
import SetupWizard from '@/components/SetupWizard';
import Assistant from '@/modes/Assistant';
import PCControl from '@/modes/PCControl';
import Research from '@/modes/Research';
import AIStudio from '@/modes/AIStudio';
import DevLab from '@/modes/DevLab';
import TaskCenter from '@/modes/TaskCenter';
import SettingsPage from '@/modes/Settings';
import { brain, supabase, type GeminiStatus } from '@/lib/supabase';
import { faceState, type Mood } from '@/lib/face';
import { stopSpeaking } from '@/lib/voice';

type Mode = 'assistant' | 'pc' | 'research' | 'studio' | 'lab' | 'tasks' | 'settings';

interface AppSettings {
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

interface Notification { id: string; title: string; body: string; read: boolean; created_at: string }

const NAV: { id: Mode; label: string; icon: typeof Sparkles }[] = [
  { id: 'assistant', label: 'Assistant', icon: Sparkles },
  { id: 'pc', label: 'PC Control', icon: Monitor },
  { id: 'research', label: 'Research', icon: GraduationCap },
  { id: 'studio', label: 'AI Studio', icon: Clapperboard },
  { id: 'lab', label: 'Dev Lab', icon: CircleStop },
  { id: 'tasks', label: 'Tasks', icon: Layers },
  { id: 'settings', label: 'Settings', icon: Bell },
];

const SYSTEM_BASE = `You are ANIS 3.0, a warm, witty, highly capable personal AI assistant. Address the user respectfully and use their name when known. Be direct and knowledgeable, format answers in clean markdown, use short paragraphs and lists. Cite sources for research. Never invent facts.`;

const MODE_NAV_ICON = NAV;

export default function App() {
  const [status, setStatus] = useState<GeminiStatus | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [mode, setMode] = useState<Mode>(() => (localStorage.getItem('anis_mode') as Mode) || 'assistant');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showNotif, setShowNotif] = useState(false);
  const [mood, setMood] = useState<Mood>('idle');
  const [gazeTick, setGazeTick] = useState(0);
  const moodTimer = useRef<number>(0);

  // boot: check gemini + load settings
  useEffect(() => {
    (async () => {
      try {
        const s = await brain.status();
        setStatus(s);
      } catch {
        setStatus({ configured: false, models: [] });
      }
      const { data } = await supabase.from('app_settings').select('*').eq('id', 1).maybeSingle();
      if (data) setSettings(data as AppSettings);
    })();
  }, []);

  useEffect(() => {
    localStorage.setItem('anis_mode', mode);
    setMood('idle');
  }, [mode]);

  // cursor-aware gaze
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      faceState.gaze.x = (e.clientX / window.innerWidth) * 2 - 1;
      faceState.gaze.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  useEffect(() => { faceState.reducedMotion = settings?.reduced_motion ?? false; }, [settings?.reduced_motion]);

  // global emergency stop: Ctrl+Alt+S
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.altKey && (e.key === 's' || e.key === 'S')) {
        stopSpeaking();
        setMood('paused');
        pushNotification('Emergency stop', 'Speech stopped and actions cancelled. Ctrl+Alt+S');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const pushNotification = useCallback(async (title: string, body: string) => {
    const { data } = await supabase.from('notifications').insert({ title, body }).select().maybeSingle();
    if (data) setNotifications((n) => [data as Notification, ...n]);
  }, []);

  useEffect(() => {
    supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(15)
      .then(({ data }) => { if (data) setNotifications(data as Notification[]); });
  }, []);

  // transient mood setter (auto-return to idle)
  const flashMood = useCallback((m: Mood, ms = 2500) => {
    setMood(m);
    window.clearTimeout(moodTimer.current);
    moodTimer.current = window.setTimeout(() => setMood('idle'), ms);
  }, []);

  const unread = notifications.filter((n) => !n.read).length;

  const markAllRead = async () => {
    setNotifications((ns) => ns.map((n) => ({ ...n, read: true })));
    await supabase.from('notifications').update({ read: true }).eq('read', false);
  };

  if (!status) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#05070f]">
        <div className="w-44 h-44"><AnisFace mood="thinking" className="w-full h-full" /></div>
      </div>
    );
  }

  if (!status.configured) {
    return <SetupWrapper onReady={(models) => setStatus({ configured: true, models })} />;
  }

  const activeNav = MODE_NAV_ICON;

  return (
    <div className="h-screen flex flex-col bg-[#05070f] text-slate-200 overflow-hidden">
      {/* Top bar */}
      <header className="flex items-center gap-3 px-4 h-14 border-b border-slate-800/60 bg-[#070b16]/80 backdrop-blur shrink-0">
        <div className="w-9 h-9"><AnisFace mood={mood} className="w-full h-full" /></div>
        <div>
          <div className="text-sm font-semibold text-white tracking-wide">ANIS 3.0</div>
          <div className="text-[10px] text-cyan-400/80 uppercase tracking-widest">{status.configured ? `Online · ${status.models.length} models` : 'Offline'}</div>
        </div>
        <div className="flex-1" />
        <button onClick={() => { setShowNotif((s) => !s); if (!showNotif && unread) markAllRead(); }}
          className="relative p-2 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800/50 transition-colors" title="Notifications">
          <Bell size={17} />
          {unread > 0 && <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />}
        </button>
      </header>

      {/* Notifications popover */}
      {showNotif && (
        <div className="absolute right-4 top-16 w-80 rounded-2xl border border-slate-800 bg-[#0a0f1e] shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/60">
            <span className="text-sm font-medium text-slate-200">Notifications</span>
            <button onClick={() => setShowNotif(false)} className="text-slate-500 hover:text-slate-300"><X size={14} /></button>
          </div>
          <div className="max-h-72 overflow-y-auto">
            {notifications.length === 0 && <p className="text-xs text-slate-600 p-4">Nothing yet.</p>}
            {notifications.map((n) => (
              <div key={n.id} className="px-4 py-3 border-b border-slate-800/40">
                <div className="text-xs font-medium text-slate-200">{n.title}</div>
                <div className="text-[11px] text-slate-500">{n.body}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 flex min-h-0">
        {/* Left nav rail */}
        <nav className="w-16 md:w-44 shrink-0 border-r border-slate-800/60 bg-[#070b16]/60 flex flex-col py-3 gap-1">
          {activeNav.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setMode(id)}
              className={`flex items-center gap-3 mx-2 px-3 py-2.5 rounded-xl text-sm transition-colors ${mode === id ? 'bg-cyan-500/10 text-cyan-200 border border-cyan-500/25' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200 border border-transparent'}`}
              title={label}>
              <Icon size={18} />
              <span className="hidden md:inline">{label}</span>
            </button>
          ))}
          <div className="flex-1" />
          <div className="hidden md:block px-4 pb-2">
            <div className="w-20 h-20 opacity-80"><AnisFace mood={mood} className="w-full h-full" /></div>
          </div>
        </nav>

        {/* Workspace */}
        <main className="flex-1 min-w-0 relative">
          {mode === 'assistant' && settings && (
            <Assistant
              key="assistant"
              status={status}
              systemPrompt={`${SYSTEM_BASE} The owner's name is ${settings.owner_name}.`}
              voicePrefs={{ rate: settings.voice_rate, pitch: settings.voice_pitch, voiceName: settings.voice_name }}
            />
          )}
          {mode === 'pc' && settings && (
            <PCControl tier={settings.quality === 'low' ? 'OBSERVE' : 'ASSIST'} onTierChange={() => {}} onStop={() => { stopSpeaking(); flashMood('paused', 4000); }} />
          )}
          {mode === 'research' && <Research model={status.models[0] ?? 'gemini-2.0-flash'} />}
          {mode === 'studio' && <AIStudio model={status.models[0] ?? 'gemini-2.0-flash'} />}
          {mode === 'lab' && <DevLab model={status.models[0] ?? 'gemini-2.0-flash'} />}
          {mode === 'tasks' && <TaskCenter model={status.models[0] ?? 'gemini-2.0-flash'} onNotify={pushNotification} />}
          {mode === 'settings' && settings && (
            <SettingsPage status={status} onStatus={setStatus} settings={settings} onSettings={setSettings} />
          )}
        </main>
      </div>
    </div>
  );
}

// Keeps the app mounted behind the wizard so the transition is instant.
function SetupWrapper({ onReady }: { onReady: (models: string[]) => void }) {
  return <SetupWizard onReady={onReady} />;
}
