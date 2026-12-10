import { describe, expect, it } from "vitest";
import { parseUserAgent } from "../../../backend/src/lib/userAgent.js";

describe("parseUserAgent", () => {
  it("detecta móvil Android", () => {
    expect(
      parseUserAgent(
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36",
      ),
    ).toEqual({ device: "mobile", os: "android" });
  });

  it("detecta tablet iPad con iOS", () => {
    expect(
      parseUserAgent(
        "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1",
      ),
    ).toEqual({ device: "tablet", os: "ios" });
  });

  it("detecta escritorio macOS y Windows", () => {
    expect(
      parseUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0",
      ),
    ).toEqual({ device: "desktop", os: "macos" });
    expect(
      parseUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0",
      ),
    ).toEqual({ device: "desktop", os: "windows" });
  });

  it("devuelve unknown y other cuando está vacío o no reconocido", () => {
    expect(parseUserAgent("")).toEqual({ device: "unknown", os: "other" });
    expect(parseUserAgent("curl/8.4.0")).toEqual({
      device: "unknown",
      os: "other",
    });
  });
});
