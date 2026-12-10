import { createHash } from "node:crypto";

export function dailyVisitorHash(
  ip: string,
  userAgent: string,
  salt: string,
  date: Date = new Date(),
): string {
  const day = date.toISOString().slice(0, 10);
  return createHash("sha256")
    .update(`${day}|${ip}|${userAgent}|${salt}`)
    .digest("hex");
}
