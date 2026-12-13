"use server";

import { redirect } from "next/navigation";
import { createStoreSchema } from "@/core/store/schema";
import { requireUserForAction } from "@/server/dal";
import { isDemoMode, READ_ONLY_MESSAGE } from "@/server/demo-mode";
import { createStoreForOwner, findStoreByOwner } from "@/server/repositories/stores";

export type CreateStoreState = {
  fieldErrors?: Partial<Record<"name" | "phone" | "whatsapp" | "defaultLanguage", string>>;
  formError?: string;
  values?: Record<string, string>;
};

export async function createStore(
  _prev: CreateStoreState,
  formData: FormData,
): Promise<CreateStoreState> {
  // Re-check the session inside the action: never trust the client.
  const user = await requireUserForAction();

  if (isDemoMode()) return { formError: READ_ONLY_MESSAGE };

  const values = {
    name: String(formData.get("name") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    whatsapp: String(formData.get("whatsapp") ?? ""),
    defaultLanguage: String(formData.get("defaultLanguage") ?? "en"),
  };

  const parsed = createStoreSchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: CreateStoreState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof NonNullable<CreateStoreState["fieldErrors"]>;
      fieldErrors[key] ??= issue.message;
    }
    return { fieldErrors, values };
  }

  const existing = await findStoreByOwner(user.id);
  if (!existing) {
    try {
      await createStoreForOwner(user.id, parsed.data);
    } catch {
      // Unique ownerId: a double submit may race. If a store now exists, continue.
      const raced = await findStoreByOwner(user.id);
      if (!raced) {
        return { formError: "Could not create the store. Please try again.", values };
      }
    }
  }

  redirect("/app");
}
