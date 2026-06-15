import { useState, FormEvent } from 'react';
import { MessageSquare, Zap } from 'lucide-react';

const NICKNAME_KEY = 'chatroom_nickname';

interface JoinScreenProps {
  onJoin: (nickname: string) => void;
  error: string | null;
  isConnecting: boolean;
}

export function JoinScreen({ onJoin, error, isConnecting }: JoinScreenProps) {
  const [nickname, setNickname] = useState(
    () => localStorage.getItem(NICKNAME_KEY) ?? '',
  );

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (trimmed.length < 1 || trimmed.length > 32) return;
    localStorage.setItem(NICKNAME_KEY, trimmed);
    onJoin(trimmed);
  }

  const isValid = nickname.trim().length >= 1 && nickname.trim().length <= 32;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4">
      {/* Animated background orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-80 h-80 bg-indigo-500/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-40 -right-40 w-80 h-80 bg-violet-500/20 rounded-full blur-3xl animate-pulse delay-1000" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-md animate-slide-up">
        {/* Logo / Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-indigo-600 rounded-2xl shadow-2xl shadow-indigo-500/40 mb-4">
            <MessageSquare className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">
            ProdiOS Chat
          </h1>
          <p className="mt-2 text-slate-400 text-sm">
            Real-time chat with AI-powered tools
          </p>
        </div>

        {/* Card */}
        <div className="bg-slate-800/60 backdrop-blur-xl border border-slate-700/50 rounded-2xl p-8 shadow-2xl">
          <h2 className="text-lg font-semibold text-white mb-1">
            Join the room
          </h2>
          <p className="text-slate-400 text-sm mb-6">
            Enter a nickname to start chatting.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="nickname"
                className="block text-sm font-medium text-slate-300 mb-1.5"
              >
                Nickname
              </label>
              <input
                id="nickname"
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="e.g. alice, bob123…"
                maxLength={32}
                autoComplete="off"
                autoFocus
                disabled={isConnecting}
                className={`
                  w-full px-4 py-3 rounded-xl text-white placeholder-slate-500
                  bg-slate-700/50 border transition-all duration-200 outline-none
                  focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500
                  disabled:opacity-50 disabled:cursor-not-allowed
                  ${error
                    ? 'border-red-500/70 focus:ring-red-500 focus:border-red-500'
                    : 'border-slate-600/50'
                  }
                `}
              />
              {/* Character count */}
              <p className="mt-1 text-xs text-slate-500 text-right">
                {nickname.length}/32
              </p>
            </div>

            {/* Error message */}
            {error && (
              <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2.5 text-sm text-red-400 animate-fade-in">
                <span className="flex-shrink-0 mt-0.5">⚠</span>
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!isValid || isConnecting}
              className="
                w-full py-3 px-6 rounded-xl font-semibold text-white
                bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700
                transition-all duration-200 shadow-lg shadow-indigo-600/30
                disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none
                focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-800
              "
            >
              {isConnecting ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Joining…
                </span>
              ) : (
                'Join Chat'
              )}
            </button>
          </form>
        </div>

        {/* Features hint */}
        <div className="mt-6 grid grid-cols-2 gap-3">
          {[
            { icon: '⚡', label: 'Real-time messaging' },
            { icon: '🧠', label: 'AI-powered summary' },
            { icon: '🔍', label: 'Natural language search' },
            { icon: '💾', label: 'Persistent history' },
          ].map((f) => (
            <div
              key={f.label}
              className="flex items-center gap-2 bg-slate-800/40 border border-slate-700/30 rounded-xl px-3 py-2.5"
            >
              <span className="text-base">{f.icon}</span>
              <span className="text-xs text-slate-400">{f.label}</span>
            </div>
          ))}
        </div>

        {/* Powered by badge */}
        <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-600">
          <Zap className="w-3 h-3" />
          <span>Powered by Socket.io + OpenAI</span>
        </div>
      </div>
    </div>
  );
}
