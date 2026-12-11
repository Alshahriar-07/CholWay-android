import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Bot, MessageCircle, Sparkles, X } from 'lucide-react';
import { useApp } from '../state/AppProvider';
import { Avatar, Badge, DataNote } from './ui';
import type { AssistantMessage } from '../lib/types';
import { MODEL_VERSION } from '../lib/traffic';

const SUGGESTIONS = [
  'Route to Gulshan 2',
  'Rickshaw to New Market',
  'How is traffic now?',
  'কাছের হাসপাতাল',
  'Weather in Chattogram',
];

export default function AssistantPanel() {
  const {
    assistantOpen,
    setAssistantOpen,
    messages,
    sendAssistant,
    user,
    chooseDestinationById,
    setView,
    openIncidentComposer,
    setShareDialog,
  } = useApp();
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (assistantOpen) {
      window.setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }), 80);
      inputRef.current?.focus();
    }
  }, [assistantOpen, messages.length]);

  if (!assistantOpen) return null;

  const send = (text: string) => {
    if (!text.trim()) return;
    sendAssistant(text);
    setInput('');
  };

  const handleAction = (action: NonNullable<AssistantMessage['actions']>[number]) => {
    if (action.kind === 'destination') {
      chooseDestinationById(action.value);
      setAssistantOpen(false);
    } else if (action.kind === 'view') {
      setView(action.value === 'traffic' || action.value === 'incidents' ? (action.value === 'incidents' ? 'activity' : 'map') : 'navigate');
      setAssistantOpen(false);
    } else if (action.kind === 'report') {
      openIncidentComposer();
      setAssistantOpen(false);
    } else if (action.kind === 'share') {
      setShareDialog('route');
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex justify-end">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px] animate-fade-in" onClick={() => setAssistantOpen(false)} />
      <div className="relative flex h-full w-full flex-col border-l border-line bg-surface shadow-float animate-slide-in sm:w-[420px]">
        <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-accentSoft text-accent">
              <Bot size={17} />
            </div>
            <div>
              <div className="flex items-center gap-1.5 font-display text-[14px] font-semibold text-fg">
                TrafficMind <Sparkles size={12} className="text-accent" />
              </div>
              <div className="text-[10px] text-muted">Grounded navigation assistant · EN / বাংলা</div>
            </div>
          </div>
          <button
            onClick={() => setAssistantOpen(false)}
            className="grid h-8 w-8 place-items-center rounded-full border border-line text-muted transition hover:text-fg"
            aria-label="Close assistant"
          >
            <X size={15} />
          </button>
        </div>

        <div ref={scrollRef} className="scroll-thin flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : ''}`}>
              {msg.role === 'assistant' && (
                <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-accentSoft text-accent">
                  <MessageCircle size={13} />
                </div>
              )}
              <div className={`max-w-[85%] ${msg.role === 'user' ? 'text-right' : ''}`}>
                <div
                  className={`inline-block rounded-2xl px-3.5 py-2.5 text-left text-[12px] leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-accent text-[#101114]'
                      : 'border border-line bg-elevated text-fg'
                  }`}
                >
                  <p>{msg.text}</p>
                  {msg.bn && msg.bn !== msg.text && (
                    <p className={`mt-1.5 border-t pt-1.5 text-[11px] leading-relaxed ${msg.role === 'user' ? 'border-black/10 text-[#101114]/80' : 'border-line text-muted'}`}>
                      {msg.bn}
                    </p>
                  )}
                </div>
                {msg.dataNote && (
                  <div className="mt-1.5 px-1">
                    <DataNote>{msg.dataNote}</DataNote>
                  </div>
                )}
                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.actions.map((action, i) => (
                      <button
                        key={`${action.kind}-${i}`}
                        onClick={() => handleAction(action)}
                        className="rounded-full border border-accent/30 bg-accentSoft px-2.5 py-1 text-[10px] font-semibold text-accent transition hover:bg-accent/20"
                      >
                        {action.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {msg.role === 'user' && <Avatar name={user?.name ?? 'You'} size={28} />}
            </div>
          ))}
        </div>

        <div className="border-t border-line px-4 pb-4 pt-3 safe-bottom">
          <div className="mb-2 flex gap-1.5 overflow-x-auto no-scrollbar">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                className="shrink-0 rounded-full border border-line bg-elevated px-2.5 py-1 text-[10px] font-medium text-muted transition hover:text-fg"
              >
                {s}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-center gap-2 rounded-xl border border-line bg-elevated px-3 py-2"
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about routes, traffic, rickshaws…"
              className="hide-caret min-w-0 flex-1 bg-transparent text-[12px] text-fg outline-none placeholder:text-muted"
              aria-label="Message the assistant"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-accent text-[#101114] transition disabled:opacity-40"
              aria-label="Send message"
            >
              <ArrowUp size={14} />
            </button>
          </form>
          <div className="mt-2 flex items-center justify-between gap-2">
            <Badge tone="neutral">{MODEL_VERSION}</Badge>
            <span className="text-[9px] text-muted">On-device · no invented live data</span>
          </div>
        </div>
      </div>
    </div>
  );
}
