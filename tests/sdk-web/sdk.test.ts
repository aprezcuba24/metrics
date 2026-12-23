// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildLandingPath, readConfig } from "../../sdk-web/src/config.js";
import { createMetricsApi } from "../../sdk-web/src/index.js";
import { sendEvent } from "../../sdk-web/src/transport.js";
import { getOrCreateVisitorId } from "../../sdk-web/src/visitor.js";

describe("sdk-web", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    document.head.innerHTML = "";
  });

  it("readConfig lee data-key, data-api y el parámetro mt", () => {
    const script = document.createElement("script");
    script.setAttribute("data-key", "pk_test");
    script.setAttribute("data-api", "https://api.ejemplo.com/");
    document.head.appendChild(script);

    const cfg = readConfig(document, {
      ...window.location,
      pathname: "/producto/arroz",
      search: "?foo=1&mt=code123",
    } as Location);

    expect(cfg).toEqual({
      publicKey: "pk_test",
      apiUrl: "https://api.ejemplo.com",
      mtCode: "code123",
      landingPath: "/producto/arroz?foo=1",
    });
  });

  it("buildLandingPath quita mt, conserva el resto de la query y omite el hash", () => {
    expect(buildLandingPath({ pathname: "/producto", search: "?id=5&mt=abc" })).toBe(
      "/producto?id=5",
    );
    expect(buildLandingPath({ pathname: "/", search: "?mt=abc" })).toBe("/");
    expect(buildLandingPath({ pathname: "/blog", search: "" })).toBe("/blog");
  });

  it("getOrCreateVisitorId genera y persiste el mismo ID en localStorage", () => {
    const first = getOrCreateVisitorId(localStorage);
    const second = getOrCreateVisitorId(localStorage);
    expect(first.length).toBeGreaterThan(0);
    expect(second).toBe(first);
  });

  it("sendEvent envía POST con x-mt-key y keepalive y no lanza si fetch falla", async () => {
    const fetchOk = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    await sendEvent(
      "https://api.ejemplo.com",
      "pk_test",
      { type: "visit", code: "c1", visitorId: "v1", ts: "2026-01-01T00:00:00.000Z" },
      fetchOk,
    );
    expect(fetchOk).toHaveBeenCalledWith(
      "https://api.ejemplo.com/v1/events",
      expect.objectContaining({
        method: "POST",
        keepalive: true,
        headers: expect.objectContaining({ "x-mt-key": "pk_test" }),
      }),
    );

    const fetchFail = vi.fn().mockRejectedValue(new Error("network"));
    await expect(
      sendEvent(
        "https://api.ejemplo.com",
        "pk_test",
        { type: "conversion", visitorId: "v1", ts: "2026-01-01T00:00:00.000Z" },
        fetchFail,
      ),
    ).resolves.toBeUndefined();
  });

  it("deduplica la visita por sesión y envía conversiones con track", () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    const cfg = {
      publicKey: "pk_test",
      apiUrl: "https://api.ejemplo.com",
      mtCode: "code123",
      landingPath: "/producto?id=5",
    };

    const api1 =     createMetricsApi(cfg, {
      localStorage,
      sessionStorage,
      fetch: fetchMock,
      referrer: "https://www.google.com/",
    });
    createMetricsApi(cfg, {
      localStorage,
      sessionStorage,
      fetch: fetchMock,
      referrer: "https://www.google.com/",
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const entryBody = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(entryBody).toMatchObject({
      type: "entry",
      path: "/producto?id=5",
      viaMessage: true,
      referrer: "https://www.google.com/",
    });
    expect(entryBody).not.toHaveProperty("site");
    const visitBody = JSON.parse(fetchMock.mock.calls[1][1].body as string);
    expect(visitBody).toMatchObject({
      type: "visit",
      code: "code123",
      path: "/producto?id=5",
    });

    api1.track("signup", { value: 10 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const convBody = JSON.parse(fetchMock.mock.calls[2][1].body as string);
    expect(convBody).toMatchObject({
      type: "conversion",
      name: "signup",
      value: 10,
      visitorId: visitBody.visitorId,
    });
  });

  it("envía un solo entry por sesión con viaMessage=false sin mt y sin visit", () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    const cfg = {
      publicKey: "pk_test",
      apiUrl: "https://api.ejemplo.com",
      mtCode: null,
      landingPath: "/blog/receta",
    };

    createMetricsApi(cfg, { localStorage, sessionStorage, fetch: fetchMock });
    createMetricsApi(cfg, { localStorage, sessionStorage, fetch: fetchMock });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body).toMatchObject({
      type: "entry",
      path: "/blog/receta",
      viaMessage: false,
    });
    expect(body).not.toHaveProperty("referrer");
  });

  it("omite referrer vacío en el entry", () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    const cfg = {
      publicKey: "pk_test",
      apiUrl: "https://api.ejemplo.com",
      mtCode: null,
      landingPath: "/",
    };

    createMetricsApi(cfg, {
      localStorage,
      sessionStorage,
      fetch: fetchMock,
      referrer: "   ",
    });

    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body).not.toHaveProperty("referrer");
  });

  it("envía un event con nombre, elemento y method", () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    const cfg = {
      publicKey: "pk_test",
      apiUrl: "https://api.ejemplo.com",
      mtCode: null,
      landingPath: "/producto/arroz",
    };

    const api = createMetricsApi(cfg, { localStorage, sessionStorage, fetch: fetchMock });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    api.event("share", {
      item: { id: "arroz-1kg", type: "product", name: "Arroz 1 kg" },
      method: "whatsapp",
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const body = JSON.parse(fetchMock.mock.calls[1][1].body as string);
    expect(body).toMatchObject({
      type: "event",
      name: "share",
      item: { id: "arroz-1kg", type: "product", name: "Arroz 1 kg" },
      method: "whatsapp",
      visitorId: JSON.parse(fetchMock.mock.calls[0][1].body as string).visitorId,
    });
    expect(body).not.toHaveProperty("value");
    expect(body).not.toHaveProperty("orderId");
    expect(body).not.toHaveProperty("site");
  });

  it("omite un event con nombre vacío o solo espacios", () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    const cfg = {
      publicKey: "pk_test",
      apiUrl: "https://api.ejemplo.com",
      mtCode: null,
      landingPath: "/",
    };

    const api = createMetricsApi(cfg, { localStorage, sessionStorage, fetch: fetchMock });
    api.event("");
    api.event("   ");

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("convierte un item.id numérico a texto y omite campos vacíos", () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    const cfg = {
      publicKey: "pk_test",
      apiUrl: "https://api.ejemplo.com",
      mtCode: null,
      landingPath: "/",
    };

    const api = createMetricsApi(cfg, { localStorage, sessionStorage, fetch: fetchMock });
    api.event("  view_item  ", {
      item: { id: 42, type: "  ", name: "  Arroz 1 kg  " },
      method: "  whatsapp  ",
      orderId: "  ",
    });

    const body = JSON.parse(fetchMock.mock.calls[1][1].body as string);
    expect(body).toMatchObject({
      type: "event",
      name: "view_item",
      item: { id: "42", name: "Arroz 1 kg" },
      method: "whatsapp",
    });
    expect(body.item).not.toHaveProperty("type");
    expect(body).not.toHaveProperty("orderId");
  });

  it("envía track con item, method y orderId", () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    const cfg = {
      publicKey: "pk_test",
      apiUrl: "https://api.ejemplo.com",
      mtCode: null,
      landingPath: "/",
    };

    const api = createMetricsApi(cfg, { localStorage, sessionStorage, fetch: fetchMock });
    api.track("purchase", {
      value: 24.5,
      orderId: 1001,
      item: { id: "arroz-1kg", type: "product", name: "Arroz 1 kg" },
      method: "card",
    });

    const body = JSON.parse(fetchMock.mock.calls[1][1].body as string);
    expect(body).toMatchObject({
      type: "conversion",
      name: "purchase",
      value: 24.5,
      orderId: "1001",
      item: { id: "arroz-1kg", type: "product", name: "Arroz 1 kg" },
      method: "card",
    });
  });

  it("el track antiguo produce el mismo cuerpo sin campos nuevos", () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    const cfg = {
      publicKey: "pk_test",
      apiUrl: "https://api.ejemplo.com",
      mtCode: null,
      landingPath: "/",
    };

    const api = createMetricsApi(cfg, { localStorage, sessionStorage, fetch: fetchMock });
    api.track("signup", { value: 1 });

    const body = JSON.parse(fetchMock.mock.calls[1][1].body as string);
    expect(body).toEqual({
      type: "conversion",
      visitorId: JSON.parse(fetchMock.mock.calls[0][1].body as string).visitorId,
      name: "signup",
      value: 1,
      ts: body.ts,
    });
    expect(body).not.toHaveProperty("item");
    expect(body).not.toHaveProperty("method");
    expect(body).not.toHaveProperty("orderId");
  });

  it("omite value si no es finito", () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    const cfg = {
      publicKey: "pk_test",
      apiUrl: "https://api.ejemplo.com",
      mtCode: null,
      landingPath: "/",
    };

    const api = createMetricsApi(cfg, { localStorage, sessionStorage, fetch: fetchMock });
    api.track("signup", { value: Number.NaN });
    api.track("signup", { value: Number.POSITIVE_INFINITY });

    const nanBody = JSON.parse(fetchMock.mock.calls[1][1].body as string);
    const infBody = JSON.parse(fetchMock.mock.calls[2][1].body as string);
    expect(nanBody).not.toHaveProperty("value");
    expect(infBody).not.toHaveProperty("value");
  });

  it("sin configuración, event y track no envían nada", () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    const api = createMetricsApi(null, { localStorage, sessionStorage, fetch: fetchMock });

    api.event("share", { method: "whatsapp" });
    api.track("signup", { value: 1 });

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
