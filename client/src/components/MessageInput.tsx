import { useState, KeyboardEvent, FormEvent, useRef, useEffect } from 'react';
import { Send } from 'lucide-react';

interface MessageInputProps {
  onSend: (text: string) => void;
  disabled?: boolean;
}

const MAX_LENGTH = 2000;

export function MessageInput({ onSend, disabled }: MessageInputProps) {
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  function handleSubmit(e?: FormEvent) {
    e?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText('');
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  const isOverLimit = text.length > MAX_LENGTH;
  const remaining = MAX_LENGTH - text.length;

  return (
    <form
      onSubmit={handleSubmit}
      className="px-4 pb-4 pt-2"
    >
      <div
        className={`
          flex items-end gap-2 bg-slate-700/50 border rounded-2xl px-4 py-3
          transition-all duration-200
          ${isOverLimit
            ? 'border-red-500/70 focus-within:ring-1 focus-within:ring-red-500'
            : 'border-slate-600/50 focus-within:ring-1 focus-within:ring-indigo-500 focus-within:border-indigo-500'
          }
        `}
      >
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message… (Enter to send, Shift+Enter for newline)"
          rows={1}
          disabled={disabled}
          className="
            flex-1 bg-transparent resize-none text-slate-100 placeholder-slate-500
            text-sm leading-relaxed outline-none
            disabled:opacity-50 disabled:cursor-not-allowed
            max-h-40 overflow-y-auto scrollbar-thin
          "
          aria-label="Message input"
        />

        <div className="flex items-center gap-2 flex-shrink-0 mb-0.5">
          {/* Character count (show when nearing limit) */}
          {text.length > MAX_LENGTH * 0.8 && (
            <span
              className={`text-xs ${isOverLimit ? 'text-red-400' : 'text-slate-500'}`}
            >
              {remaining < 0 ? `-${Math.abs(remaining)}` : remaining}
            </span>
          )}

          <button
            type="submit"
            disabled={!text.trim() || isOverLimit || disabled}
            className="
              flex items-center justify-center w-8 h-8 rounded-xl
              bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700
              text-white transition-all duration-200
              disabled:opacity-40 disabled:cursor-not-allowed
              focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 focus:ring-offset-slate-700
            "
            aria-label="Send message"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </form>
  );
}
