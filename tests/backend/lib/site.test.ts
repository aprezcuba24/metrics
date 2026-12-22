import { describe, expect, it } from "vitest";
import { HttpError } from "../../../backend/src/lib/http.js";
import {
  UNKNOWN_SITE_KEY,
  goalSiteKey,
  goalSiteKeys,
  originSiteKey,
  resolveSiteKey,
  siteDisplayName,
  siteOriginFromKey,
} from "../../../backend/src/lib/site.js";

const goals = [
  {
    id: "g-web",
    type: "app" as const,
    url: "https://miapp.com",
  },
  {
    id: "g-web-2",
    type: "app" as const,
    url: "https://otra.com/app",
  },
  {
    id: "g-group",
    type: "whatsapp_group" as const,
    url: "https://chat.whatsapp.com/x",
  },
];

describe("lib/site", () => {
  it("con Origin y un solo objetivo app usa goal:{id}", () => {
    expect(
      resolveSiteKey({
        requestOrigin: "https://miapp.com",
        bodySite: "ignored",
        appGoals: goals,
      }),
    ).toBe(goalSiteKey("g-web"));
  });

  it("con Origin y varios objetivos del mismo origen usa origin:{origen}", () => {
    const dup = [
      ...goals,
      { id: "g-web-b", type: "app" as const, url: "https://miapp.com/otra" },
    ];
    expect(
      resolveSiteKey({
        requestOrigin: "https://miapp.com",
        appGoals: dup,
      }),
    ).toBe(originSiteKey("https://miapp.com"));
  });

  it("con Origin sin objetivo app usa origin:{origen}", () => {
    expect(
      resolveSiteKey({
        requestOrigin: "https://solo-origen.com",
        appGoals: goals,
      }),
    ).toBe(originSiteKey("https://solo-origen.com"));
  });

  it("sin Origin usa site como id de objetivo app", () => {
    expect(
      resolveSiteKey({
        bodySite: "g-web",
        appGoals: goals,
      }),
    ).toBe(goalSiteKey("g-web"));
  });

  it("sin Origin y site inválido responde 400", () => {
    expect(() =>
      resolveSiteKey({
        bodySite: "g-group",
        appGoals: goals,
      }),
    ).toThrow(HttpError);

    expect(() =>
      resolveSiteKey({
        bodySite: "no-existe",
        appGoals: goals,
      }),
    ).toThrow(HttpError);
  });

  it("sin Origin ni site queda unknown", () => {
    expect(resolveSiteKey({ appGoals: goals })).toBe(UNKNOWN_SITE_KEY);
  });

  it("WebView local con site usa el objetivo y sin site resuelve por Origin", () => {
    expect(
      resolveSiteKey({
        requestOrigin: "https://localhost",
        bodySite: "g-web",
        appGoals: goals,
      }),
    ).toBe(goalSiteKey("g-web"));

    expect(
      resolveSiteKey({
        requestOrigin: "https://appassets.androidplatform.net",
        bodySite: "g-web",
        appGoals: goals,
      }),
    ).toBe(goalSiteKey("g-web"));

    expect(
      resolveSiteKey({
        requestOrigin: "http://localhost:8080",
        appGoals: goals,
      }),
    ).toBe(originSiteKey("http://localhost:8080"));
  });

  it("WebView local con site inválido responde 400", () => {
    expect(() =>
      resolveSiteKey({
        requestOrigin: "https://localhost",
        bodySite: "no-existe",
        appGoals: goals,
      }),
    ).toThrow(HttpError);
  });

  it("un Origin web normal sigue ignorando site", () => {
    expect(
      resolveSiteKey({
        requestOrigin: "https://miapp.com",
        bodySite: "g-web-2",
        appGoals: goals,
      }),
    ).toBe(goalSiteKey("g-web"));
  });


  it("siteOriginFromKey recupera el origen", () => {
    expect(siteOriginFromKey(goalSiteKey("g-web"), goals)).toBe(
      "https://miapp.com",
    );
    expect(
      siteOriginFromKey(originSiteKey("https://miapp.com"), goals),
    ).toBe("https://miapp.com");
    expect(siteOriginFromKey(UNKNOWN_SITE_KEY, goals)).toBeUndefined();
  });

  it("goalSiteKeys incluye goal:{id} y origin:{origen}", () => {
    expect(
      goalSiteKeys({ id: "g-web", url: "https://miapp.com/landing" }),
    ).toEqual([goalSiteKey("g-web"), originSiteKey("https://miapp.com")]);
    expect(goalSiteKeys({ id: "g-apk", url: "miapp://open" })).toEqual([
      goalSiteKey("g-apk"),
    ]);
  });

  it("siteDisplayName resuelve etiqueta visible", () => {
    const named = [
      { id: "g-web", name: "Mi App" },
      { id: "g-web-2", name: "Otra" },
    ];
    expect(siteDisplayName(UNKNOWN_SITE_KEY, named)).toBe("Sin sitio");
    expect(siteDisplayName(goalSiteKey("g-web"), named)).toBe("Mi App");
    expect(siteDisplayName(goalSiteKey("gone"), named)).toBe("Sitio eliminado");
    expect(siteDisplayName(originSiteKey("https://miapp.com"), named)).toBe(
      "miapp.com",
    );
    expect(siteDisplayName(originSiteKey("not-a-url"), named)).toBe("not-a-url");
  });
});
