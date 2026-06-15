import { useState } from 'react';
import {
  MessageSquare,
  Users,
  Sparkles,
  Search,
  WifiOff,
  Loader2,
  LogOut,
} from 'lucide-react';
import { MessageList } from './MessageList.tsx';
import { MessageInput } from './MessageInput.tsx';
import { SummaryPanel } from './SummaryPanel.tsx';
import { SearchPanel } from './SearchPanel.tsx';
import { useChatHistory } from '../hooks/useChatHistory.ts';
import type { ConnectionStatus } from '../types/index.ts';

type Panel = 'none' | 'summary' | 'search';

interface ChatRoomProps {
  nickname: string;
  connectionStatus: ConnectionStatus;
  userCount: number;
  onSendMessage: (text: string) => void;
  onLeave: () => void;
}

const HISTORY_LIMIT = 50;

function ConnectionBadge({ status }: { status: ConnectionStatus }) {
  if (status === 'connected') {
    return (
      <div className="flex items-center gap-1.5 text-xs text-emerald-400">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse-dot" />
        Online
      </div>
    );
  }
  if (status === 'reconnecting') {
    return (
      <div className="flex items-center gap-1.5 text-xs text-amber-400">
        <Loader2 className="w-3 h-3 animate-spin" />
        Reconnecting…
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1.5 text-xs text-red-400">
      <WifiOff className="w-3 h-3" />
      Disconnected
    </div>
  );
}

export function ChatRoom({
  nickname,
  connectionStatus,
  userCount,
  onSendMessage,
  onLeave,
}: ChatRoomProps) {
  const [activePanel, setActivePanel] = useState<Panel>('none');
  const { messages } = useChatHistory();

  function togglePanel(panel: Panel) {
    setActivePanel((prev) => (prev === panel ? 'none' : panel));
  }

  const isConnected = connectionStatus === 'connected';

  return (
    <div className="flex h-screen bg-slate-900 overflow-hidden">
      {/* ─── Main chat area ─────────────────────────────────────────────── */}
      <div
        className={`
          flex flex-col flex-1 min-w-0 transition-all duration-300
          ${activePanel !== 'none' ? 'hidden sm:flex' : 'flex'}
        `}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700/50 bg-slate-800/50 backdrop-blur-sm flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-600/20 flex items-center justify-center flex-shrink-0">
              <MessageSquare className="w-4.5 h-4.5 text-indigo-400" style={{ width: 18, height: 18 }} />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-semibold text-white truncate">
                ProdiOS Chat
              </h1>
              <ConnectionBadge status={connectionStatus} />
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {/* User count */}
            <div className="flex items-center gap-1.5 text-xs text-slate-400 bg-slate-700/40 px-2.5 py-1.5 rounded-lg border border-slate-600/30">
              <Users className="w-3 h-3" />
              <span>{userCount}</span>
            </div>

            {/* AI Summary button */}
            <button
              onClick={() => togglePanel('summary')}
              disabled={!isConnected}
              className={`
                flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg
                border transition-all duration-200
                disabled:opacity-40 disabled:cursor-not-allowed
                ${activePanel === 'summary'
                  ? 'bg-violet-600/20 border-violet-500/50 text-violet-400'
                  : 'bg-slate-700/40 border-slate-600/30 text-slate-300 hover:bg-slate-700 hover:text-white'
                }
              `}
              title="AI Summary"
              aria-label="Toggle AI summary panel"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Summary</span>
            </button>

            {/* Search button */}
            <button
              onClick={() => togglePanel('search')}
              disabled={!isConnected}
              className={`
                flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg
                border transition-all duration-200
                disabled:opacity-40 disabled:cursor-not-allowed
                ${activePanel === 'search'
                  ? 'bg-cyan-600/20 border-cyan-500/50 text-cyan-400'
                  : 'bg-slate-700/40 border-slate-600/30 text-slate-300 hover:bg-slate-700 hover:text-white'
                }
              `}
              title="Search messages"
              aria-label="Toggle search panel"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search</span>
            </button>

            {/* Leave button */}
            <button
              onClick={onLeave}
              className="
                flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-400
                bg-slate-700/40 hover:bg-red-500/10 border border-slate-600/30 hover:border-red-500/30
                px-2.5 py-1.5 rounded-lg transition-all duration-200
              "
              title="Leave chat"
              aria-label="Leave chat"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Leave</span>
            </button>
          </div>
        </div>

        {/* Nickname badge */}
        <div className="px-4 pt-2 flex-shrink-0">
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 bg-slate-800/50 px-2.5 py-1 rounded-lg border border-slate-700/30">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
            Chatting as <span className="font-semibold text-slate-300">{nickname}</span>
          </div>
        </div>

        {/* Message list */}
        <MessageList
          messages={messages}
          nickname={nickname}
          historyCount={HISTORY_LIMIT}
        />

        {/* Message input */}
        <MessageInput
          onSend={onSendMessage}
          disabled={!isConnected}
        />
      </div>

      {/* ─── Side panel (Summary or Search) ─────────────────────────────── */}
      {activePanel !== 'none' && (
        <div
          className={`
            flex flex-col border-l border-slate-700/50 bg-slate-800/30 backdrop-blur-sm
            w-full sm:w-96 lg:w-[420px] flex-shrink-0
            transition-all duration-300 animate-slide-up
          `}
        >
          {activePanel === 'summary' && (
            <SummaryPanel onClose={() => setActivePanel('none')} />
          )}
          {activePanel === 'search' && (
            <SearchPanel onClose={() => setActivePanel('none')} />
          )}
        </div>
      )}
    </div>
  );
}
