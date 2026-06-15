export interface Message {
  id: string;
  nickname: string;
  text: string;
  type: 'USER' | 'SYSTEM';
  createdAt: string;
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

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';
