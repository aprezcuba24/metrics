import { describe, expect, it } from "vitest";
import {
  isTrustedEdge,
  parseViewerAddress,
  resolveClientIp,
  resolveEdgeCountry,
} from "../../../backend/src/lib/edge.js";

describe("parseViewerAddress", () => {
  it("extrae IPv4 con puerto", () => {
    expect(parseViewerAddress("198.51.100.10:46532")).toBe("198.51.100.10");
  });

  it("extrae IPv6 entre corchetes con puerto", () => {
    expect(parseViewerAddress("[2001:db8::1]:46532")).toBe("2001:db8::1");
  });

  it("acepta IPv4 sin puerto y descarta valores vacíos o malformados", () => {
    expect(parseViewerAddress("198.51.100.10")).toBe("198.51.100.10");
    expect(parseViewerAddress("")).toBeNull();
    expect(parseViewerAddress("   ")).toBeNull();
    expect(parseViewerAddress("[]:1234")).toBeNull();
    expect(parseViewerAddress("[2001:db8::1")).toBeNull();
  });
});

describe("isTrustedEdge", () => {
  it("confía por defecto si EDGE_SECRET está vacío", () => {
    expect(isTrustedEdge(undefined, "")).toBe(true);
    expect(isTrustedEdge("cualquiera", "")).toBe(true);
  });

  it("exige coincidencia exacta cuando EDGE_SECRET está definido", () => {
    expect(isTrustedEdge("secreto-123", "secreto-123")).toBe(true);
    expect(isTrustedEdge("secreto-124", "secreto-123")).toBe(false);
    expect(isTrustedEdge("corto", "secreto-123")).toBe(false);
    expect(isTrustedEdge(undefined, "secreto-123")).toBe(false);
  });
});

describe("resolveEdgeCountry", () => {
  it("acepta el país cuando el borde es confiable", () => {
    expect(resolveEdgeCountry("es", "ok", "ok")).toBe("ES");
    expect(resolveEdgeCountry("CO", undefined, "")).toBe("CO");
  });

  it("devuelve unknown si el secreto de borde no coincide", () => {
    expect(resolveEdgeCountry("ES", "malo", "ok")).toBe("unknown");
    expect(resolveEdgeCountry("ES", undefined, "ok")).toBe("unknown");
  });
});

describe("resolveClientIp", () => {
  const apiGwEvent = {
    requestContext: { http: { sourceIp: "203.0.113.9" } },
  };

  it("usa CloudFront-Viewer-Address cuando el borde es confiable", () => {
    expect(
      resolveClientIp({
        event: apiGwEvent,
        viewerAddress: "198.51.100.25:51234",
        edgeHeader: "ok",
        edgeSecret: "ok",
      }),
    ).toBe("198.51.100.25");
  });

  it("ignora CloudFront-Viewer-Address y usa sourceIp si el borde no coincide", () => {
    expect(
      resolveClientIp({
        event: apiGwEvent,
        viewerAddress: "198.51.100.25:51234",
        forwardedFor: "198.51.100.99",
        edgeHeader: "falso",
        edgeSecret: "ok",
      }),
    ).toBe("203.0.113.9");
  });

  it("mantiene x-forwarded-for en local cuando no hay sourceIp", () => {
    expect(
      resolveClientIp({
        forwardedFor: "198.51.100.42, 10.0.0.1",
        edgeSecret: "",
      }),
    ).toBe("198.51.100.42");
  });
});
