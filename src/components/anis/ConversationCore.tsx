import { useEffect, useRef, useState } from "react";
import { ArrowUp, Download, Mic, MicOff, Trash2, Volume2, VolumeX } from "lucide-react";
import type { ChatMessage } from "@/lib/anis-store";

interface ConversationCoreProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  isListening: boolean;
  speakReplies: boolean;
  onToggleSpeak: () => void;
  onToggleVoice: () => void;
  onSend: (text: string) => void;
  onClear: () => void;
  onExportChat: () => void;
  compact?: boolean;
}

export function ConversationCore({
  messages,
  isStreaming,
  isListening,
  speakReplies,
  onToggleSpeak,
  onToggleVoice,
  onSend,
  onClear,
  onExportChat,
  compact = false,
}: ConversationCoreProps) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isStreaming]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    setInput("");
    onSend(trimmed);
  };

  return (
    <section className={`hud-card flex flex-col p-3.5 ${compact ? "min-h-[250px]" : "flex-1 min-h-[380px]"}`}>
      <div className="mb-3 flex items-center justify-between">
        <span className="hud-label">CONVERSATION CORE</span>
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <button
            type="button"
            onClick={onToggleSpeak}
            title={speakReplies ? "Mute spoken replies" : "Enable spoken replies"}
            aria-label={speakReplies ? "Mute spoken replies" : "Enable spoken replies"}
            className="rounded p-1 transition-colors hover:bg-secondary hover:text-foreground"
          >
            {speakReplies ? <Volume2 className="h-3.5 w-3.5 text-primary" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onExportChat}
            title="Download chat transcript"
            aria-label="Download chat transcript"
            className="rounded p-1 transition-colors hover:bg-secondary hover:text-foreground"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClear}
            title="Clear conversation"
            aria-label="Clear conversation"
            className="rounded p-1 transition-colors hover:bg-secondary hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="hud-scroll flex-1 space-y-3 overflow-y-auto pr-1">
        {messages.map((msg) => (
          <div key={msg.id} className={msg.role === "user" ? "text-right" : "text-left"}>
            <div className="mb-1 font-mono text-[10px] tracking-[0.16em] text-primary">
              {msg.role === "assistant" ? "ANIS" : "YOU"}
            </div>
            <div
              className={`inline-block max-w-[95%] whitespace-pre-wrap rounded-md border px-3 py-2 text-left text-xs leading-relaxed ${
                msg.role === "assistant"
                  ? "border-border bg-secondary/50 text-foreground"
                  : "border-primary/40 bg-accent/70 text-foreground"
              }`}
            >
              {msg.content || (isStreaming ? "…" : "")}
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleVoice}
          aria-label={isListening ? "Stop voice input" : "Start voice input"}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition-colors ${
            isListening
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-secondary/60 text-primary hover:bg-secondary"
          }`}
        >
          {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask ANIS anything..."
          aria-label="Message ANIS"
          className="h-9 min-w-0 flex-1 rounded-md border border-input bg-secondary/40 px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
        />
        <button
          type="submit"
          disabled={isStreaming || !input.trim()}
          aria-label="Send message"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-primary/40 bg-accent text-primary transition-colors hover:bg-primary hover:text-primary-foreground disabled:opacity-40"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      </form>
    </section>
  );
}