import { describe, expect, it } from "vitest";
import { contrast, textOn } from "@/core/widget/color";
import {
  DEFAULT_COLOR,
  DEFAULT_WELCOME,
  readWidgetSettings,
  widgetFormSchema,
} from "@/core/widget/schema";
import { WIDGET_STRINGS } from "@/core/widget/strings";

const settings = {
  color: "#047857",
  botName: "Deshi Pantry Assistant",
  position: "right",
  welcome: { en: "Hi!", bn: "হ্যালো!" },
  suggestions: ["Do you have honey?"],
};

describe("widget settings", () => {
  it("cleans suggestions and websites", () => {
    const data = widgetFormSchema.parse({
      settings: { ...settings, color: "#ABCDEF", suggestions: [" a ", "", "a", "b"] },
      allowedDomains: ["shop.com", " ", "https://shop.com/cart", "http://localhost:4000"],
    });
    expect(data.settings.color).toBe("#abcdef");
    expect(data.settings.suggestions).toEqual(["a", "b"]);
    expect(data.allowedDomains).toEqual(["https://shop.com", "http://localhost:4000"]);
  });

  it("points at the broken field", () => {
    const result = widgetFormSchema.safeParse({
      settings: { ...settings, color: "red; background: url(x)", botName: "" },
      allowedDomains: ["shop.com", "not a site"],
    });
    expect(result.error?.issues.map((i) => i.path.join("."))).toEqual(
      expect.arrayContaining(["settings.color", "settings.botName", "allowedDomains.1"]),
    );
  });

  it("limits the number of websites", () => {
    const allowedDomains = Array.from({ length: 11 }, (_, i) => `shop${i}.com`);
    expect(widgetFormSchema.safeParse({ settings, allowedDomains }).success).toBe(false);
  });

  it("reads saved settings, with a default for anything missing or broken", () => {
    expect(readWidgetSettings({}, "Deshi Pantry")).toEqual({
      color: DEFAULT_COLOR,
      botName: "Deshi Pantry Assistant",
      position: "right",
      welcome: DEFAULT_WELCOME,
      suggestions: [],
    });
    expect(
      readWidgetSettings({ ...settings, color: "</style>", welcome: { en: "Yo" } }, "X"),
    ).toMatchObject({
      color: DEFAULT_COLOR,
      botName: "Deshi Pantry Assistant",
      welcome: { en: "Yo", bn: DEFAULT_WELCOME.bn },
    });
    for (const broken of [null, "x", [], 3]) {
      expect(readWidgetSettings(broken, "Deshi Pantry").color).toBe(DEFAULT_COLOR);
    }
  });

  it("keeps text readable on any brand colour", () => {
    expect(textOn("#047857")).toBe("#ffffff");
    expect(textOn("#ffd400")).toBe("#0a0a0a");
    for (let i = 0; i < 4096; i += 7) {
      const hex = `#${[...i.toString(16).padStart(3, "0")].map((c) => c + c).join("")}`;
      expect(contrast(hex, textOn(hex))).toBeGreaterThanOrEqual(4.4);
    }
  });

  it("has every text in both languages", () => {
    expect(Object.keys(WIDGET_STRINGS.bn)).toEqual(Object.keys(WIDGET_STRINGS.en));
  });
});
