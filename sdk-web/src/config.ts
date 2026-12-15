export interface SdkConfig {
  publicKey: string;
  apiUrl: string;
  mtCode: string | null;
  landingPath: string;
}

export function buildLandingPath(loc: Pick<Location, "pathname" | "search">): string {
  const pathname = loc.pathname || "/";
  const params = new URLSearchParams(loc.search ?? "");
  params.delete("mt");
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function readConfig(
  doc: Document = document,
  loc: Location = window.location,
): SdkConfig | null {
  const script =
    doc.currentScript ?? doc.querySelector<HTMLScriptElement>("script[data-key]");
  const publicKey = script?.getAttribute("data-key")?.trim() ?? "";
  const rawApi = script?.getAttribute("data-api")?.trim() ?? "";

  if (!publicKey || !rawApi) {
    return null;
  }

  const apiUrl = rawApi.replace(/\/+$/, "");
  const params = new URLSearchParams(loc.search);
  const rawCode = params.get("mt")?.trim() ?? "";

  return {
    publicKey,
    apiUrl,
    mtCode: rawCode.length > 0 ? rawCode : null,
    landingPath: buildLandingPath(loc),
  };
}
