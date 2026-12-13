import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStoreForAction } from "@/server/dal";
import { isDemoMode, READ_ONLY_MESSAGE } from "@/server/demo-mode";
import { NotFoundError, RuleError } from "@/server/repositories/tenant";

export type ActionResult<T = undefined> =
  { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string> };

/** First message per field path, e.g. { "variants.0.sku": "SKU is used twice" }. */
export function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    out[key] ??= issue.message;
  }
  return out;
}

/**
 * Runs a store-scoped mutation for a Server Action:
 * re-checks the session (uncached), validates input with Zod, maps known errors to
 * user-facing messages, and refreshes the dashboard afterwards.
 * All store changes go through here, so this is also where the public demo is read-only.
 */
export async function storeAction<S extends z.ZodType, T>(
  schema: S,
  input: unknown,
  run: (storeId: string, data: z.output<S>) => Promise<T>,
): Promise<ActionResult<T>> {
  const { store } = await requireStoreForAction();
  if (isDemoMode()) return { ok: false, error: READ_ONLY_MESSAGE };
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }
  try {
    const data = await run(store.id, parsed.data);
    revalidatePath("/app", "layout");
    return { ok: true, data };
  } catch (error) {
    if (error instanceof RuleError) {
      return {
        ok: false,
        error: error.message,
        fieldErrors: error.field ? { [error.field]: error.message } : undefined,
      };
    }
    if (error instanceof NotFoundError) {
      return { ok: false, error: `${error.message}. It may have been deleted. Refresh the page.` };
    }
    console.error("[storeAction]", error);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export const idSchema = z.string().min(1).max(40);
