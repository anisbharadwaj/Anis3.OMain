import { useState } from "react";
import { Bot, Command, Download, Mic, OctagonX, Search, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ANIS_AGENTS } from "@/lib/anis-agents";
import type { AnisMode } from "@/lib/anis-store";

interface CommandPaletteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectMode: (mode: AnisMode) => void;
  onRunAgent: (agentName: string, mode: AnisMode, prompt: string) => void;
  onToggleVoice: () => void;
  onEmergencyStop: () => void;
  onExportData: () => void;
}

const MODE_ITEMS: Array<{ id: AnisMode; label: string }> = [
  { id: "assistant", label: "1. Assistant & Voice Hub" },
  { id: "studio", label: "2. AI Studio" },
  { id: "video", label: "3. Video Studio" },
  { id: "pc", label: "4. PC Control & Gestures" },
  { id: "research", label: "5. Professor & Research Mode" },
  { id: "dev", label: "6. Developer Lab" },
  { id: "productivity", label: "7. Productivity & 20 Agents" },
  { id: "social", label: "8. Social & Communication Hub" },
  { id: "settings", label: "9. Settings, Security & Approvals" },
];

export function CommandPaletteDialog({
  open,
  onOpenChange,
  onSelectMode,
  onRunAgent,
  onToggleVoice,
  onEmergencyStop,
  onExportData,
}: CommandPaletteDialogProps) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const modes = MODE_ITEMS.filter((m) => m.label.toLowerCase().includes(q));
  const agents = ANIS_AGENTS.filter(
    (a) => a.name.toLowerCase().includes(q) || a.role.toLowerCase().includes(q),
  );

  const closeAnd = (fn: () => void) => {
    onOpenChange(false);
    setQuery("");
    fn();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-card p-0 text-foreground sm:max-w-lg">
        <DialogHeader className="border-b border-border px-4 pt-4 pb-3">
          <DialogTitle className="hud-title flex items-center gap-2 text-sm">
            <Command className="h-4 w-4 text-primary" />
            ANIS COMMAND PALETTE
          </DialogTitle>
          <DialogDescription className="text-xs">
            Jump to any of the 9 modes, run any of the 20 agents, or trigger quick controls.
          </DialogDescription>
        </DialogHeader>

        <div className="border-b border-border px-4 py-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type a mode, agent name, or action..."
              className="h-9 w-full rounded-md border border-input bg-secondary/40 pr-3 pl-9 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        <div className="hud-scroll max-h-80 space-y-3 overflow-y-auto px-4 py-3 text-xs">
          <div>
            <div className="hud-label mb-1.5 text-[10px]">QUICK ACTIONS</div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => closeAnd(onToggleVoice)}
                className="flex items-center justify-center gap-1.5 rounded border border-border bg-secondary/40 py-1.5 hover:border-primary/50"
              >
                <Mic className="h-3.5 w-3.5 text-primary" />
                <span>Voice</span>
              </button>
              <button
                type="button"
                onClick={() => closeAnd(onExportData)}
                className="flex items-center justify-center gap-1.5 rounded border border-border bg-secondary/40 py-1.5 hover:border-primary/50"
              >
                <Download className="h-3.5 w-3.5 text-primary" />
                <span>Export JSON</span>
              </button>
              <button
                type="button"
                onClick={() => closeAnd(onEmergencyStop)}
                className="flex items-center justify-center gap-1.5 rounded border border-destructive/50 bg-destructive/15 py-1.5 text-destructive"
              >
                <OctagonX className="h-3.5 w-3.5" />
                <span>STOP</span>
              </button>
            </div>
          </div>

          {modes.length > 0 && (
            <div>
              <div className="hud-label mb-1.5 text-[10px]">OPERATING MODES ({modes.length})</div>
              <div className="space-y-1">
                {modes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => closeAnd(() => onSelectMode(m.id))}
                    className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left hover:bg-accent hover:text-accent-foreground"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {agents.length > 0 && (
            <div>
              <div className="hud-label mb-1.5 text-[10px]">SPECIALIZED AGENTS ({agents.length})</div>
              <div className="space-y-1">
                {agents.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => closeAnd(() => onRunAgent(a.name, a.mode, a.quickPrompt))}
                    className="flex w-full items-center justify-between gap-2 rounded px-2.5 py-1.5 text-left hover:bg-accent hover:text-accent-foreground"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Bot className="h-3.5 w-3.5 shrink-0 text-primary" />
                      <span className="truncate font-medium">{a.name}</span>
                      <span className="truncate text-[10px] text-muted-foreground">{a.role}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[9px] text-primary">{a.tier}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}