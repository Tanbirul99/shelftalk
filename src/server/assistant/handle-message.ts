import "server-only";
import { respond, type EngineResult } from "@/core/engine";
import {
  createConversation,
  getConversation,
  readState,
  saveTurn,
} from "@/server/repositories/conversations";
import { getAssistantData } from "./snapshot";

export const MAX_MESSAGE_LENGTH = 500;

export type HandledMessage = {
  conversationId: string;
  messageId: string;
  latencyMs: number;
  result: EngineResult;
};

/**
 * One customer turn: load the store's (cached) snapshot and the conversation state,
 * run the rule-based engine, and save both messages, the trace and product mentions.
 * Used by the Playground now and by the widget API in Phase 5.
 */
export async function handleMessage(params: {
  storeId: string;
  conversationId: string | null;
  visitorId: string;
  isTest: boolean;
  text: string;
}): Promise<HandledMessage> {
  const text = params.text.trim().slice(0, MAX_MESSAGE_LENGTH);
  const conversation = params.conversationId
    ? await getConversation(params.storeId, params.conversationId)
    : await createConversation(params.storeId, {
        visitorId: params.visitorId,
        isTest: params.isTest,
      });

  const started = performance.now();
  const { snapshot, index } = await getAssistantData(params.storeId);
  const result = respond({
    snapshot,
    index,
    state: readState(conversation.state),
    message: text,
    now: new Date(),
  });
  const latencyMs = Math.round(performance.now() - started);

  const bot = await saveTurn(params.storeId, conversation.id, {
    customerText: text,
    result,
    latencyMs,
  });
  return { conversationId: conversation.id, messageId: bot.id, latencyMs, result };
}
