import { describe, expect, it } from "vitest";
import { createStoreSchema } from "./schema";

describe("createStoreSchema", () => {
  it("accepts a valid store and normalises phone numbers", () => {
    const result = createStoreSchema.parse({
      name: "  Deshi Pantry ",
      phone: "+880 1711-000000",
      whatsapp: "",
      defaultLanguage: "bn",
    });
    expect(result).toEqual({
      name: "Deshi Pantry",
      phone: "+8801711000000",
      whatsapp: null,
      defaultLanguage: "bn",
    });
  });

  it("rejects a too-short name", () => {
    const result = createStoreSchema.safeParse({
      name: "A",
      phone: "",
      whatsapp: "",
      defaultLanguage: "en",
    });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid phone number", () => {
    const result = createStoreSchema.safeParse({
      name: "Deshi Pantry",
      phone: "call me",
      whatsapp: "",
      defaultLanguage: "en",
    });
    expect(result.success).toBe(false);
  });

  it("rejects an unsupported language", () => {
    const result = createStoreSchema.safeParse({
      name: "Deshi Pantry",
      phone: "",
      whatsapp: "",
      defaultLanguage: "fr",
    });
    expect(result.success).toBe(false);
  });
});
