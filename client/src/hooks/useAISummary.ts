import { useState, useRef, useCallback } from 'react';
import { fetchSummary } from '../lib/api.ts';

interface UseAISummaryReturn {
  summaryText: string;
  isLoading: boolean;
  error: string | null;
  generateSummary: () => Promise<void>;
  clearSummary: () => void;
  cancelSummary: () => void; // abort in-flight only, keep displayed state
}

export function useAISummary(): UseAISummaryReturn {
  const [summaryText, setSummaryText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const generateSummary = useCallback(async () => {
    // Cancel any in-flight request
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);
    setSummaryText('');

    try {
      const stream = await fetchSummary(controller.signal);
      const reader = stream.getReader();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        setSummaryText((prev) => prev + value);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return; // User cancelled — no error to show
      }
      setError(err instanceof Error ? err.message : 'Failed to generate summary.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clearSummary = useCallback(() => {
    abortRef.current?.abort();
    setSummaryText('');
    setError(null);
    setIsLoading(false);
  }, []);

  // Abort in-flight request but keep whatever is already displayed
  const cancelSummary = useCallback(() => {
    abortRef.current?.abort();
    setIsLoading(false);
  }, []);

  return { summaryText, isLoading, error, generateSummary, clearSummary, cancelSummary };
}
