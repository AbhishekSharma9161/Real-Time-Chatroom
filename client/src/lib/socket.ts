import { io, Socket } from 'socket.io-client';
import type {
  Message,
  HistoryPayload,
  UserCountPayload,
  ChatError,
} from '../types/index.ts';

// ─── Socket event maps ────────────────────────────────────────────────────────

interface ServerToClientEvents {
  'chat:history': (payload: HistoryPayload) => void;
  'chat:message': (message: Message) => void;
  'chat:system': (message: Message) => void;
  'chat:user_count': (payload: UserCountPayload) => void;
  'chat:error': (error: ChatError) => void;
}

interface ClientToServerEvents {
  'chat:join': (payload: { nickname: string }) => void;
  'chat:message': (payload: { text: string }) => void;
}

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:4000';

// Singleton socket — autoConnect: false so we control when connection happens
export const socket: AppSocket = io(SERVER_URL, {
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 10_000,
  transports: ['websocket', 'polling'],
});
