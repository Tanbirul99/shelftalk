import "server-only";
import { respondWithAi } from "@/core/ai";
import { respond, type EngineResult } from "@/core/engine";
import {
  createConversation,
  getConversation,
  readState,
  recentMessages,
  saveTurn,
} from "@/server/repositories/conversations";
import { reserveAiCall } from "@/server/repositories/usage";
import { getAi } from "./ai-provider";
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
 * run the engine (with AI when it is configured and wanted), and save both messages, the
 * trace and product mentions.
 * Used by the Playground now and by the widget API in Phase 5.
 */
export async function handleMessage(params: {
  storeId: string;
  conversationId: string | null;
  visitorId: string;
  isTest: boolean;
  text: string;
  /** False forces rule-based answers (Playground switch). */
  useAi?: boolean;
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
  const turn = {
    snapshot,
    index,
    state: readState(conversation.state),
    message: text,
    now: new Date(),
  };
  const ai = params.useAi === false ? null : getAi();
  const result = ai
    ? await respondWithAi({
        ...turn,
        history: params.conversationId
          ? await recentMessages(params.storeId, conversation.id, 6)
          : [],
        ai: {
          provider: ai.provider,
          reserveCall: () => reserveAiCall(params.storeId, ai.dailyLimit),
        },
      })
    : respond(turn);
  const latencyMs = Math.round(performance.now() - started);

  const bot = await saveTurn(params.storeId, conversation.id, {
    customerText: text,
    result,
    latencyMs,
  });
  return { conversationId: conversation.id, messageId: bot.id, latencyMs, result };
}
