"use server";

import { widgetFormSchema } from "@/core/widget/schema";
import { storeAction } from "@/server/action-result";
import { saveWidgetSetup } from "@/server/repositories/stores";

export async function saveWidgetAction(input: unknown) {
  return storeAction(widgetFormSchema, input, async (storeId, data) => {
    await saveWidgetSetup(storeId, data);
    return data;
  });
}
