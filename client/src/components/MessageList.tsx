import { useEffect, useRef, useState, useCallback } from 'react';
import type { Message } from '../types/index.ts';
import { MessageItem } from './MessageItem.tsx';
import { ChevronDown } from 'lucide-react';

interface MessageListProps {
  messages: Message[];
  nickname: string;
  historyCount: number;
}

export function MessageList({ messages, nickname, historyCount }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [userScrolledUp, setUserScrolledUp] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Auto-scroll when messages arrive, unless user scrolled up
  useEffect(() => {
    if (!userScrolledUp) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      setUnreadCount(0);
    } else {
      // Count new messages while scrolled up
      setUnreadCount((n) => n + 1);
    }
  }, [messages.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const scrolledUp = distanceFromBottom > 100;
    setUserScrolledUp(scrolledUp);
    if (!scrolledUp) setUnreadCount(0);
  }, []);

  function scrollToBottom() {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    setUserScrolledUp(false);
    setUnreadCount(0);
  }

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-3">💬</div>
          <p className="text-slate-500 text-sm">
            No messages yet. Say hello!
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex-1 overflow-hidden">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="h-full overflow-y-auto py-4 space-y-1 scrollbar-thin"
      >
        {/* History divider */}
        {historyCount > 0 && messages.length > historyCount && (
          <div className="flex items-center gap-3 px-4 py-2">
            <div className="flex-1 h-px bg-slate-700/50" />
            <span className="text-xs text-slate-500 bg-slate-800 px-2 py-0.5 rounded-full border border-slate-700/50">
              — earlier messages —
            </span>
            <div className="flex-1 h-px bg-slate-700/50" />
          </div>
        )}

        {messages.map((msg, idx) => (
          <MessageItem
            key={msg.id}
            message={msg}
            isOwn={msg.nickname === nickname && msg.type === 'USER'}
            isHistory={idx < historyCount}
          />
        ))}
        <div ref={bottomRef} className="h-1" />
      </div>

      {/* Scroll-to-bottom button */}
      {userScrolledUp && (
        <button
          onClick={scrollToBottom}
          className="
            absolute bottom-4 right-4 flex items-center gap-1.5
            bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium
            px-3 py-2 rounded-full shadow-lg shadow-indigo-600/30
            transition-all duration-200 animate-fade-in
          "
        >
          {unreadCount > 0 && (
            <span className="bg-white text-indigo-600 rounded-full px-1.5 py-0.5 text-xs font-bold leading-none">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
