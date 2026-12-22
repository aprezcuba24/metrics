export const EVENT_TTL_SECONDS = 90 * 24 * 60 * 60;
export const MAX_USER_AGENT_LENGTH = 512;

export function eventExpiresAt(now: Date): number {
  return Math.floor(now.getTime() / 1000) + EVENT_TTL_SECONDS;
}

export const MAX_LANDING_PATH_LENGTH = 200;

/**
 * Normaliza una ruta de entrada: conserva pathname + query sin el parámetro
 * `mt` ni el hash, y la trunca para caber en la clave de ordenación.
 * Devuelve undefined si no es una ruta válida.
 */
export function normalizeLandingPath(
  raw: string | undefined,
): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return undefined;
  try {
    const url = new URL(trimmed, "http://x");
    url.searchParams.delete("mt");
    const search = url.searchParams.toString();
    const path = search ? `${url.pathname}?${search}` : url.pathname;
    return path.slice(0, MAX_LANDING_PATH_LENGTH);
  } catch {
    return undefined;
  }
}

export function truncateUserAgent(userAgent: string): string {
  return userAgent.slice(0, MAX_USER_AGENT_LENGTH);
}

/** Convierte un ISO con zona a UTC para ordenar el recorrido del visitante. */
export function utcIso(ts: string, fallback = new Date()): string {
  const parsed = new Date(ts);
  return Number.isNaN(parsed.getTime())
    ? fallback.toISOString()
    : parsed.toISOString();
}

export interface LandingPathParam {
  key: string;
  value: string;
}

export interface SplitLandingPath {
  pathname: string;
  params: LandingPathParam[];
}

/**
 * Parte una ruta de entrada ya normalizada en pathname y parámetros GET
 * decodificados, en el orden de la query.
 */
export function splitLandingPath(path: string): SplitLandingPath {
  try {
    const url = new URL(path, "http://x");
    const params: LandingPathParam[] = [];
    url.searchParams.forEach((value, key) => {
      params.push({ key, value });
    });
    return { pathname: url.pathname, params };
  } catch {
    return { pathname: path, params: [] };
  }
}
