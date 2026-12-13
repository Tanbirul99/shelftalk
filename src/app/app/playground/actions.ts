"use server";

import { headers } from "next/headers";
import { z } from "zod";
import type { Card, Outcome, Trace } from "@/core/engine/types";
import type { ActionResult } from "@/server/action-result";
import { handleMessage, MAX_MESSAGE_LENGTH } from "@/server/assistant/handle-message";
import { requireStoreForAction } from "@/server/dal";
import { isDemoMode } from "@/server/demo-mode";
import { checkChatLimits, clientIp } from "@/server/rate-limit";
import { NotFoundError } from "@/server/repositories/tenant";

const inputSchema = z.object({
  conversationId: z.string().min(1).max(40).nullable(),
  useAi: z.boolean(),
  text: z.string().trim().min(1, "Type a message").max(MAX_MESSAGE_LENGTH),
});

export type PlaygroundReply = {
  conversationId: string;
  messageId: string;
  text: string;
  cards: Card[];
  outcome: Outcome;
  trace: Trace;
  latencyMs: number;
};

/** Sends a test message as a customer would. Saved with isTest = true (kept out of analytics). */
export async function sendPlaygroundMessage(
  input: unknown,
): Promise<ActionResult<PlaygroundReply>> {
  const { user, store } = await requireStoreForAction();
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid message" };

  // Anybody can open the public demo, so its Playground has the widget's limits.
  if (isDemoMode()) {
    const ip = clientIp(await headers());
    const limit = await checkChatLimits({ storeId: store.id, visitorId: `playground:${ip}`, ip });
    if (limit !== "ok")
      return { ok: false, error: "That's a lot of messages. Please try again in a minute." };
  }

  try {
    const handled = await handleMessage({
      storeId: store.id,
      conversationId: parsed.data.conversationId,
      visitorId: `playground:${user.id}`.slice(0, 64),
      isTest: true,
      text: parsed.data.text,
      useAi: parsed.data.useAi,
    });
    return {
      ok: true,
      data: {
        conversationId: handled.conversationId,
        messageId: handled.messageId,
        text: handled.result.reply.text,
        cards: handled.result.reply.cards,
        outcome: handled.result.outcome,
        trace: handled.result.trace,
        latencyMs: handled.latencyMs,
      },
    };
  } catch (error) {
    if (error instanceof NotFoundError)
      return { ok: false, error: "This test chat was removed. Press Reset." };
    console.error("[sendPlaygroundMessage]", error);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
