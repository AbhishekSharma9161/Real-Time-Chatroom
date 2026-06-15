import type { Request, Response, NextFunction } from 'express';

interface AppError extends Error {
  statusCode?: number;
  code?: string;
}

export function errorHandler(
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const statusCode = err.statusCode ?? 500;
  const code = err.code ?? 'INTERNAL_ERROR';

  // Always log the full error server-side for debugging
  console.error(`[Error] ${code} (${statusCode}): ${err.message}`);
  if (statusCode === 500) console.error(err.stack);

  // Map known third-party errors to friendly messages
  let userMessage = err.message || 'An unexpected error occurred. Please try again.';
  if (userMessage.includes('exceeded your current quota')) {
    userMessage = 'OpenAI quota exceeded. Please add credits at platform.openai.com/settings/billing.';
  } else if (userMessage.includes('rate limit')) {
    userMessage = 'AI service is rate limited. Please wait a moment and try again.';
  } else if (userMessage.includes('API key')) {
    userMessage = 'Invalid OpenAI API key. Please check your server configuration.';
  }

  res.status(statusCode).json({
    error: {
      code,
      message: userMessage,
    },
  });
}
