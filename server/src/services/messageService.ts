import { MessageType } from '@prisma/client';
import prisma from '../lib/prisma.js';
import type { Message } from '../types/index.js';

function toMessage(raw: {
  id: string;
  nickname: string;
  text: string;
  type: MessageType;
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
    orderBy: { createdAt: 'asc' },
    take: -limit, // last N rows when sorted ascending
    // Prisma doesn't support LIMIT with ASC directly for "last N",
    // so we use a subquery workaround below
  });
  // Workaround: fetch last N by using DESC then reversing
  const descRows = await prisma.message.findMany({
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  return descRows.reverse().map(toMessage);
}

/**
 * Persist a new message and return the full record.
 */
export async function saveMessage(
  nickname: string,
  text: string,
  type: MessageType = 'USER',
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
 * Fetch last `limit` user messages including their IDs for search enrichment.
 */
export async function getMessagesForSearch(limit: number): Promise<Message[]> {
  const rows = await prisma.message.findMany({
    where: { type: 'USER' },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  return rows.reverse().map(toMessage);
}
