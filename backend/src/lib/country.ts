const ISO2_REGEX = /^[A-Z]{2}$/;

export function parseCountryHeader(value?: string | null): string {
  if (!value) {
    return "unknown";
  }
  const normalized = value.trim().toUpperCase();
  return ISO2_REGEX.test(normalized) ? normalized : "unknown";
}
