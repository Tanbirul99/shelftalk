import type { Card, Outcome, Trace } from "@/core/engine/types";
import type { ConversationStatus, Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { readState, statusAfter } from "./conversations";
import { literal, NotFoundError } from "./tenant";

/** Customer conversations as the store owner sees them. Playground tests are never listed. */

export const INBOX_FILTERS = ["all", "escalated", "unresolved", "answered", "closed"] as const;
export type InboxFilter = (typeof INBOX_FILTERS)[number];

const STATUS: Record<Exclude<InboxFilter, "all">, ConversationStatus> = {
  escalated: "ESCALATED",
  unresolved: "UNRESOLVED",
  answered: "ANSWERED",
  closed: "CLOSED",
};

export const INBOX_PAGE_SIZE = 20;

// A conversation row is created just before its first messages; skip it until they're saved.
const customerChats = (storeId: string) => ({ storeId, isTest: false, messageCount: { gt: 0 } });

export async function listConversations(
  storeId: string,
  { filter, q, page }: { filter: InboxFilter; q: string; page: number },
) {
  const where: Prisma.ConversationWhereInput = {
    ...customerChats(storeId),
    ...(filter !== "all" && { status: STATUS[filter] }),
    ...(q && { messages: { some: { content: { contains: literal(q), mode: "insensitive" } } } }),
  };
  const [total, rows] = await Promise.all([
    db.conversation.count({ where }),
    db.conversation.findMany({
      where,
      orderBy: [{ lastMessageAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * INBOX_PAGE_SIZE,
      take: INBOX_PAGE_SIZE,
      select: {
        id: true,
        status: true,
        language: true,
        messageCount: true,
        lastMessageAt: true,
        messages: {
          where: { role: "CUSTOMER" },
          orderBy: { createdAt: "asc" },
          take: 1,
          select: { content: true },
        },
      },
    }),
  ]);
  return {
    total,
    pages: Math.max(1, Math.ceil(total / INBOX_PAGE_SIZE)),
    items: rows.map(({ messages, ...row }) => ({
      ...row,
      firstQuestion: messages[0]?.content ?? "",
    })),
  };
}

export type InboxItem = Awaited<ReturnType<typeof listConversations>>["items"][number];

export async function countByStatus(storeId: string): Promise<Record<InboxFilter, number>> {
  const groups = await db.conversation.groupBy({
    by: ["status"],
    where: customerChats(storeId),
    _count: true,
  });
  const count = (status: ConversationStatus) =>
    groups.find((g) => g.status === status)?._count ?? 0;
  return {
    all: groups.reduce((sum, g) => sum + g._count, 0),
    escalated: count("ESCALATED"),
    unresolved: count("UNRESOLVED"),
    answered: count("ANSWERED"),
    closed: count("CLOSED"),
  };
}

const MAX_TRANSCRIPT = 200;

export async function getTranscript(storeId: string, id: string) {
  const conversation = await db.conversation.findFirst({
    where: { id, ...customerChats(storeId) },
    select: {
      id: true,
      status: true,
      language: true,
      createdAt: true,
      messages: {
        // The newest ones, when a chat is extremely long. BOT sorts after CUSTOMER on a tie.
        orderBy: [{ createdAt: "desc" }, { role: "desc" }],
        take: MAX_TRANSCRIPT,
        select: {
          id: true,
          role: true,
          content: true,
          outcome: true,
          cards: true,
          trace: true,
          usedAi: true,
          latencyMs: true,
          feedback: true,
          createdAt: true,
        },
      },
    },
  });
  if (!conversation) return null;
  return {
    ...conversation,
    messages: conversation.messages.reverse().map((m) => ({
      ...m,
      outcome: m.outcome as Outcome | null,
      // Written by saveTurn() from the engine's own types.
      cards: (m.cards ?? []) as unknown as Card[],
      trace: m.trace as unknown as Trace | null,
    })),
  };
}

export type Transcript = NonNullable<Awaited<ReturnType<typeof getTranscript>>>;

/** Resolved chats leave the "needs a person" list. A new customer message reopens them. */
export async function setResolved(storeId: string, id: string, resolved: boolean) {
  const conversation = await db.conversation.findFirst({
    where: { id, ...customerChats(storeId) },
    select: {
      state: true,
      messages: {
        where: { role: "BOT" },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { outcome: true },
      },
    },
  });
  if (!conversation) throw new NotFoundError("Conversation");
  const status = resolved
    ? "CLOSED"
    : statusAfter(
        conversation.messages[0]?.outcome ?? "ANSWERED",
        readState(conversation.state).escalated,
      );
  await db.conversation.updateMany({ where: { id, storeId }, data: { status } });
}
