import 'dotenv/config';
import http from 'http';
import path from 'path';
import express from 'express';
import cors from 'cors';
import { createSocketServer } from './socket/index.js';
import aiRouter from './routes/ai.js';
import { errorHandler } from './middleware/errorHandler.js';
import prisma from './lib/prisma.js';

const PORT = parseInt(process.env.PORT ?? '4000', 10);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';
const IS_PROD = process.env.NODE_ENV === 'production';

// ─── Validate required env vars early (after dotenv loads) ──────────────────
function validateEnv() {
  const missing: string[] = [];
  if (!process.env.DATABASE_URL) missing.push('DATABASE_URL');
  if (!process.env.OPENAI_API_KEY) missing.push('OPENAI_API_KEY');
  if (missing.length > 0) {
    console.error(
      `\n[Server] ❌ Missing required environment variables:\n` +
      missing.map((k) => `  • ${k}`).join('\n') +
      `\n\nCopy server/.env.example to server/.env and fill in the values.\n`,
    );
    process.exit(1);
  }
}

async function main() {
  validateEnv();
  // ─── Verify DB connectivity ──────────────────────────────────────────────
  try {
    await prisma.$connect();
    console.log('[DB] Connected to PostgreSQL via Prisma');
  } catch (err) {
    console.error('[DB] Failed to connect:', err);
    process.exit(1);
  }

  // ─── Express app ─────────────────────────────────────────────────────────
  const app = express();

  app.use(
    cors({
      origin: IS_PROD ? true : CLIENT_ORIGIN, // In prod, same-origin — allow all
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    }),
  );
  app.use(express.json());

  // Health check
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // AI routes
  app.use('/api/ai', aiRouter);

  // Serve built React client in production
  if (IS_PROD) {
    const clientDist = path.resolve('../client/dist');
    app.use(express.static(clientDist));
    // SPA fallback — serve index.html for all non-API routes
    app.get('*', (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  // Global error handler (must be last)
  app.use(errorHandler);

  // ─── HTTP + Socket.io server ─────────────────────────────────────────────
  const httpServer = http.createServer(app);
  createSocketServer(httpServer);

  httpServer.listen(PORT, () => {
    console.log(`[Server] Listening on http://localhost:${PORT}`);
  });

  // ─── Graceful shutdown ───────────────────────────────────────────────────
  async function shutdown(signal: string) {
    console.log(`\n[Server] ${signal} received — shutting down gracefully...`);
    httpServer.close(async () => {
      await prisma.$disconnect();
      console.log('[Server] Closed. Bye!');
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  process.on('unhandledRejection', (reason) => {
    console.error('[Server] Unhandled rejection:', reason);
  });
}

main().catch((err) => {
  console.error('[Server] Fatal error during startup:', err);
  process.exit(1);
});
