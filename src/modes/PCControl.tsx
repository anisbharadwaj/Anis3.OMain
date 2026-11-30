// PC Control mode: system monitor (real browser-reachable metrics), audit log,
// permission tier, emergency STOP and the gesture control panel.
import { useEffect, useState } from 'react';
import { Monitor, Cpu, Gauge, ShieldAlert, Shield, Camera, Activity } from 'lucide-react';
import GesturePanel from '@/components/GesturePanel';
import { supabase } from '@/lib/supabase';

interface AuditRow { id: string; action_type: string; permission_tier: string; result: string; detail: string; created_at: string }

export default function PCControl({ tier, onTierChange, onStop }: { tier: string; onTierChange: (t: string) => void; onStop: () => void }) {
  const [uptime, setUptime] = useState(0);
  const [cores, setCores] = useState(navigator.hardwareConcurrency || 4);
  const [mem, setMem] = useState<{ used: number; limit: number } | null>(null);
  const [fps, setFps] = useState(60);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [net, setNet] = useState<string>('online');

  useEffect(() => {
    const start = performance.now();
    const iv = setInterval(() => {
      setUptime(Math.floor((performance.now() - start) / 1000));
      setMem((performance as unknown as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory
        ? { used: Math.round((performance as unknown as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize / 1048576), limit: Math.round((performance as unknown as { memory: { jsHeapSizeLimit: number } }).memory.jsHeapSizeLimit / 1048576) }
        : null);
      setNet(navigator.onLine ? 'online' : 'offline');
    }, 1000);
    let frames = 0; let last = performance.now();
    let raf = 0;
    const loop = () => { frames++; const now = performance.now(); if (now - last >= 1000) { setFps(frames); frames = 0; last = now; } raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => { clearInterval(iv); cancelAnimationFrame(raf); };
  }, []);

  useEffect(() => {
    supabase.from('audit_log').select('*').order('created_at', { ascending: false }).limit(20)
      .then(({ data }) => { if (data) setAudit(data as AuditRow[]); });
  }, []);

  const stats = [
    { icon: Cpu, label: 'CPU threads', value: `${cores}`, sub: 'logical cores' },
    { icon: Activity, label: 'Render', value: `${fps} fps`, sub: 'interface frame rate' },
    { icon: Gauge, label: 'Memory', value: mem ? `${mem.used} MB` : 'n/a', sub: mem ? `of ${mem.limit} MB heap` : 'not reported by browser' },
    { icon: Monitor, label: 'Network', value: net, sub: net === 'online' ? 'connected' : 'offline' },
  ];

  const tiers = ['OBSERVE', 'ASSIST', 'EXECUTE'];

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25"><Monitor size={20} className="text-rose-300" /></div>
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-slate-100">PC Control</h2>
            <p className="text-xs text-slate-500">Gestures · system status · permissions · emergency stop</p>
          </div>
          <button onClick={onStop}
            className="rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white font-bold text-sm px-5 py-2.5 shadow-[0_0_24px_rgba(244,63,94,0.35)] transition hover:brightness-110">
            EMERGENCY STOP
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {stats.map(({ icon: Icon, label, value, sub }) => (
            <div key={label} className="rounded-2xl border border-slate-800 bg-[#0d1426]/70 p-4">
              <Icon size={16} className="text-cyan-300 mb-2" />
              <div className="text-xl font-semibold text-slate-100">{value}</div>
              <div className="text-xs text-slate-400">{label}</div>
              <div className="text-[10px] text-slate-600">{sub}</div>
            </div>
          ))}
        </div>

        <GesturePanel />

        <div className="rounded-2xl border border-slate-800 bg-[#0d1426]/70 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Shield size={16} className="text-cyan-300" />
            <h3 className="text-sm font-semibold text-slate-200">Permission tier</h3>
          </div>
          <div className="flex gap-2 flex-wrap">
            {tiers.map((t) => (
              <button key={t} onClick={() => onTierChange(t)}
                className={`px-4 py-2 rounded-xl text-sm transition-colors ${tier === t ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/30' : 'text-slate-400 hover:bg-slate-800/60 border border-transparent'}`}>
                {t}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500 mt-3 leading-relaxed">
            <b className="text-slate-400">OBSERVE</b> — ANIS can only read and show information.{' '}
            <b className="text-slate-400">ASSIST</b> — ANIS prepares actions but asks before executing.{' '}
            <b className="text-slate-400">EXECUTE</b> — ANIS performs approved actions on this device automatically.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0d1426]/70 p-5">
          <div className="flex items-center gap-2 mb-3">
            <ShieldAlert size={16} className="text-amber-300" />
            <h3 className="text-sm font-semibold text-slate-200">Action audit log</h3>
          </div>
          {audit.length === 0 && <p className="text-xs text-slate-600">No actions recorded yet.</p>}
          <div className="space-y-1.5">
            {audit.map((a) => (
              <div key={a.id} className="flex items-center gap-3 text-xs text-slate-400 border-b border-slate-800/50 pb-1.5">
                <span className="text-slate-500">{new Date(a.created_at).toLocaleTimeString()}</span>
                <span className="text-slate-200 font-medium">{a.action_type}</span>
                <span className="text-slate-600">{a.permission_tier}</span>
                <span className={a.result === 'ok' ? 'text-emerald-400' : 'text-rose-400'}>{a.result}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-2xl border border-cyan-500/15 bg-cyan-500/5 p-4 text-xs text-slate-400 leading-relaxed">
          <Camera size={15} className="text-cyan-300 mt-0.5 shrink-0" />
          Gesture control runs fully in your browser — camera frames never leave this device. Camera is off unless you start it.
        </div>
      </div>
    </div>
  );
}
