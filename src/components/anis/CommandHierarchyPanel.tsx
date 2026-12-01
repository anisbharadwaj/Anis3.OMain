import { useState } from "react";
import { Crown, Eye, ListChecks, UserCog } from "lucide-react";
import { ANIS_AGENTS } from "@/lib/anis-agents";

type Rank = "OWNER" | "LEADER" | "MANAGER" | "INSPECTOR" | "AGENT";

interface ChainEntry {
  rank: Rank;
  name: string;
  title: string;
  duties: string;
  icon: typeof Crown;
  accent: string;
}

export const CHAIN_OF_COMMAND: ChainEntry[] = [
  {
    rank: "OWNER",
    name: "Anis Bharadwaj",
    title: "Owner of ANIS 3.0",
    duties:
      "Full authority over every agent, mode, setting and approval. Only the Owner can change the EXECUTE tier, revoke agents or unlock protected settings.",
    icon: Crown,
    accent: "text-amber-300",
  },
  {
    rank: "LEADER",
    name: "ANIS Core (Leader)",
    title: "AI Leader of the swarm",
    duties:
      "Routes every request, decomposes goals into tasks, assigns agents, holds the single central Gemini brain link and gives the final synthesized answer.",
    icon: UserCog,
    accent: "text-primary",
  },
  {
    rank: "MANAGER",
    name: "Workflow Manager",
    title: "Work completion manager",
    duties:
      "Tracks every task from NEW to COMPLETED, checks work is actually done (not just claimed), escalates blockers and reports progress to the Leader.",
    icon: ListChecks,
    accent: "text-emerald-400",
  },
  {
    rank: "INSPECTOR",
    name: "QA Inspector",
    title: "Independent inspector",
    duties:
      "Audits finished work, verifies outputs, runs permission/security checks and files inspection reports back to the Leader before anything is marked done.",
    icon: Eye,
    accent: "text-cyan-300",
  },
];

function agentRank(id: string): Rank {
  if (id === "orchestrator") return "LEADER";
  if (id === "qa-security" || id === "data-analyst") return "INSPECTOR";
  if (id === "notification-hub" || id === "scheduler") return "MANAGER";
  return "AGENT";
}

export function CommandHierarchyPanel() {
  const [selected, setSelected] = useState<Rank>("OWNER");
  const entry = CHAIN_OF_COMMAND.find((c) => c.rank === selected) ?? CHAIN_OF_COMMAND[0];
  const agentsUnder = ANIS_AGENTS.filter((a) => agentRank(a.id) === (selected === "OWNER" ? "AGENT" : selected));

  return (
    <div className="flex flex-col gap-3">
      <section className="hud-card p-3.5">
        <div className="mb-2 flex items-center gap-1.5">
          <Crown className="h-3.5 w-3.5 text-amber-300" />
          <span className="hud-label">CHAIN OF COMMAND</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {CHAIN_OF_COMMAND.map((c) => (
            <button
              key={c.rank}
              type="button"
              onClick={() => setSelected(c.rank)}
              className={`rounded-md border px-2 py-2 text-left transition-colors ${
                selected === c.rank
                  ? "border-primary bg-accent"
                  : "border-border bg-secondary/30 hover:border-primary/40"
              }`}
            >
              <c.icon className={`mb-1 h-4 w-4 ${c.accent}`} />
              <div className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground">{c.rank}</div>
              <div className="truncate text-[11px] font-medium text-foreground">{c.name}</div>
            </button>
          ))}
        </div>

        <div className="mt-3 rounded-md border border-border/70 bg-secondary/20 p-3">
          <div className={`text-xs font-semibold ${entry.accent}`}>{entry.name}</div>
          <div className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground">{entry.title.toUpperCase()}</div>
          <p className="mt-2 text-[11px] leading-relaxed text-foreground/85">{entry.duties}</p>
        </div>
      </section>

      <section className="hud-card p-3.5">
        <div className="hud-label mb-2">
          {selected === "OWNER" ? "ALL SWARM AGENTS UNDER OWNER AUTHORITY" : `${selected} ROLE — AGENTS ON DUTY`}
        </div>
        {agentsUnder.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">No fixed agents on this rank — this rank commands the others.</p>
        ) : (
          <div className="hud-scroll max-h-52 space-y-1 overflow-y-auto">
            {agentsUnder.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between gap-2 rounded border border-border/50 bg-secondary/20 px-2.5 py-1.5"
              >
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-medium text-foreground">{a.name}</div>
                  <div className="truncate text-[10px] text-muted-foreground">{a.role}</div>
                </div>
                <span className="shrink-0 font-mono text-[9px] text-primary">{a.tier}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="px-1 text-[10px] leading-relaxed text-muted-foreground">
        Every request flows: you (Owner) → ANIS Leader decomposes and assigns → Manager verifies progress →
        Inspector audits results → Leader reports back to you. No agent may promote itself or approve its own work.
      </p>
    </div>
  );
}
