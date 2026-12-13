import { z } from "zod";
import { checkFeedbackLimit, clientIp } from "@/server/rate-limit";
import { saveFeedback } from "@/server/repositories/conversations";
import { findStoreByKey } from "@/server/repositories/stores";
import { readWidgetPost, widgetError } from "@/server/widget";

const bodySchema = z.object({
  key: z.string().max(40),
  visitorId: z.string().regex(/^[A-Za-z0-9-]{16,64}$/),
  messageId: z.string().min(1).max(40),
  value: z.union([z.literal(1), z.literal(-1), z.null()]),
});

/** POST /api/widget/feedback: 👍 / 👎 on a reply the visitor received. */
export async function POST(request: Request) {
  const body = bodySchema.safeParse(await readWidgetPost(request));
  if (!body.success) return widgetError(400, "bad_request");
  const { key, visitorId, messageId, value } = body.data;
  if (!(await checkFeedbackLimit(clientIp(request.headers)))) return widgetError(429, "too_fast");

  const store = await findStoreByKey(key);
  const saved = store && (await saveFeedback(store.id, visitorId, messageId, value));
  return saved ? new Response(null, { status: 204 }) : widgetError(404, "not_found");
}
