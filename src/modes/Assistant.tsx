import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Send, Mic, MicOff, Square, History, Plus, Copy, Check, Volume2, VolumeX,
  Loader2, AlertTriangle, Search, Trash2, Brain,
} from 'lucide-react';
import AnisFace from '@/components/AnisFace';
import { faceState, type Mood } from '@/lib/face';
import { brain, streamChat, supabase, type GeminiStatus } from '@/lib/supabase';
import { renderMarkdown } from '@/lib/markdown';
import { sttSupported, createSTT, speak, stopSpeaking } from '@/lib/voice';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
  latency_ms?: number | null;
  input_tokens?: number | null;
  output_tokens?: number | null;
}

interface Chat {
  id: string;
  title: string;
  model: string;
  persona: string;
}

const MODELS_FALLBACK = ['gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-1.5-flash'];

interface VoicePrefs { rate: number; pitch: number; voiceName: string }

export default function Assistant({ status, systemPrompt, voicePrefs }: { status: GeminiStatus; systemPrompt: string; voicePrefs: VoicePrefs }) {
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChat, setActiveChat] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [mood, setMood] = useState<Mood>('idle');
  const [error, setError] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [search, setSearch] = useState('');
  const [model, setModel] = useState(status.models[0] ?? MODELS_FALLBACK[0]);
  const [copied, setCopied] = useState<string | null>(null);
  const [ttsOn, setTtsOn] = useState(true);
  const [listening, setListening] = useState(false);
  const [latency, setLatency] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<ReturnType<typeof createSTT>>(null);

  const models = status.models.length > 0 ? status.models : MODELS_FALLBACK;

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, streaming]);

  // Load chat list
  const loadChats = useCallback(async () => {
    const { data } = await supabase.from('chats').select('*').order('updated_at', { ascending: false }).limit(50);
    if (data) setChats(data as Chat[]);
  }, []);
  useEffect(() => { loadChats(); }, [loadChats]);

  const openChat = async (id: string) => {
    setActiveChat(id);
    setShowHistory(false);
    const { data: chat } = await supabase.from('chats').select('*').eq('id', id).maybeSingle();
    if (chat?.model) setModel(chat.model);
    const { data: msgs } = await supabase.from('messages').select('*').eq('chat_id', id).order('created_at');
    setMessages((msgs ?? []) as unknown as ChatMessage[]);
  };

  const newChat = () => { setActiveChat(null); setMessages([]); setError(''); };

  const deleteChat = async (id: string) => {
    await supabase.from('chats').delete().eq('id', id);
    if (activeChat === id) newChat();
    loadChats();
  };

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || streaming) return;
    setError('');
    setLatency(null);

    let chatId = activeChat;
    if (!chatId) {
      const { data: chat, error: chatErr } = await supabase
        .from('chats').insert({ title: content.slice(0, 60), model }).select().maybeSingle();
      if (chatErr || !chat) { setError('Could not start a conversation.'); return; }
      chatId = (chat as Chat).id;
      setActiveChat(chatId);
      loadChats();
    }

    const userMsg: ChatMessage = { id: crypto.randomUUID(), role: 'user', content };
    setMessages((m) => [...m, userMsg]);
    await supabase.from('messages').insert({ chat_id: chatId, role: 'user', content });
    setInput('');
    setStreaming(true);
    setMood('thinking');

    const assistantId = crypto.randomUUID();
    setMessages((m) => [...m, { id: assistantId, role: 'assistant', content: '' }]);

    const history = [...messages, userMsg].map((m) => ({ role: m.role, content: m.content }));
    const started = performance.now();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    let full = '';
    let tokens: { in: number | null; out: number | null } = { in: null, out: null };
    try {
      const result = await streamChat(
        { model, system: systemPrompt, messages: history },
        (chunk) => {
          full += chunk;
          setMood('speaking');
          setMessages((m) => m.map((x) => (x.id === assistantId ? { ...x, content: full } : x)));
        },
        ctrl.signal
      );
      tokens = { in: result.input_tokens, out: result.output_tokens };
      const elapsed = Math.round(performance.now() - started);
      setLatency(elapsed);
      setMessages((m) => m.map((x) =>
        x.id === assistantId
          ? { ...x, content: full, model, latency_ms: elapsed, input_tokens: result.input_tokens, output_tokens: result.output_tokens }
          : x
      ));
      await supabase.from('messages').insert({
        chat_id: chatId, role: 'assistant', content: full, model,
        latency_ms: elapsed, input_tokens: result.input_tokens, output_tokens: result.output_tokens,
      });
      if (ttsOn && full) {
        speak(full, { rate: voicePrefs.rate, pitch: voicePrefs.pitch, voiceName: voicePrefs.voiceName }, (s) => setMood(s === 'speaking' ? 'speaking' : 'idle'));
      } else {
        setMood('idle');
      }
      // refresh chat title preview
      loadChats();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Something went wrong.';
      if (msg.includes('aborted')) {
        setMood('idle');
      } else {
        setError(msg.includes('quota') || msg.includes('429') ? 'QUOTA LIMIT — free-tier quota reached, try again shortly.' : msg);
        setMood('error');
        setMessages((m) => m.filter((x) => x.id !== assistantId || x.content));
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const stop = () => { abortRef.current?.abort(); stopSpeaking(); setStreaming(false); setMood('idle'); };

  const toggleMic = () => {
    if (listening) { recRef.current?.stop(); setListening(false); setMood('idle'); return; }
    if (!sttSupported()) { setError('Speech recognition is not supported in this browser. Chrome or Edge recommended.'); return; }
    const rec = createSTT('en-US', (text) => { send(text); }, () => setListening(false));
    if (!rec) return;
    recRef.current = rec;
    try { rec.start(); setListening(true); setMood('listening'); setError(''); } catch { setListening(false); }
  };

  const copy = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 1500);
  };

  const filtered = chats.filter((c) => c.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="flex h-full min-h-0">
      {/* History sidebar */}
      {showHistory && (
        <div className="w-72 shrink-0 border-r border-slate-800/60 bg-[#070b16]/70 backdrop-blur flex flex-col">
          <div className="p-3 border-b border-slate-800/60 flex gap-2 items-center">
            <Search size={14} className="text-slate-500" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search history"
              className="bg-transparent outline-none text-sm text-slate-200 flex-1 placeholder:text-slate-600" />
            <button onClick={newChat} title="New chat" className="text-cyan-300 hover:text-cyan-200"><Plus size={16} /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filtered.length === 0 && <p className="text-slate-600 text-xs p-3">No conversations yet.</p>}
            {filtered.map((c) => (
              <div key={c.id}
                className={`group flex items-center gap-1 rounded-lg px-3 py-2 text-sm cursor-pointer transition-colors ${activeChat === c.id ? 'bg-cyan-500/10 text-cyan-200' : 'text-slate-300 hover:bg-slate-800/50'}`}
                onClick={() => openChat(c.id)}>
                <span className="flex-1 truncate">{c.title}</span>
                <button onClick={(e) => { e.stopPropagation(); deleteChat(c.id); }}
                  className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-rose-400 transition-opacity"><Trash2 size={13} /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main chat column */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex items-center gap-3 px-4 py-2.5 border-b border-slate-800/60">
          <button onClick={() => setShowHistory((s) => !s)}
            className="p-2 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800/50 transition-colors" title="History">
            <History size={17} />
          </button>
          <button onClick={newChat}
            className="p-2 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800/50 transition-colors" title="New chat">
            <Plus size={17} />
          </button>
          <select value={model} onChange={(e) => setModel(e.target.value)}
            className="bg-[#0d1426] border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-300 outline-none focus:border-cyan-500">
            {models.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          {latency !== null && <span className="text-[11px] text-slate-500">{latency} ms{messages.at(-1)?.output_tokens != null ? ` · ${messages.at(-1)!.output_tokens} tok` : ''}</span>}
          <div className="flex-1" />
          <button onClick={() => { setTtsOn((t) => !t); stopSpeaking(); }}
            className={`p-2 rounded-lg transition-colors ${ttsOn ? 'text-cyan-300 hover:bg-slate-800/50' : 'text-slate-600 hover:bg-slate-800/50'}`} title={ttsOn ? 'Voice replies on' : 'Voice replies muted'}>
            {ttsOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-6">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center gap-4">
              <div className="w-52 h-52"><AnisFace mood={mood} className="w-full h-full" /></div>
              <h2 className="text-xl text-slate-200 font-medium">Hello, I'm ANIS</h2>
              <p className="text-slate-500 text-sm max-w-sm">Ask me anything — research, study, ideas, code. I stream answers with my Gemini brain and can speak them aloud.</p>
            </div>
          )}
          {messages.length > 0 && (
            <div className="max-w-3xl mx-auto space-y-5">
              {messages.map((m) => (
                <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : ''}`}>
                  {m.role === 'assistant' && (
                    <div className="w-9 h-9 shrink-0 rounded-full bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center">
                      <Brain size={16} className="text-cyan-300" />
                    </div>
                  )}
                  <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${m.role === 'user' ? 'bg-cyan-600/20 border border-cyan-500/25 text-cyan-50' : 'bg-[#0d1426]/80 border border-slate-800 text-slate-200'}`}>
                    {m.role === 'assistant' ? (
                      streaming && m.id === messages.at(-1)?.id && !m.content ? (
                        <span className="flex items-center gap-2 text-slate-400 text-sm"><Loader2 size={14} className="animate-spin" /> Thinking…</span>
                      ) : (
                        <div className="md-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(m.content) }} />
                      )
                    ) : m.content}
                    {m.role === 'assistant' && m.content && (
                      <div className="flex items-center gap-2 mt-2 opacity-60 hover:opacity-100 transition-opacity">
                        <button onClick={() => copy(m.content, m.id)} className="text-slate-400 hover:text-cyan-300 flex items-center gap-1 text-xs">
                          {copied === m.id ? <Check size={12} /> : <Copy size={12} />} {copied === m.id ? 'Copied' : 'Copy'}
                        </button>
                        {m.model && <span className="text-[10px] text-slate-600">{m.model}</span>}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {error && (
                <div className="flex items-center gap-2 text-amber-300 text-sm bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-3">
                  <AlertTriangle size={15} /> {error}
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        <div className="p-4">
          <div className="max-w-3xl mx-auto flex items-end gap-2 rounded-2xl border border-slate-800 bg-[#0d1426]/80 focus-within:border-cyan-500/50 transition-colors p-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } }}
              placeholder={listening ? 'Listening…' : 'Ask ANIS anything…  (Enter to send, Shift+Enter for new line)'}
              rows={Math.min(4, input.split('\n').length)}
              className="flex-1 bg-transparent outline-none resize-none text-slate-100 px-3 py-2 placeholder:text-slate-600"
            />
            <button onClick={toggleMic}
              className={`p-2.5 rounded-xl transition-colors ${listening ? 'bg-emerald-500/20 text-emerald-300 animate-pulse' : 'text-slate-400 hover:text-cyan-300 hover:bg-slate-800/60'}`} title="Voice input">
              {listening ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
            {streaming ? (
              <button onClick={stop} className="p-2.5 rounded-xl bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 transition-colors" title="Stop">
                <Square size={18} />
              </button>
            ) : (
              <button onClick={() => send(input)} disabled={!input.trim()}
                className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-30 disabled:hover:bg-cyan-500/15 transition-colors" title="Send">
                <Send size={18} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
