import { after } from "next/server";
import { z } from "zod";
import { publicCards, quickReplies, type WidgetReply } from "@/core/widget/reply";
import { handleMessage, MAX_MESSAGE_LENGTH } from "@/server/assistant/handle-message";
import { isDemoMode } from "@/server/demo-mode";
import { checkChatLimits, clientIp, tidyCounters } from "@/server/rate-limit";
import { findStoreByKey } from "@/server/repositories/stores";
import { readWidgetPost, widgetError } from "@/server/widget";

const bodySchema = z.object({
  key: z.string().max(40),
  // No ":" allowed, so a visitor can't pose as "playground:…".
  visitorId: z.string().regex(/^[A-Za-z0-9-]{16,64}$/),
  conversationId: z.string().min(1).max(40).nullable(),
  text: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
});

/** POST /api/widget/chat: one customer message in, one reply out. */
export async function POST(request: Request) {
  const body = bodySchema.safeParse(await readWidgetPost(request));
  if (!body.success) return widgetError(400, "bad_request");
  const { key, visitorId, conversationId, text } = body.data;

  const store = await findStoreByKey(key);
  if (!store) return widgetError(404, "unknown_key");

  const limit = await checkChatLimits({
    storeId: store.id,
    visitorId,
    ip: clientIp(request.headers),
  });
  if (limit === "too_fast") return widgetError(429, "too_fast", { "Retry-After": "60" });
  if (limit === "busy") return widgetError(429, "busy");

  try {
    const { result, ...ids } = await handleMessage({
      storeId: store.id,
      conversationId,
      visitorId,
      // Everybody can open the demo's dashboard: one visitor's chat is not for the next one.
      isTest: isDemoMode(),
      text,
      restartIfGone: true,
    });
    after(tidyCounters);
    const reply: WidgetReply = {
      conversationId: ids.conversationId,
      messageId: ids.messageId,
      text: result.reply.text,
      cards: publicCards(result.reply.cards),
      quickReplies: quickReplies(result),
      language: result.state.language,
    };
    return Response.json(reply, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[widget/chat]", error);
    return widgetError(500, "server_error");
  }
}
