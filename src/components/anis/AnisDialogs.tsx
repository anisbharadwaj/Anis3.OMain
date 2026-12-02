import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { AnisSettings } from "@/lib/anis-store";

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: AnisSettings;
  onChange: (next: AnisSettings) => void;
}

export function SettingsDialog({ open, onOpenChange, settings, onChange }: SettingsDialogProps) {
  const [voices, setVoices] = useState<string[]>([]);

  useEffect(() => {
    if (!open || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const load = () => setVoices(window.speechSynthesis.getVoices().map((v) => v.name));
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="hud-title text-base">ANIS SETTINGS</DialogTitle>
          <DialogDescription>Configure voice output and gesture sensitivity.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-xs">
          <label className="flex items-center justify-between gap-3">
            <span>Spoken AI replies (TTS)</span>
            <input
              type="checkbox"
              checked={settings.speakReplies}
              onChange={(e) => onChange({ ...settings, speakReplies: e.target.checked })}
              className="h-4 w-4 accent-primary"
            />
          </label>

          <div className="space-y-1">
            <label htmlFor="anis-voice" className="hud-label block text-[10px]">
              SYSTEM VOICE
            </label>
            <select
              id="anis-voice"
              value={settings.voiceName}
              onChange={(e) => onChange({ ...settings, voiceName: e.target.value })}
              className="h-9 w-full rounded-md border border-input bg-secondary/50 px-2.5 text-xs text-foreground"
            >
              <option value="">Default system voice</option>
              {voices.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="hud-label text-[10px]">SPEECH RATE</span>
              <span className="font-mono">{settings.speechRate.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.5}
              step={0.05}
              value={settings.speechRate}
              onChange={(e) => onChange({ ...settings, speechRate: Number(e.target.value) })}
              className="w-full accent-primary"
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function HelpDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="hud-title text-base">ANIS COMMAND GUIDE</DialogTitle>
          <DialogDescription>Voice commands, shortcuts, and hologram gestures.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2.5 text-xs text-muted-foreground">
          <p>
            <strong className="text-foreground">Tap the Core</strong> — Start or stop microphone voice recognition.
          </p>
          <p>
            <strong className="text-foreground">“Task: buy milk”</strong> — Say or type this to automatically add a task.
          </p>
          <p>
            <strong className="text-foreground">Ctrl + Alt + S</strong> — Emergency STOP: halts voice, camera, gestures, and active AI generation.
          </p>
          <p>
            <strong className="text-foreground">Ctrl + K</strong> — Open the Command Palette to jump between all 9 operating modes and 20 specialized agents.
          </p>
          <p>
            <strong className="text-foreground">Hologram Suit</strong> — Open from the left panel to detach, snap back, rotate, or charge-blast all 16 suit modules with your hands or mouse.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function InstallDialog({
  open,
  onOpenChange,
  canNativeInstall,
  onNativeInstall,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canNativeInstall: boolean;
  onNativeInstall: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="hud-title text-base">INSTALL ANIS ON PC</DialogTitle>
          <DialogDescription>Run ANIS 3.0 in its own standalone desktop window.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-xs text-muted-foreground">
          {canNativeInstall ? (
            <button
              type="button"
              onClick={onNativeInstall}
              className="hud-glow-btn w-full rounded-md py-2 text-xs font-semibold"
            >
              Install ANIS Desktop App
            </button>
          ) : (
            <ol className="list-decimal space-y-1.5 pl-4">
              <li>Open this app in Microsoft Edge or Google Chrome on desktop.</li>
              <li>Click the <strong className="text-foreground">Install app</strong> icon in the address bar (or Menu → Apps → Install this site as an app).</li>
              <li>Pin ANIS 3.0 to your desktop or Start menu for one-click launch.</li>
            </ol>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}