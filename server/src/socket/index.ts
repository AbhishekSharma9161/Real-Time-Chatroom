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

  const io = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
  >(httpServer, {
    cors: {
      origin: CLIENT_ORIGIN,
      methods: ['GET', 'POST'],
    },
    // Ping settings to detect stale connections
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
