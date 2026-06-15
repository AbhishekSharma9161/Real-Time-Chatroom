import type { SearchResponse } from '../types/index.ts';

// Use explicit env var, or same origin (for single-service deployments)
// In local dev, Vite proxy forwards /api → localhost:4000
const BASE = import.meta.env.VITE_SERVER_URL
  ? `${import.meta.env.VITE_SERVER_URL}/api`
  : '/api';

/**
 * Fetch a streaming AI summary. Returns a ReadableStream<string>.
 * The caller should read the stream and accumulate text.
 */
export async function fetchSummary(signal: AbortSignal): Promise<ReadableStream<string>> {
  const response = await fetch(`${BASE}/ai/summary`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
  });

  if (!response.ok) {
    let msg = 'Failed to generate summary.';
    try {
      const body = await response.json();
      msg = body?.error?.message ?? msg;
    } catch {
      // ignore parse error
    }
    throw new Error(msg);
  }

  if (!response.body) {
    throw new Error('No response body received.');
  }

  // Transform the byte stream into a string stream
  return response.body.pipeThrough(new TextDecoderStream());
}
/**
 * Search messages using a natural language query.
 */
export async function searchMessages(
  query: string,
  signal?: AbortSignal,
): Promise<SearchResponse> {
  const response = await fetch(`${BASE}/ai/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
    signal,
  });

  if (!response.ok) {
    let msg = 'Search failed. Please try again.';
    try {
      const body = await response.json();
      msg = body?.error?.message ?? msg;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  return response.json() as Promise<SearchResponse>;
}
