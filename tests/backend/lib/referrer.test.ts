import { describe, expect, it } from "vitest";
import {
  classifyEntrySource,
  isAiHost,
  isGoogleSearchHost,
} from "../../../backend/src/lib/referrer.js";

describe("lib/referrer", () => {
  it("viaMessage gana sobre cualquier referrer", () => {
    expect(
      classifyEntrySource({
        viaMessage: true,
        referrer: "https://www.google.com/",
        path: "/",
      }),
    ).toBe("message");
  });

  it("sin referrer es directo", () => {
    expect(
      classifyEntrySource({ viaMessage: false, path: "/home" }),
    ).toBe("direct");
    expect(
      classifyEntrySource({
        viaMessage: false,
        referrer: "  ",
        path: "/home",
      }),
    ).toBe("direct");
  });

  it("mismo origen que el sitio es directo", () => {
    expect(
      classifyEntrySource({
        viaMessage: false,
        referrer: "https://miapp.com/otra",
        path: "/producto",
        siteOrigin: "https://miapp.com",
      }),
    ).toBe("direct");
  });

  it("detecta Google orgánico y el anuncio de Google como referral", () => {
    expect(isGoogleSearchHost("www.google.com")).toBe(true);
    expect(isGoogleSearchHost("google.es")).toBe(true);
    expect(isGoogleSearchHost("gemini.google.com")).toBe(false);

    expect(
      classifyEntrySource({
        viaMessage: false,
        referrer: "https://www.google.com/search?q=arroz",
        path: "/producto",
      }),
    ).toBe("google");

    expect(
      classifyEntrySource({
        viaMessage: false,
        referrer: "https://www.google.com/",
        path: "/producto?gclid=abc",
      }),
    ).toBe("referral");

    expect(
      classifyEntrySource({
        viaMessage: false,
        referrer: "android-app://com.google.android.googlequicksearchbox",
        path: "/",
      }),
    ).toBe("google");
  });

  it("detecta asistentes de IA", () => {
    expect(isAiHost("chatgpt.com")).toBe(true);
    expect(isAiHost("gemini.google.com")).toBe(true);

    expect(
      classifyEntrySource({
        viaMessage: false,
        referrer: "https://chatgpt.com/",
        path: "/",
      }),
    ).toBe("ai");

    expect(
      classifyEntrySource({
        viaMessage: false,
        referrer: "https://www.perplexity.ai/search",
        path: "/blog",
      }),
    ).toBe("ai");

    expect(
      classifyEntrySource({
        viaMessage: false,
        referrer: "android-app://com.openai.chatgpt",
        path: "/",
      }),
    ).toBe("ai");
  });

  it("cualquier otro referrer externo es referral", () => {
    expect(
      classifyEntrySource({
        viaMessage: false,
        referrer: "https://facebook.com/",
        path: "/",
      }),
    ).toBe("referral");
  });
});
