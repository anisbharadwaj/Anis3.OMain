import { useEffect, useMemo, useState } from 'react';
import {
  Activity, AudioLines, Bot, CircleDot, Cpu, Eye, Gauge, Hand, Layers3,
  Mic2, Monitor, Radio, ScanLine, ShieldCheck, Sparkles, TimerReset, Zap,
} from 'lucide-react';
import type { Mood } from '@/lib/face';

interface Props {
  mood: Mood;
  onOpenMode: (mode: 'assistant' | 'pc' | 'research' | 'studio' | 'lab' | 'tasks' | 'settings') => void;
  onMood: (mood: Mood) => void;
}

type View = 'core' | 'avatar' | 'gesture';

const wave = Array.from({ length: 42 }, (_, i) => 14 + ((i * 17) % 28) + Math.round(Math.sin(i * 1.8) * 8));

function StatusPill({ label, value, tone = 'cyan' }: { label: string; value: string; tone?: 'cyan' | 'amber' | 'green' }) {
  return (
    <div className={`deck-status deck-status-${tone}`}>
      <span className="deck-status-dot" />
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function Metric({ label, value, detail, icon: Icon }: { label: string; value: string; detail: string; icon: typeof Cpu }) {
  return (
    <div className="deck-metric">
      <div className="deck-metric-icon"><Icon size={14} /></div>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
    </div>
  );
}

function CoreOrb({ mood }: { mood: Mood }) {
  return (
    <div className={`core-orb-wrap core-orb-${mood}`} aria-label={`ANIS core, ${mood}`}>
      <div className="core-orb-haze" />
      <div className="core-orb-ring core-orb-ring-a" />
      <div className="core-orb-ring core-orb-ring-b" />
      <div className="core-orb-ring core-orb-ring-c" />
      <div className="core-orb-arc core-orb-arc-a" />
      <div className="core-orb-arc core-orb-arc-b" />
      <div className="core-orb-core">
        <div className="core-orb-depth" />
        <div className="core-orb-light" />
        <div className="core-orb-center" />
      </div>
      <div className="core-orb-label">ANIS</div>
      <div className="core-orb-label-sub">CORE / ACTIVE</div>
    </div>
  );
}

function HologramAvatar() {
  return (
    <div className="holo-avatar" aria-label="ANIS holographic avatar preview">
      <div className="avatar-scan" />
      <svg viewBox="0 0 260 420" role="img" aria-label="Wireframe humanoid avatar">
        <defs>
          <linearGradient id="avatarStroke" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#c7f9ff" />
            <stop offset="0.48" stopColor="#22d3ee" />
            <stop offset="1" stopColor="#087ea4" />
          </linearGradient>
          <filter id="avatarGlow">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <g fill="none" stroke="url(#avatarStroke)" strokeWidth="1.4" filter="url(#avatarGlow)" opacity="0.92">
          <circle cx="130" cy="55" r="28" />
          <path d="M111 34 Q130 20 149 34 M104 57 Q130 70 156 57 M109 75 Q130 88 151 75" />
          <path d="M101 102 L159 102 L178 187 L158 246 L102 246 L82 187 Z" />
          <path d="M105 109 Q130 140 155 109 M83 142 L177 142 M87 177 L173 177 M96 211 L164 211" />
          <path d="M101 112 L65 150 L42 225 L58 232 L92 174 M159 112 L195 150 L218 225 L202 232 L168 174" />
          <path d="M100 244 L91 326 L89 397 L112 397 L130 326 L148 397 L171 397 L169 326 L160 244" />
          <path d="M91 280 L169 280 M91 326 L169 326 M130 246 L130 326" />
          <circle cx="112" cy="53" r="3" fill="#d8fbff" /><circle cx="148" cy="53" r="3" fill="#d8fbff" />
          <circle cx="130" cy="143" r="5" fill="#22d3ee" /><circle cx="130" cy="229" r="5" fill="#22d3ee" />
          <path d="M38 225 L28 238 M218 225 L228 238 M90 397 L80 407 M171 397 L181 407" />
        </g>
        <g fill="#78ecff" opacity="0.72">
          <circle cx="62" cy="156" r="2" /><circle cx="197" cy="157" r="2" /><circle cx="92" cy="327" r="2" /><circle cx="168" cy="327" r="2" />
        </g>
      </svg>
      <span className="holo-avatar-caption">HOLOGRAPHIC PRESENCE / 03</span>
    </div>
  );
}

function GestureViz() {
  return (
    <div className="gesture-viz">
      <div className="gesture-grid" />
      <div className="gesture-hand"><Hand size={110} strokeWidth={1} /></div>
      <div className="gesture-ring gesture-ring-one" />
      <div className="gesture-ring gesture-ring-two" />
      <div className="gesture-point gesture-point-one" />
      <div className="gesture-point gesture-point-two" />
      <div className="gesture-readout">
        <span>GESTURE INPUT</span>
        <strong>OPEN PALM</strong>
        <small>CONFIDENCE 94% / HOLD DETECTED</small>
      </div>
    </div>
  );
}

export default function CoreDeck({ mood, onOpenMode, onMood }: Props) {
  const [view, setView] = useState<View>('core');
  const [clock, setClock] = useState(new Date());
  const [isListening, setIsListening] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const time = useMemo(() => clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), [clock]);
  const date = useMemo(() => clock.toLocaleDateString([], { weekday: 'short', day: '2-digit', month: 'short' }).toUpperCase(), [clock]);

  const activateListen = () => {
    const next = !isListening;
    setIsListening(next);
    onMood(next ? 'listening' : 'idle');
  };

  return (
    <section className="core-deck">
      <div className="deck-backdrop deck-backdrop-one" />
      <div className="deck-backdrop deck-backdrop-two" />
      <div className="deck-noise" />

      <header className="deck-header">
        <div className="deck-brand">
          <div className="deck-brand-mark"><Sparkles size={16} /></div>
          <div>
            <span>ANIS 3.0</span>
            <small>ADVANCED NEURAL INTELLIGENCE SYSTEM</small>
          </div>
        </div>
        <div className="deck-header-center"><span className="deck-live-dot" /> CORE DECK / PREVIEW BUILD</div>
        <div className="deck-clock"><strong>{time}</strong><span>{date} / LOCAL</span></div>
      </header>

      <div className="deck-commandbar">
        <button className="deck-command active"><CircleDot size={14} /> CORE</button>
        <button className="deck-command" onClick={() => onOpenMode('assistant')}><AudioLines size={14} /> VOICE LINK</button>
        <button className="deck-command" onClick={() => onOpenMode('pc')}><Hand size={14} /> GESTURE LINK</button>
        <button className="deck-command" onClick={() => onOpenMode('tasks')}><Layers3 size={14} /> AGENT GRID</button>
        <div className="deck-command-spacer" />
        <StatusPill label="NEURAL" value="ONLINE" />
        <StatusPill label="SECURITY" value="LOCKED" tone="green" />
      </div>

      <div className="deck-layout">
        <aside className="deck-column deck-column-left">
          <div className="deck-panel deck-profile-panel">
            <div className="deck-panel-heading"><span>ANIS / PROFILE</span><ScanLine size={14} /></div>
            <div className="deck-profile-row">
              <div className="deck-mini-core"><div /></div>
              <div><strong>ANIS CORE</strong><span>HUMANOID INTELLIGENCE</span></div>
            </div>
            <div className="deck-profile-bars">
              <div><span>COGNITION</span><i><b style={{ width: '88%' }} /></i><strong>88</strong></div>
              <div><span>MEMORY</span><i><b style={{ width: '74%' }} /></i><strong>74</strong></div>
              <div><span>RESPONSE</span><i><b style={{ width: '96%' }} /></i><strong>96</strong></div>
            </div>
          </div>

          <div className="deck-panel deck-stats-panel">
            <div className="deck-panel-heading"><span>SYSTEM TELEMETRY</span><Activity size={14} /></div>
            <div className="deck-metrics">
              <Metric label="NEURAL LOAD" value="34%" detail="stable / nominal" icon={Cpu} />
              <Metric label="RESPONSE" value="42 ms" detail="local interface" icon={Gauge} />
              <Metric label="ACTIVE AGENTS" value="20" detail="ready to dispatch" icon={Bot} />
              <Metric label="UPTIME" value="99.8%" detail="session health" icon={ShieldCheck} />
            </div>
          </div>

          <div className="deck-panel deck-action-panel">
            <div className="deck-panel-heading"><span>QUICK LAUNCH</span><Zap size={14} /></div>
            <button onClick={() => onOpenMode('research')}><span className="deck-action-icon"><Eye size={14} /></span><span>RESEARCH / LEARN</span><b>↗</b></button>
            <button onClick={() => onOpenMode('studio')}><span className="deck-action-icon"><Monitor size={14} /></span><span>AI STUDIO</span><b>↗</b></button>
            <button onClick={() => onOpenMode('lab')}><span className="deck-action-icon"><Cpu size={14} /></span><span>DEVELOPER LAB</span><b>↗</b></button>
          </div>
        </aside>

        <section className="deck-center">
          <div className="deck-center-topline"><span>VISUAL PRESENCE / LIVE</span><span>MOOD: {mood.toUpperCase()}</span></div>
          <div className="deck-visual-shell">
            {view === 'core' && <CoreOrb mood={mood} />}
            {view === 'avatar' && <HologramAvatar />}
            {view === 'gesture' && <GestureViz />}
            <div className="deck-crosshair deck-crosshair-x" />
            <div className="deck-crosshair deck-crosshair-y" />
            <div className="deck-coord deck-coord-top">X 04.82 / Y 09.31</div>
            <div className="deck-coord deck-coord-bottom">SIGNAL LOCKED / 3D VISUALIZER</div>
          </div>
          <div className="deck-view-switcher">
            <button onClick={() => { setView('core'); onMood('idle'); }} className={view === 'core' ? 'active' : ''}>01 / CORE</button>
            <button onClick={() => { setView('avatar'); onMood('thinking'); }} className={view === 'avatar' ? 'active' : ''}>02 / AVATAR</button>
            <button onClick={() => { setView('gesture'); onMood('listening'); }} className={view === 'gesture' ? 'active' : ''}>03 / GESTURE</button>
          </div>
          <div className="deck-audio-strip">
            <div><AudioLines size={14} /><span>NEURAL AUDIO CHANNEL</span></div>
            <div className="deck-waveform">{wave.map((height, i) => <i key={i} style={{ height: `${height}%`, animationDelay: `${i * 24}ms` }} />)}</div>
            <span className="deck-audio-state">{isListening ? 'LISTENING' : 'STANDBY'}</span>
          </div>
        </section>

        <aside className="deck-column deck-column-right">
          <div className="deck-panel deck-status-panel">
            <div className="deck-panel-heading"><span>CORE STATUS</span><Radio size={14} /></div>
            <div className="deck-status-list">
              <StatusPill label="PROCESSOR" value="READY" tone="green" />
              <StatusPill label="GEMINI LINK" value="ACTIVE" />
              <StatusPill label="LOCAL MEMORY" value="SYNCED" tone="green" />
              <StatusPill label="CAMERA" value="OFF" tone="amber" />
            </div>
          </div>

          <div className="deck-panel deck-modules-panel">
            <div className="deck-panel-heading"><span>INTELLIGENCE MODULES</span><Layers3 size={14} /></div>
            <div className="deck-module"><span className="deck-module-graphic graphic-gear">◉</span><div><strong>COGNITIVE ENGINE</strong><small>reasoning / vision / language</small></div><b>ON</b></div>
            <div className="deck-module"><span className="deck-module-graphic graphic-wave">∿</span><div><strong>VOICE INTERFACE</strong><small>speech / synthesis / Hindi</small></div><b>ON</b></div>
            <div className="deck-module"><span className="deck-module-graphic graphic-grid">▦</span><div><strong>AGENT ORCHESTRA</strong><small>20 specialists / queued</small></div><b>20</b></div>
            <div className="deck-module"><span className="deck-module-graphic graphic-eye">◎</span><div><strong>VISION GESTURES</strong><small>privacy first / camera off</small></div><b>SAFE</b></div>
          </div>

          <div className="deck-panel deck-console-panel">
            <div className="deck-panel-heading"><span>LIVE CONSOLE</span><TimerReset size={14} /></div>
            <div className="deck-console-line"><i /> awaiting your command<span>00:00:04</span></div>
            <div className="deck-console-line"><i /> visual core initialized<span>00:00:02</span></div>
            <div className="deck-console-line muted"><i /> no actions running<span>—</span></div>
          </div>

          <button onClick={activateListen} className={`deck-talk-button ${isListening ? 'listening' : ''}`}>
            <Mic2 size={17} />
            <span>{isListening ? 'LISTENING / TAP TO STOP' : 'TALK TO ANIS'}</span>
            <kbd>SPACE</kbd>
          </button>
        </aside>
      </div>

      <footer className="deck-footer">
        <span>ANIS 3.0 / ORIGINAL HOLOGRAPHIC INTERFACE</span>
        <span>DESIGNED FOR WINDOWS 10 / 11</span>
        <span>LOCAL-FIRST / OWNER CONTROLLED</span>
      </footer>
    </section>
  );
}
