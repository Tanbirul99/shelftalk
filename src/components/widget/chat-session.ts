import type { WidgetReply } from "@/core/widget/reply";

/** What the chat keeps in the browser, and how it talks to the API. */

export type BotMessage = {
  id: string;
  role: "bot";
  reply: WidgetReply;
  feedback: 1 | -1 | null;
};
export type ChatMessage = { id: string; role: "customer"; text: string } | BotMessage;

export type ChatSession = { conversationId: string | null; messages: ChatMessage[] };

export const EMPTY_SESSION: ChatSession = { conversationId: null, messages: [] };
const MAX_SAVED = 40;

const session = () => window.sessionStorage;
const local = () => window.localStorage;

// Browsers may block storage inside an iframe; the chat then simply forgets on reload.
function read(storage: () => Storage, key: string): string | null {
  try {
    return storage().getItem(key);
  } catch {
    return null;
  }
}
function write(storage: () => Storage, key: string, value: string) {
  try {
    storage().setItem(key, value);
  } catch {}
}

/** The open conversation survives moving between pages of the shop, until the tab closes. */
export function loadSession(publicKey: string): ChatSession {
  try {
    const saved = JSON.parse(read(session, `shelftalk:${publicKey}`) ?? "null") as ChatSession;
    return Array.isArray(saved?.messages) ? saved : EMPTY_SESSION;
  } catch {
    return EMPTY_SESSION;
  }
}

export function saveSession(publicKey: string, { conversationId, messages }: ChatSession) {
  write(
    session,
    `shelftalk:${publicKey}`,
    JSON.stringify({ conversationId, messages: messages.slice(-MAX_SAVED) }),
  );
}

let memoryId: string | null = null;

/** Random and anonymous. The server lets only this visitor continue their conversation. */
export function visitorId(): string {
  const saved = memoryId ?? read(local, "shelftalk:visitor");
  if (saved && /^[a-f0-9]{32}$/.test(saved)) return (memoryId = saved);
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  memoryId = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  write(local, "shelftalk:visitor", memoryId);
  return memoryId;
}

const post = (path: string, body: object) =>
  fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, visitorId: visitorId() }),
    signal: AbortSignal.timeout(25_000),
  });

export type SendError = "failed" | "tooFast" | "busy";

export async function sendMessage(body: {
  key: string;
  conversationId: string | null;
  text: string;
}): Promise<{ ok: true; reply: WidgetReply } | { ok: false; error: SendError }> {
  try {
    const response = await post("/api/widget/chat", body);
    if (response.ok) return { ok: true, reply: (await response.json()) as WidgetReply };
    if (response.status === 429) {
      const { error } = (await response.json()) as { error: string };
      return { ok: false, error: error === "busy" ? "busy" : "tooFast" };
    }
  } catch {
    // Offline, timed out or an unreadable answer.
  }
  return { ok: false, error: "failed" };
}

export async function sendFeedback(body: {
  key: string;
  messageId: string;
  value: 1 | -1 | null;
}): Promise<boolean> {
  try {
    return (await post("/api/widget/feedback", body)).ok;
  } catch {
    return false;
  }
}
