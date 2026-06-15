// ─── Shared domain types ────────────────────────────────────────────────────

export interface Message {
  id: string;
  nickname: string;
  text: string;
  type: 'USER' | 'SYSTEM';
  createdAt: string; // ISO 8601
}

export interface JoinPayload {
  nickname: string;
}

export interface SendMessagePayload {
  text: string;
}

export interface UserCountPayload {
  count: number;
}

export interface HistoryPayload {
  messages: Message[];
}

export type ErrorCode =
  | 'NICKNAME_TAKEN'
  | 'NICKNAME_INVALID'
  | 'MESSAGE_EMPTY'
  | 'MESSAGE_TOO_LONG'
  | 'NOT_JOINED'
  | 'SERVER_ERROR';

export interface ChatError {
  code: ErrorCode;
  message: string;
}

export interface SearchResult {
  message: Message;
  relevanceScore: number;
  explanation: string;
}

export interface SearchResponse {
  results: SearchResult[];
}

// ─── Server-to-client event map ──────────────────────────────────────────────
export interface ServerToClientEvents {
  'chat:history': (payload: HistoryPayload) => void;
  'chat:message': (message: Message) => void;
  'chat:system': (message: Message) => void;
  'chat:user_count': (payload: UserCountPayload) => void;
  'chat:error': (error: ChatError) => void;
}

// ─── Client-to-server event map ──────────────────────────────────────────────
export interface ClientToServerEvents {
  'chat:join': (payload: JoinPayload) => void;
  'chat:message': (payload: SendMessagePayload) => void;
}

// ─── Inter-server events ─────────────────────────────────────────────────────
export type InterServerEvents = Record<string, never>;

// ─── Per-socket data ─────────────────────────────────────────────────────────
export interface SocketData {
  nickname?: string;
}
