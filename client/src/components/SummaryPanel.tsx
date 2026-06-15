import { useEffect } from 'react';
import { X, Sparkles, RefreshCw, AlertCircle } from 'lucide-react';
import { useAISummary } from '../hooks/useAISummary.ts';

interface SummaryPanelProps {
  onClose: () => void;
}

export function SummaryPanel({ onClose }: SummaryPanelProps) {
  const { summaryText, isLoading, error, generateSummary, cancelSummary } =
    useAISummary();

  // Auto-generate on open; cancel any in-flight request on close
  useEffect(() => {
    generateSummary();
    return () => cancelSummary();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Close on Escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="flex flex-col h-full animate-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700/50 flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-violet-600/20 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-violet-400" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">AI Summary</h2>
            <p className="text-xs text-slate-500">Last 25 messages</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={generateSummary}
            disabled={isLoading}
            className="
              flex items-center gap-1.5 text-xs text-slate-400 hover:text-white
              bg-slate-700/50 hover:bg-slate-700 border border-slate-600/50
              px-2.5 py-1.5 rounded-lg transition-all duration-200
              disabled:opacity-40 disabled:cursor-not-allowed
            "
            title="Regenerate summary"
            aria-label="Regenerate summary"
          >
            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            {isLoading ? 'Generating…' : 'Regenerate'}
          </button>
          <button
            onClick={onClose}
            className="
              w-7 h-7 flex items-center justify-center rounded-lg
              text-slate-400 hover:text-white hover:bg-slate-700/50
              transition-all duration-200
            "
            aria-label="Close summary panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-5 py-4 scrollbar-thin">
        {/* Error state */}
        {error && !isLoading && (
          <div className="flex items-start gap-3 bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-sm text-red-400 animate-fade-in">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Failed to generate summary</p>
              <p className="text-red-400/70 mt-0.5">{error}</p>
              <button
                onClick={generateSummary}
                className="mt-2 text-xs text-red-400 hover:text-red-300 underline underline-offset-2"
              >
                Try again
              </button>
            </div>
          </div>
        )}

        {/* Loading state — skeleton */}
        {isLoading && !summaryText && (
          <div className="space-y-3 animate-pulse">
            {[80, 65, 90, 55, 75].map((w, i) => (
              <div
                key={i}
                className="h-3.5 bg-slate-700/60 rounded-full"
                style={{ width: `${w}%` }}
              />
            ))}
          </div>
        )}

        {/* Summary text (streaming) */}
        {summaryText && (
          <div className="prose prose-invert prose-sm max-w-none animate-fade-in">
            <div className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap">
              {summaryText}
              {isLoading && (
                <span className="inline-block w-1 h-4 bg-violet-400 rounded-sm ml-0.5 animate-pulse-dot" />
              )}
            </div>
          </div>
        )}

        {/* Empty state */}
        {!isLoading && !summaryText && !error && (
          <div className="flex flex-col items-center justify-center h-32 text-center">
            <Sparkles className="w-8 h-8 text-slate-600 mb-2" />
            <p className="text-slate-500 text-sm">No summary generated yet.</p>
          </div>
        )}
      </div>
    </div>
  );
}
