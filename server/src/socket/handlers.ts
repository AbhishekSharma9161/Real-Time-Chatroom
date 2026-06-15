import type { Server, Socket } from 'socket.io';
import { saveMessage, getHistory } from '../services/messageService.js';
import type {
  ServerToClientEvents,
  ClientToServerEvents,
  InterServerEvents,
  SocketData,
  JoinPayload,
  SendMessagePayload,
} from '../types/index.js';

type IO = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

type AppSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

const HISTORY_LIMIT = parseInt(process.env.HISTORY_LIMIT ?? '50', 10);

// Validates nickname: 1–32 printable characters
function isValidNickname(nickname: unknown): nickname is string {
  if (typeof nickname !== 'string') return false;
  const trimmed = nickname.trim();
  return trimmed.length >= 1 && trimmed.length <= 32;
}

// Validates message text
function isValidMessage(text: unknown): text is string {
  if (typeof text !== 'string') return false;
  const trimmed = text.trim();
  return trimmed.length >= 1 && trimmed.length <= 2000;
}

export function registerHandlers(
  io: IO,
  socket: AppSocket,
  userMap: Map<string, string>,
): void {
  // ─── chat:join ──────────────────────────────────────────────────────────
  socket.on('chat:join', async (payload: JoinPayload) => {
    try {
      const raw = payload?.nickname;

      if (!isValidNickname(raw)) {
        socket.emit('chat:error', {
          code: 'NICKNAME_INVALID',
          message: 'Nickname must be 1–32 characters.',
        });
        return;
      }

      const nickname = raw.trim();

      // Check for duplicate nickname — but allow the same socket to rejoin
      // (handles page refresh / reconnect with same nickname)
      const existingNicknames = Array.from(userMap.entries())
        .filter(([sid]) => sid !== socket.id)
        .map(([, n]) => n.toLowerCase());

      if (existingNicknames.includes(nickname.toLowerCase())) {
        socket.emit('chat:error', {
          code: 'NICKNAME_TAKEN',
          message: `"${nickname}" is already taken. Please choose another.`,
        });
        return;
      }

      // Register the user
      userMap.set(socket.id, nickname);
      socket.data.nickname = nickname;

      // Load and send history to this socket only
      const messages = await getHistory(HISTORY_LIMIT);
      socket.emit('chat:history', { messages });

      // Save and broadcast the join system message
      const systemMsg = await saveMessage(
        'System',
        `${nickname} has joined the room`,
        'SYSTEM',
      );
      io.emit('chat:system', systemMsg);

      // Broadcast updated user count
      io.emit('chat:user_count', { count: userMap.size });

      console.log(`[JOIN] ${nickname} (${socket.id}) — ${userMap.size} online`);
    } catch (err) {
      console.error('[socket:join] error:', err);
      socket.emit('chat:error', {
        code: 'SERVER_ERROR',
        message: 'Failed to join. Please try again.',
      });
    }
  });

  // ─── chat:message ────────────────────────────────────────────────────────
  socket.on('chat:message', async (payload: SendMessagePayload) => {
    try {
      const nickname = userMap.get(socket.id);

      if (!nickname) {
        socket.emit('chat:error', {
          code: 'NOT_JOINED',
          message: 'You must join the room before sending messages.',
        });
        return;
      }

      const text = payload?.text;

      if (!text || text.trim().length === 0) {
        socket.emit('chat:error', {
          code: 'MESSAGE_EMPTY',
          message: 'Message cannot be empty.',
        });
        return;
      }

      if (text.trim().length > 2000) {
        socket.emit('chat:error', {
          code: 'MESSAGE_TOO_LONG',
          message: 'Message must be 2000 characters or less.',
        });
        return;
      }

      if (!isValidMessage(text)) {
        socket.emit('chat:error', {
          code: 'MESSAGE_EMPTY',
          message: 'Invalid message.',
        });
        return;
      }

      const message = await saveMessage(nickname, text.trim(), 'USER');
      io.emit('chat:message', message);
    } catch (err) {
      console.error('[socket:message] error:', err);
      socket.emit('chat:error', {
        code: 'SERVER_ERROR',
        message: 'Failed to send message. Please try again.',
      });
    }
  });

  // ─── disconnect ──────────────────────────────────────────────────────────
  socket.on('disconnect', async (reason) => {
    const nickname = userMap.get(socket.id);

    if (nickname) {
      userMap.delete(socket.id);

      try {
        const systemMsg = await saveMessage(
          'System',
          `${nickname} has left the room`,
          'SYSTEM',
        );
        io.emit('chat:system', systemMsg);
      } catch (err) {
        console.error('[socket:disconnect] failed to save leave message:', err);
      }

      io.emit('chat:user_count', { count: userMap.size });

      console.log(
        `[LEAVE] ${nickname} (${socket.id}) — reason: ${reason} — ${userMap.size} online`,
      );
    }
  });
}
