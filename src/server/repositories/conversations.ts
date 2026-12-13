import {
  INITIAL_STATE,
  type ConversationState,
  type EngineResult,
  type Outcome,
} from "@/core/engine";
import type { ConversationStatus, Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { NotFoundError } from "./tenant";

const json = (value: unknown) => value as Prisma.InputJsonValue;

/** Saved state merged over the defaults, so older rows keep working when fields are added. */
export function readState(value: Prisma.JsonValue | null | undefined): ConversationState {
  if (!value || typeof value !== "object" || Array.isArray(value)) return INITIAL_STATE;
  return { ...INITIAL_STATE, ...(value as Partial<ConversationState>) };
}

export function statusAfter(outcome: Outcome, escalated: boolean): ConversationStatus {
  if (escalated || outcome === "ESCALATION") return "ESCALATED";
  if (outcome === "FALLBACK" || outcome === "NOT_FOUND") return "UNRESOLVED";
  return "ANSWERED";
}

/** Only the visitor who started a conversation can continue it. Null when it isn't theirs. */
export async function findConversation(storeId: string, id: string, visitorId: string) {
  return db.conversation.findFirst({ where: { id, storeId, visitorId } });
}

/** The latest messages, oldest first, so the AI can follow "and that one?". */
export async function recentMessages(storeId: string, conversationId: string, take: number) {
  const rows = await db.message.findMany({
    where: { storeId, conversationId },
    orderBy: { createdAt: "desc" },
    take,
    select: { role: true, content: true },
  });
  return rows
    .reverse()
    .map((m) => ({ role: m.role === "CUSTOMER" ? "customer" : "bot", text: m.content }) as const);
}

export async function createConversation(
  storeId: string,
  data: { visitorId: string; isTest: boolean },
) {
  return db.conversation.create({
    data: { storeId, visitorId: data.visitorId, isTest: data.isTest },
  });
}

/** Saves 👍 / 👎 (or removes it) on a bot message of the visitor's own conversation. */
export async function saveFeedback(
  storeId: string,
  visitorId: string,
  messageId: string,
  feedback: 1 | -1 | null,
): Promise<boolean> {
  const { count } = await db.message.updateMany({
    where: { id: messageId, storeId, role: "BOT", conversation: { visitorId } },
    data: { feedback },
  });
  return count === 1;
}

/** Saves one customer message and the bot's reply (with cards, trace and product mentions). */
export async function saveTurn(
  storeId: string,
  conversationId: string,
  turn: { customerText: string; result: EngineResult; latencyMs: number },
) {
  const { result } = turn;
  return db.$transaction(async (tx) => {
    // Re-check ownership inside the transaction.
    const conversation = await tx.conversation.findFirst({
      where: { id: conversationId, storeId },
      select: { id: true },
    });
    if (!conversation) throw new NotFoundError("Conversation");

    await tx.message.create({
      data: { storeId, conversationId, role: "CUSTOMER", content: turn.customerText },
    });
    const bot = await tx.message.create({
      data: {
        storeId,
        conversationId,
        role: "BOT",
        content: result.reply.text,
        intent: result.intent,
        outcome: result.outcome,
        cards: json(result.reply.cards),
        trace: json(result.trace),
        // True when the customer saw AI-written text (it passed the validator).
        usedAi: result.trace.ai?.writing.status === "used",
        latencyMs: turn.latencyMs,
      },
      select: { id: true, createdAt: true },
    });
    if (result.mentions.length) {
      await tx.productMention.createMany({
        data: result.mentions.map((m) => ({
          storeId,
          messageId: bot.id,
          productId: m.productId,
          variantId: m.variantId,
          productName: m.productName.slice(0, 120),
          wasInStock: m.wasInStock,
        })),
      });
    }
    await tx.conversation.update({
      where: { id: conversationId },
      data: {
        state: json(result.state),
        status: statusAfter(result.outcome, result.state.escalated),
        language: result.state.language,
        messageCount: { increment: 2 },
        lastMessageAt: bot.createdAt,
      },
    });
    return bot;
  });
}
