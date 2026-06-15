import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { streamSummary, searchMessages } from '../services/aiService.js';
import {
  getMessagesForAI,
  getMessagesForSearch,
} from '../services/messageService.js';

const router = Router();

const SUMMARY_COUNT = parseInt(process.env.SUMMARY_MESSAGE_COUNT ?? '25', 10);
const SEARCH_COUNT = parseInt(process.env.SEARCH_MESSAGE_COUNT ?? '200', 10);

// ─── POST /api/ai/summary ────────────────────────────────────────────────────
router.post(
  '/summary',
  async (req: Request, res: Response, next: NextFunction) => {
    const abortController = new AbortController();
    let streamingStarted = false;

    // Abort the OpenAI stream if the client disconnects
    req.on('close', () => {
      abortController.abort();
    });

    try {
      const messages = await getMessagesForAI(SUMMARY_COUNT);

      if (messages.length === 0) {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.write('No messages to summarise yet. Start chatting first!');
        res.end();
        return;
      }

      const result = await streamSummary(messages, abortController.signal);

      if (!result) {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.write('No messages to summarise yet.');
        res.end();
        return;
      }

      // Set headers before first write
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('X-Accel-Buffering', 'no');

      for await (const chunk of result.textStream) {
        if (abortController.signal.aborted || res.writableEnded) break;
        if (!streamingStarted) streamingStarted = true;
        res.write(chunk);
      }

      if (!res.writableEnded) {
        res.end();
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        if (!res.writableEnded) res.end();
        return;
      }
      // If streaming already started we can't send a JSON error — just end
      if (streamingStarted) {
        if (!res.writableEnded) res.end();
        console.error('[AI Summary] Error during stream:', err);
        return;
      }
      next(err);
    }
  },
);

// ─── POST /api/ai/search ─────────────────────────────────────────────────────
const searchBodySchema = z.object({
  query: z
    .string({ required_error: 'query is required' })
    .min(1, 'query cannot be empty')
    .max(500, 'query must be 500 characters or less')
    .trim(),
});

router.post(
  '/search',
  async (req: Request, res: Response, next: NextFunction) => {
    const parsed = searchBodySchema.safeParse(req.body);

    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      res.status(400).json({
        error: {
          code: issue.message.includes('required')
            ? 'QUERY_REQUIRED'
            : 'QUERY_TOO_LONG',
          message: issue.message,
        },
      });
      return;
    }

    const { query } = parsed.data;

    try {
      const messages = await getMessagesForSearch(SEARCH_COUNT);
      const results = await searchMessages(query, messages);

      res.json({ results });
    } catch (err: unknown) {
      next(err);
    }
  },
);

export default router;
