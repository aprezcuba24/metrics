const VISITOR_STORAGE_KEY = "mt_visitor_id";

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export function getOrCreateVisitorId(storage?: Storage): string {
  const target = storage ?? (typeof localStorage !== "undefined" ? localStorage : undefined);

  if (target) {
    try {
      const existing = target.getItem(VISITOR_STORAGE_KEY);
      if (existing && existing.trim().length > 0) {
        return existing;
      }
      const created = generateId();
      target.setItem(VISITOR_STORAGE_KEY, created);
      return created;
    } catch {
      return generateId();
    }
  }

  return generateId();
}
