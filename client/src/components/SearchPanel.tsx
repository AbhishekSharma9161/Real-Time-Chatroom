import { useState, FormEvent, KeyboardEvent } from 'react';
import { X, Search, AlertCircle, MessageSquare } from 'lucide-react';
import { useSearch } from '../hooks/useSearch.ts';

interface SearchPanelProps {
  onClose: () => void;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function scoreColor(score: number): string {
  if (score >= 0.8) return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
  if (score >= 0.5) return 'text-amber-400 bg-amber-500/10 border-amber-500/30';
  return 'text-slate-400 bg-slate-500/10 border-slate-500/30';
}

export function SearchPanel({ onClose }: SearchPanelProps) {
  const [inputValue, setInputValue] = useState('');
  const { results, isLoading, error, query, search } = useSearch();

  function handleSubmit(e?: FormEvent) {
    e?.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || isLoading) return;
    search(trimmed);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') handleSubmit();
    if (e.key === 'Escape') onClose();
  }

  const suggestions = [
    'Who mentioned coffee?',
    'What was discussed about the meeting?',
    'Who talked about the deadline?',
    'Any messages about the project?',
  ];

  return (
    <div className="flex flex-col h-full animate-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700/50 flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-cyan-600/20 flex items-center justify-center">
            <Search className="w-4 h-4 text-cyan-400" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">AI Search</h2>
            <p className="text-xs text-slate-500">Natural language search</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="
            w-7 h-7 flex items-center justify-center rounded-lg
            text-slate-400 hover:text-white hover:bg-slate-700/50
            transition-all duration-200
          "
          aria-label="Close search panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Search input */}
      <div className="px-5 py-3 border-b border-slate-700/30 flex-shrink-0">
        <form onSubmit={handleSubmit}>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="e.g. Who mentioned coffee?"
              autoFocus
              disabled={isLoading}
              maxLength={500}
              className="
                w-full pl-9 pr-20 py-2.5 text-sm text-white placeholder-slate-500
                bg-slate-700/50 border border-slate-600/50 rounded-xl outline-none
                focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500
                disabled:opacity-50 transition-all duration-200
              "
            />
            <button
              type="submit"
              disabled={!inputValue.trim() || isLoading}
              className="
                absolute right-2 top-1/2 -translate-y-1/2
                px-3 py-1.5 text-xs font-medium rounded-lg
                bg-cyan-600 hover:bg-cyan-500 text-white
                disabled:opacity-40 disabled:cursor-not-allowed
                transition-all duration-200
              "
            >
              {isLoading ? (
                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                </span>
              ) : (
                'Search'
              )}
            </button>
          </div>
        </form>

        {/* Suggestions */}
        {!query && !isLoading && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {suggestions.map((s) => (
              <button
                key={s}
                onClick={() => {
                  setInputValue(s);
                  search(s);
                }}
                className="
                  text-xs text-slate-400 hover:text-slate-200
                  bg-slate-700/40 hover:bg-slate-700
                  border border-slate-600/30 px-2.5 py-1 rounded-full
                  transition-all duration-200
                "
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Results */}
      <div className="flex-1 overflow-y-auto px-5 py-4 scrollbar-thin space-y-3">
        {/* Loading */}
        {isLoading && (
          <div className="space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-slate-700/30 rounded-xl p-4 space-y-2">
                <div className="flex gap-2">
                  <div className="w-16 h-3 bg-slate-600/60 rounded-full" />
                  <div className="w-24 h-3 bg-slate-600/40 rounded-full" />
                </div>
                <div className="w-full h-3 bg-slate-600/50 rounded-full" />
                <div className="w-3/4 h-3 bg-slate-600/40 rounded-full" />
              </div>
            ))}
          </div>
        )}

        {/* Error */}
        {error && !isLoading && (
          <div className="flex items-start gap-3 bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-sm text-red-400 animate-fade-in">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Search failed</p>
              <p className="text-red-400/70 mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {/* Results list */}
        {!isLoading && results.length > 0 && (
          <div className="space-y-3 animate-fade-in">
            <p className="text-xs text-slate-500">
              {results.length} result{results.length !== 1 ? 's' : ''} for{' '}
              <span className="text-slate-300 font-medium">"{query}"</span>
            </p>
            {results.map((result) => (
              <div
                key={result.message.id}
                className="bg-slate-700/30 border border-slate-600/30 rounded-xl p-4 hover:bg-slate-700/50 transition-all duration-200"
              >
                {/* Message header */}
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-300">
                      {result.message.nickname}
                    </span>
                    <span className="text-xs text-slate-600">
                      {formatTime(result.message.createdAt)}
                    </span>
                  </div>
                  {/* Relevance badge */}
                  <span
                    className={`
                      text-xs font-medium px-2 py-0.5 rounded-full border
                      ${scoreColor(result.relevanceScore)}
                    `}
                  >
                    {Math.round(result.relevanceScore * 100)}%
                  </span>
                </div>

                {/* Message text */}
                <p className="text-sm text-slate-200 leading-relaxed mb-2">
                  {result.message.text}
                </p>

                {/* Explanation */}
                <p className="text-xs text-slate-500 italic">
                  {result.explanation}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* No results */}
        {!isLoading && !error && query && results.length === 0 && (
          <div className="flex flex-col items-center justify-center h-32 text-center animate-fade-in">
            <MessageSquare className="w-8 h-8 text-slate-600 mb-2" />
            <p className="text-slate-500 text-sm">No relevant messages found.</p>
            <p className="text-slate-600 text-xs mt-1">Try a different query.</p>
          </div>
        )}

        {/* Initial empty state */}
        {!isLoading && !error && !query && (
          <div className="flex flex-col items-center justify-center h-32 text-center">
            <Search className="w-8 h-8 text-slate-600 mb-2" />
            <p className="text-slate-500 text-sm">Search through chat history.</p>
            <p className="text-slate-600 text-xs mt-1">
              Try the suggestions above or type your own query.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
