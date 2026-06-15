import type { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { registerHandlers } from './handlers.js';
import type {
  ServerToClientEvents,
  ClientToServerEvents,
  InterServerEvents,
  SocketData,
} from '../types/index.js';

export function createSocketServer(httpServer: HttpServer): void {
  const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';

  // Support multiple allowed origins (comma-separated in env)
  // In production set CLIENT_ORIGIN to your deployed frontend URL
  const allowedOrigins = CLIENT_ORIGIN.split(',').map((o) => o.trim());

  const io = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
  >(httpServer, {
    cors: {
      origin: (origin, callback) => {
        // Allow requests with no origin (server-to-server, health checks)
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          console.warn(`[CORS] Blocked origin: ${origin}`);
          callback(new Error(`Origin ${origin} not allowed`));
        }
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingTimeout: 30000,
    pingInterval: 10000,
  });

  // In-memory map: socketId → nickname (joined users only)
  const userMap = new Map<string, string>();

  io.on('connection', (socket) => {
    console.log(`[CONNECT] socket ${socket.id}`);

    registerHandlers(io, socket, userMap);
  });

  console.log(`[Socket.io] Server attached — CORS origin: ${CLIENT_ORIGIN}`);
}
