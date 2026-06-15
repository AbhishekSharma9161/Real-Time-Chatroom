import type { Message } from '../types/index.ts';

interface MessageItemProps {
  message: Message;
  isOwn: boolean;
  isHistory?: boolean;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getAvatarColor(nickname: string): string {
  const colors = [
    'bg-rose-500',
    'bg-orange-500',
    'bg-amber-500',
    'bg-emerald-500',
    'bg-teal-500',
    'bg-cyan-500',
    'bg-blue-500',
    'bg-violet-500',
    'bg-fuchsia-500',
    'bg-pink-500',
  ];
  let hash = 0;
  for (let i = 0; i < nickname.length; i++) {
    hash = nickname.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

function getInitials(nickname: string): string {
  return nickname.slice(0, 2).toUpperCase();
}

export function MessageItem({ message, isOwn, isHistory }: MessageItemProps) {
  // ─── System message ──────────────────────────────────────────────────────
  if (message.type === 'SYSTEM') {
    return (
      <div className="flex items-center gap-3 py-1 px-4 animate-fade-in">
        <div className="flex-1 h-px bg-slate-700/50" />
        <span className="text-xs text-slate-500 flex-shrink-0 font-medium">
          {message.text}
        </span>
        <div className="flex-1 h-px bg-slate-700/50" />
      </div>
    );
  }

  // ─── User message ────────────────────────────────────────────────────────
  return (
    <div
      className={`flex gap-3 px-4 py-1 animate-fade-in ${
        isOwn ? 'flex-row-reverse' : 'flex-row'
      } ${isHistory ? 'opacity-80' : ''}`}
    >
      {/* Avatar */}
      {!isOwn && (
        <div
          className={`
            flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center
            text-white text-xs font-bold mt-0.5 shadow-sm
            ${getAvatarColor(message.nickname)}
          `}
          title={message.nickname}
        >
          {getInitials(message.nickname)}
        </div>
      )}

      <div className={`flex flex-col max-w-[72%] ${isOwn ? 'items-end' : 'items-start'}`}>
        {/* Author + timestamp */}
        {!isOwn && (
          <div className="flex items-baseline gap-2 mb-1">
            <span className="text-xs font-semibold text-slate-300">
              {message.nickname}
            </span>
            <span className="text-xs text-slate-600">
              {formatTime(message.createdAt)}
            </span>
          </div>
        )}

        {/* Bubble */}
        <div
          className={`
            relative px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed break-words shadow-sm
            ${isOwn
              ? 'bg-indigo-600 text-white rounded-tr-sm'
              : 'bg-slate-700/70 text-slate-100 rounded-tl-sm border border-slate-600/30'
            }
          `}
        >
          {message.text}
        </div>

        {/* Timestamp for own messages */}
        {isOwn && (
          <span className="text-xs text-slate-600 mt-1">
            {formatTime(message.createdAt)}
          </span>
        )}
      </div>
    </div>
  );
}
