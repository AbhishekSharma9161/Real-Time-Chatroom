import { useState, useRef, useCallback } from 'react';
import { searchMessages } from '../lib/api.ts';
import type { SearchResult } from '../types/index.ts';

interface UseSearchReturn {
  results: SearchResult[];
  isLoading: boolean;
  error: string | null;
  query: string;
  search: (q: string) => Promise<void>;
  clearResults: () => void;
}

export function useSearch(): UseSearchReturn {
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const search = useCallback(async (q: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setQuery(q);
    setIsLoading(true);
    setError(null);
    setResults([]);

    try {
      const response = await searchMessages(q, controller.signal);
      setResults(response.results);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Search failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clearResults = useCallback(() => {
    abortRef.current?.abort();
    setResults([]);
    setError(null);
    setIsLoading(false);
    setQuery('');
  }, []);

  return { results, isLoading, error, query, search, clearResults };
}
