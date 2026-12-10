import { describe, expect, it } from "vitest";
import { isPreviewBot } from "../../../backend/src/lib/bots.js";

describe("isPreviewBot", () => {
  it("detecta bots comunes de vista previa", () => {
    expect(isPreviewBot("facebookexternalhit/1.1")).toBe(true);
    expect(isPreviewBot("Twitterbot/1.0")).toBe(true);
    expect(isPreviewBot("WhatsApp/2.23.20.0")).toBe(true);
    expect(isPreviewBot("TelegramBot (like TwitterBot)")).toBe(true);
    expect(isPreviewBot("Slackbot-LinkExpanding 1.0")).toBe(true);
    expect(isPreviewBot("Mozilla/5.0 (compatible; Discordbot/2.0)")).toBe(true);
    expect(isPreviewBot("LinkedInBot/1.0")).toBe(true);
    expect(isPreviewBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
  });

  it("considera vista previa un user-agent vacío o ausente", () => {
    expect(isPreviewBot("")).toBe(true);
    expect(isPreviewBot("   ")).toBe(true);
    expect(isPreviewBot(undefined)).toBe(true);
    expect(isPreviewBot(null)).toBe(true);
  });

  it("no marca navegadores normales como bots", () => {
    expect(
      isPreviewBot(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
      ),
    ).toBe(false);
    expect(
      isPreviewBot(
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
      ),
    ).toBe(false);
  });
});
