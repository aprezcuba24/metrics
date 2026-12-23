import { HttpError } from "./http.js";
import type { Goal } from "../types/goal.js";

export const UNKNOWN_SITE_KEY = "unknown";

export function originOfUrl(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function goalSiteKey(goalId: string): string {
  return `goal:${goalId}`;
}

export function originSiteKey(origin: string): string {
  return `origin:${origin}`;
}

/**
 * Claves de sitio de un objetivo: `goal:{id}` y, si la URL tiene origen,
 * `origin:{origen}`. Dos objetivos con el mismo origen comparten esa clave.
 */
export function goalSiteKeys(goal: Pick<Goal, "id" | "url">): string[] {
  const keys = [goalSiteKey(goal.id)];
  const origin = originOfUrl(goal.url);
  if (origin) {
    keys.push(originSiteKey(origin));
  }
  return keys;
}

export function siteOriginFromKey(
  siteKey: string,
  appGoals: Pick<Goal, "id" | "url">[],
): string | undefined {
  if (siteKey.startsWith("origin:")) {
    return siteKey.slice("origin:".length) || undefined;
  }
  if (siteKey.startsWith("goal:")) {
    const id = siteKey.slice("goal:".length);
    const goal = appGoals.find((g) => g.id === id);
    return goal ? (originOfUrl(goal.url) ?? undefined) : undefined;
  }
  return undefined;
}

/**
 * Nombre visible del sitio al leer stats. Usa los objetivos actuales.
 */
export function siteDisplayName(
  siteKey: string,
  appGoals: Pick<Goal, "id" | "name">[],
): string {
  if (siteKey === UNKNOWN_SITE_KEY) {
    return "Sin sitio";
  }
  if (siteKey.startsWith("goal:")) {
    const id = siteKey.slice("goal:".length);
    const goal = appGoals.find((g) => g.id === id);
    return goal?.name ?? "Sitio eliminado";
  }
  if (siteKey.startsWith("origin:")) {
    const origin = siteKey.slice("origin:".length);
    try {
      return new URL(origin).host || origin;
    } catch {
      return origin;
    }
  }
  return siteKey;
}

/**
 * Contenedor local de una WebView: el Origin no identifica el sitio público.
 * Solo http(s); `file:` y `capacitor:` no se pueden registrar como origen.
 */
export function isLocalContainerOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return host === "localhost" || host === "appassets.androidplatform.net";
  } catch {
    return false;
  }
}

/**
 * Resuelve el siteKey de un entry, evento o conversión.
 * Con Origin de petición se ignora `bodySite`, salvo un contenedor local
 * que sí envía `site`. Sin Origin, `bodySite` debe ser el id de un objetivo
 * app del tenant.
 */
export function resolveSiteKey(input: {
  requestOrigin?: string | null;
  bodySite?: string;
  appGoals: Pick<Goal, "id" | "type" | "url">[];
}): string {
  const apps = input.appGoals.filter((g) => g.type === "app");

  if (input.requestOrigin) {
    const bodySite = input.bodySite?.trim();
    if (isLocalContainerOrigin(input.requestOrigin) && bodySite) {
      const goal = apps.find((g) => g.id === bodySite);
      if (!goal) {
        throw new HttpError(400, "site inválido");
      }
      return goalSiteKey(goal.id);
    }
    const matches = apps.filter(
      (g) => originOfUrl(g.url) === input.requestOrigin,
    );
    if (matches.length === 1) {
      return goalSiteKey(matches[0]!.id);
    }
    return originSiteKey(input.requestOrigin);
  }

  const bodySite = input.bodySite?.trim();
  if (bodySite) {
    const goal = apps.find((g) => g.id === bodySite);
    if (!goal) {
      throw new HttpError(400, "site inválido");
    }
    return goalSiteKey(goal.id);
  }

  return UNKNOWN_SITE_KEY;
}
