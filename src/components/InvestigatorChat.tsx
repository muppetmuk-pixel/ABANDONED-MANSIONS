import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Compass, ExternalLink, MessageSquare, Trash2 } from 'lucide-react';
import type { ChatGraphAction, ChatMessage } from '../types/osint';

interface InvestigatorChatProps {
  messages: ChatMessage[];
  busy: boolean;
  selectedContextLabel: string | null;
  onSendMessage: (text: string) => void;
  onClearChat: () => void;
  onTriggerAction: (action: ChatGraphAction) => void;
}

const STARTER_PROMPTS = [
  'Summarize the locations and coordinates of all scraped properties',
  'Scrape 2026 Auckland mortgagee land notices',
  'Find abandoned or Crown-disclaimed properties from 2025',
  'Which lenders or law firms appear across multiple properties?',
];

function renderFormattedText(content: string): React.ReactNode {
  const lines = content.split('\n');
  return lines.map((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return <div key={idx} className="h-1.5" />;
    }

    const isBullet = /^[-*•]\s+/.test(trimmed);
    const cleanLine = isBullet ? trimmed.replace(/^[-*•]\s+/, '') : trimmed;

    // Render **bold** segments safely without raw HTML injection
    const parts = cleanLine.split(/(\*\*[^*]+\*\*)/g);
    const rendered = parts.map((part, pIdx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={pIdx} className="font-semibold text-slate-100">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={pIdx}>{part}</React.Fragment>;
    });

    if (isBullet) {
      return (
        <div key={idx} className="flex gap-2 pl-1">
          <span className="text-amber-400 shrink-0">·</span>
          <span>{rendered}</span>
        </div>
      );
    }

    return (
      <p key={idx} className="leading-relaxed">
        {rendered}
      </p>
    );
  });
}

export const InvestigatorChat: React.FC<InvestigatorChatProps> = ({
  messages,
  busy,
  selectedContextLabel,
  onSendMessage,
  onClearChat,
  onTriggerAction,
}) => {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, busy]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || busy) return;
    setInput('');
    onSendMessage(trimmed);
  };

  return (
    <aside className="w-full lg:w-[368px] shrink-0 flex flex-col border-t lg:border-t-0 lg:border-l border-slate-800 bg-[#0E1420] min-h-[340px] lg:min-h-0">
      {/* Chat Rail Header */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare size={15} className="text-amber-400 shrink-0" />
          <h2 className="text-sm font-semibold text-slate-100 truncate">Investigator Chat</h2>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClearChat}
            className="p-1.5 text-slate-500 hover:text-slate-200 rounded transition-colors cursor-pointer"
            title="Clear conversation"
            aria-label="Clear conversation"
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>

      {/* Active Selected Context Line */}
      {selectedContextLabel && (
        <div className="px-4 py-2 border-b border-slate-800/70 bg-[#0B0F17] text-[11px] text-slate-400 flex items-center gap-2">
          <Compass size={12} className="text-amber-400 shrink-0" />
          <span className="truncate">Context: {selectedContextLabel}</span>
        </div>
      )}

      {/* Conversation Stream */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-slate-200">
                Ask about any property, lender, or location
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                This assistant reads your live NZ Gazette graph and can run fresh scrapes, focus nodes, filter regions, or generate grounded location dossiers.
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-[11px] font-medium text-slate-500">Suggested queries</div>
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={busy}
                  onClick={() => onSendMessage(prompt)}
                  className="w-full text-left px-3 py-2 text-xs text-slate-300 bg-[#0B0F17] hover:bg-slate-800/80 border border-slate-800 hover:border-slate-700 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`space-y-2 ${msg.role === 'user' ? 'pl-6' : 'pr-1'}`}
            >
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span className={msg.role === 'user' ? 'text-slate-400' : 'text-amber-400 font-medium'}>
                  {msg.role === 'user' ? 'You' : 'Investigator'}
                </span>
                <span className="font-mono tabular-nums">{msg.timestamp}</span>
              </div>

              <div
                className={`text-xs rounded-md px-3.5 py-2.5 space-y-1.5 ${
                  msg.role === 'user'
                    ? 'bg-slate-800/90 text-slate-100 border border-slate-700/70'
                    : 'bg-[#0B0F17] text-slate-300 border border-slate-800'
                }`}
              >
                {renderFormattedText(msg.content)}
              </div>

              {/* Graph Actions Executed by Chatbot */}
              {msg.actions && msg.actions.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {msg.actions.map((action, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onTriggerAction(action)}
                      className="px-2.5 py-1 text-[11px] font-medium text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded transition-colors cursor-pointer"
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Verified Sources */}
              {msg.sources && msg.sources.length > 0 && (
                <div className="space-y-1 pt-0.5">
                  {msg.sources
                    .filter((s) => s.uri.startsWith('https://') || s.uri.startsWith('http://'))
                    .slice(0, 4)
                    .map((src, i) => (
                      <a
                        key={i}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-[11px] text-sky-400 hover:underline truncate"
                      >
                        <ExternalLink size={10} className="shrink-0" />
                        <span className="truncate">{src.title}</span>
                      </a>
                    ))}
                </div>
              )}
            </div>
          ))
        )}

        {busy && (
          <div className="space-y-1.5">
            <div className="text-[11px] text-amber-400 font-medium">Investigator</div>
            <div className="text-xs text-slate-400 bg-[#0B0F17] border border-slate-800 rounded-md px-3.5 py-2.5">
              Analyzing graph entities and running tools...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Composer */}
      <form onSubmit={handleSubmit} className="p-3 border-t border-slate-800 bg-[#0B0F17]">
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder="Ask about locations, run a scrape, or pivot..."
            className="flex-1 resize-none bg-[#0E1420] border border-slate-800 focus:border-amber-500/60 rounded-md px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="p-2.5 rounded-md bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
            aria-label="Send message"
            title="Send message"
          >
            <ArrowUp size={15} />
          </button>
        </div>
      </form>
    </aside>
  );
};
