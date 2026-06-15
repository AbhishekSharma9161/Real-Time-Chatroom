import prisma from '../lib/prisma.js';
import type { Message } from '../types/index.js';

// Use string literals instead of importing from @prisma/client
// (the generated client may not exist at compile time on CI)
type DBMessageType = 'USER' | 'SYSTEM';

function toMessage(raw: {
  id: string;
  nickname: string;
  text: string;
  type: string;
  createdAt: Date;
}): Message {
  return {
    id: raw.id,
    nickname: raw.nickname,
    text: raw.text,
    type: raw.type === 'USER' ? 'USER' : 'SYSTEM',
    createdAt: raw.createdAt.toISOString(),
  };
}

/**
 * Load the last `limit` messages ordered oldest → newest.
 */
export async function getHistory(limit: number): Promise<Message[]> {
  const rows = await prisma.message.findMany({
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  return rows.reverse().map(toMessage);
}

/**
 * Persist a new message and return the full record.
 */
export async function saveMessage(
  nickname: string,
  text: string,
  type: DBMessageType = 'USER',
): Promise<Message> {
  const row = await prisma.message.create({
    data: { nickname, text, type },
  });
  return toMessage(row);
}

/**
 * Fetch last `limit` user messages for AI processing (lightweight projection).
 */
export async function getMessagesForAI(limit: number): Promise<
  Array<{ id: string; nickname: string; text: string; createdAt: string }>
> {
  const rows = await prisma.message.findMany({
    where: { type: 'USER' },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: { id: true, nickname: true, text: true, createdAt: true },
  });
  return rows.reverse().map((r) => ({
    id: r.id,
    nickname: r.nickname,
    text: r.text,
    createdAt: r.createdAt.toISOString(),
  }));
}

/**
 * Fetch last `limit` user messages for search enrichment.
 */
export async function getMessagesForSearch(limit: number): Promise<Message[]> {
  const rows = await prisma.message.findMany({
    where: { type: 'USER' },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  return rows.reverse().map(toMessage);
}
