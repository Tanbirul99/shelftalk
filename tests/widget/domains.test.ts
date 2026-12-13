import { describe, expect, it } from "vitest";
import { frameAncestors, isOriginAllowed, toOrigin } from "@/core/widget/domains";

describe("toOrigin", () => {
  it.each([
    ["https://shop.com", "https://shop.com"],
    ["shop.com/about?x=1", "https://shop.com"],
    ["  WWW.Shop.com  ", "https://www.shop.com"],
    ["http://shop.com:8080/", "http://shop.com:8080"],
    ["https://shop.com:443", "https://shop.com"],
    ["http://localhost:4000", "http://localhost:4000"],
    ["https://দোকান.বাংলা", "https://xn--p5b7ah1gxc.xn--54b7fta0cc"],
  ])("%s → %s", (input, expected) => expect(toOrigin(input)).toBe(expected));

  it.each([
    "",
    "null",
    "shop",
    "*",
    "https://*.shop.com",
    "https://*",
    "javascript:alert(1)",
    "ftp://shop.com",
    "https://user:pass@shop.com",
    "https://shop.com; script-src *",
    "https://shop.com evil.com",
    "https://shop.com\nX-Header: 1",
  ])("refuses %j", (input) => expect(toOrigin(input)).toBeNull());
});

describe("who may embed", () => {
  const policy = {
    allowed: ["https://shop.com"],
    self: "https://shelftalk.app",
    allowLocalhost: false,
  };
  it("allows listed websites and ShelfTalk itself", () => {
    expect(isOriginAllowed("https://shop.com", policy)).toBe(true);
    expect(isOriginAllowed("https://shelftalk.app", policy)).toBe(true);
  });
  it.each([
    "https://evil.com",
    "http://shop.com",
    "https://shop.com:8443",
    "https://www.shop.com",
    "https://shop.com.evil.com",
    "https://evil-shop.com",
    "http://localhost:4000",
    "null",
    "",
  ])("refuses %s", (origin) => expect(isOriginAllowed(origin, policy)).toBe(false));

  it("allows localhost only while developing", () => {
    const dev = { ...policy, allowLocalhost: true };
    expect(isOriginAllowed("http://localhost:4000", dev)).toBe(true);
    expect(isOriginAllowed("http://localhost.evil.com", dev)).toBe(false);
    expect(isOriginAllowed("http://localhost:4000.evil.com", dev)).toBe(false);
  });

  it("writes the CSP and drops anything that isn't a plain origin", () => {
    expect(frameAncestors({ allowed: ["https://shop.com", "*; x"], allowLocalhost: false })).toBe(
      "frame-ancestors 'self' https://shop.com",
    );
    expect(frameAncestors({ allowed: [], allowLocalhost: true })).toBe(
      "frame-ancestors 'self' http://localhost:*",
    );
  });
});
