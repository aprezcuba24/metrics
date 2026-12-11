import { timingSafeEqual } from "node:crypto";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { parseCountryHeader } from "./country.js";

export function parseViewerAddress(value?: string | null): string | null {
  const trimmed = value?.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith("[")) {
    const endBracket = trimmed.indexOf("]");
    if (endBracket <= 1) {
      return null;
    }
    return trimmed.slice(1, endBracket);
  }

  const colonIndex = trimmed.lastIndexOf(":");
  const ip = colonIndex > 0 ? trimmed.slice(0, colonIndex) : trimmed;
  return ip.length > 0 ? ip : null;
}

export function isTrustedEdge(
  edgeHeader?: string | null,
  edgeSecret = process.env.EDGE_SECRET ?? "",
): boolean {
  if (!edgeSecret) {
    return true;
  }
  if (!edgeHeader) {
    return false;
  }
  const actual = Buffer.from(edgeHeader, "utf8");
  const expected = Buffer.from(edgeSecret, "utf8");
  if (actual.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(actual, expected);
}

export function resolveEdgeCountry(
  countryHeader?: string | null,
  edgeHeader?: string | null,
  edgeSecret?: string,
): string {
  if (!isTrustedEdge(edgeHeader, edgeSecret)) {
    return "unknown";
  }
  return parseCountryHeader(countryHeader);
}

export interface ResolveClientIpInput {
  event?: unknown;
  viewerAddress?: string | null;
  forwardedFor?: string | null;
  edgeHeader?: string | null;
  edgeSecret?: string;
}

export function resolveClientIp(input: ResolveClientIpInput): string {
  const trusted = isTrustedEdge(input.edgeHeader, input.edgeSecret);
  if (trusted) {
    const viewerIp = parseViewerAddress(input.viewerAddress);
    if (viewerIp) {
      return viewerIp;
    }
  }

  const sourceIp = (input.event as APIGatewayProxyEventV2 | undefined)
    ?.requestContext?.http?.sourceIp;
  if (typeof sourceIp === "string" && sourceIp.length > 0) {
    return sourceIp;
  }

  if (trusted) {
    return input.forwardedFor?.split(",")[0]?.trim() ?? "";
  }
  return "";
}
