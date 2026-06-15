import { createOpenAI } from '@ai-sdk/openai';

/**
 * Returns a configured OpenAI provider instance.
 * Called lazily (at request time) so dotenv in index.ts has already run.
 */
export function getOpenAIProvider() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY environment variable is not set');
  }
  return createOpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

export function getModel() {
  return process.env.AI_MODEL ?? 'gpt-4o-mini';
}
