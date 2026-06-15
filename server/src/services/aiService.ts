import { streamText, generateObject } from 'ai';
import { z } from 'zod';
import { getOpenAIProvider, getModel } from '../lib/openai.js';
import type { SearchResult } from '../types/index.js';

export interface MessageContext {
  id: string;
  nickname: string;
  text: string;
  createdAt: string;
}

function formatMessages(messages: MessageContext[]): string {
  return messages
    .map((m) => {
      const time = new Date(m.createdAt).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      return `[${time}] ${m.nickname}: ${m.text}`;
    })
    .join('\n');
}

/**
 * Stream a concise summary of the provided messages.
 * Returns the Vercel AI SDK result object containing the text stream.
 */
export async function streamSummary(
  messages: MessageContext[],
  abortSignal?: AbortSignal,
) {
  if (messages.length === 0) return null;

  const openai = getOpenAIProvider();
  const formatted = formatMessages(messages);

  const result = await streamText({
    model: openai(getModel()),
    system:
      'You are a helpful assistant that summarises chat conversations. ' +
      'Be concise. Use bullet points. Focus on the main topics discussed. ' +
      'Do not add introductory phrases like "Here is a summary". Go straight to the bullets.',
    messages: [
      {
        role: 'user',
        content:
          `Here are the most recent messages from the chat:\n\n${formatted}\n\n` +
          'Please provide a concise summary of the main topics and key points discussed.',
      },
    ],
    abortSignal,
  });

  return result;
}

const searchResultSchema = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      relevanceScore: z.number().min(0).max(1),
      explanation: z.string(),
    }),
  ),
});

/**
 * Use the LLM to find messages semantically relevant to the query.
 * Returns enriched SearchResult objects sorted by relevance.
 */
export async function searchMessages(
  query: string,
  messages: MessageContext[],
): Promise<SearchResult[]> {
  if (messages.length === 0) return [];

  const openai = getOpenAIProvider();

  const messagesJson = JSON.stringify(
    messages.map((m) => ({
      id: m.id,
      nickname: m.nickname,
      text: m.text,
      time: new Date(m.createdAt).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
    })),
    null,
    2,
  );

  const { object } = await generateObject({
    model: openai(getModel()),
    schema: searchResultSchema,
    system:
      'You are a search assistant. Given a list of chat messages and a search query, ' +
      'identify the messages most relevant to the query. ' +
      'Return results ranked by relevance (highest relevanceScore first). ' +
      'Only include genuinely relevant messages. If nothing is relevant, return an empty array.',
    messages: [
      {
        role: 'user',
        content:
          `Search query: "${query}"\n\n` +
          `Messages (JSON array):\n${messagesJson}\n\n` +
          'Return the IDs of the most relevant messages (up to 10), ranked by relevance score (0.0–1.0), ' +
          'with a brief explanation for each match.',
      },
    ],
  });

  // Enrich results with full message data
  const messageMap = new Map(messages.map((m) => [m.id, m]));

  return object.results
    .filter((r) => messageMap.has(r.id))
    .map((r) => {
      const msg = messageMap.get(r.id)!;
      return {
        message: {
          id: msg.id,
          nickname: msg.nickname,
          text: msg.text,
          type: 'USER' as const,
          createdAt: msg.createdAt,
        },
        relevanceScore: r.relevanceScore,
        explanation: r.explanation,
      };
    })
    .sort((a, b) => b.relevanceScore - a.relevanceScore);
}
