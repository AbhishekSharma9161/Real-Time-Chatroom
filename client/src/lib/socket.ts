import { io, Socket } from 'socket.io-client';
import type {
  Message,
  HistoryPayload,
  UserCountPayload,
  ChatError,
} from '../types/index.ts';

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

// Priority order:
// 1. VITE_SERVER_URL env var (explicit override, works everywhere)
// 2. In dev (localhost): always use port 4000 directly
// 3. In production without env var: same origin (only works if client+server are on same host)
const SERVER_URL =
  import.meta.env.VITE_SERVER_URL ||
  (import.meta.env.DEV
    ? 'http://localhost:4000'
    : window.location.origin);

export const socket: AppSocket = io(SERVER_URL, {
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 10_000,
  transports: ['websocket', 'polling'],
});
