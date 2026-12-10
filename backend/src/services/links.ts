import { conflict, notFound } from "../lib/http.js";
import { newLinkCode } from "../lib/ids.js";
import {
  listLinksByGoal,
  listLinksByMessage,
  putLink,
  setLinkActive,
  updateLinkTarget,
} from "../repositories/links.js";
import { getMessage } from "../repositories/messages.js";
import type { Goal } from "../types/goal.js";
import type { Link, LinkView } from "../types/link.js";
import type { Message } from "../types/message.js";

const MAX_CODE_RETRIES = 3;

function getLinkBaseUrl(): string {
  return process.env.LINK_BASE_URL ?? "http://localhost:3000";
}

function isCollisionError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return (
    err.name === "TransactionCanceledException" ||
    err.name === "ConditionalCheckFailedException"
  );
}

export function buildLinkUrl(
  link: Pick<Link, "code" | "goalType" | "targetUrl">,
  baseUrl = getLinkBaseUrl(),
): string {
  if (link.goalType === "app") {
    const url = new URL(link.targetUrl);
    url.searchParams.set("mt", link.code);
    return url.toString();
  }
  return `${baseUrl.replace(/\/+$/, "")}/r/${link.code}`;
}

export function toLinkView(link: Link): LinkView {
  return {
    ...link,
    kind: link.goalType === "app" ? "app" : "short",
    url: buildLinkUrl(link),
  };
}

async function createLinkWithRetry(base: Omit<Link, "code">): Promise<Link> {
  for (let attempt = 1; attempt <= MAX_CODE_RETRIES; attempt++) {
    const link: Link = { code: newLinkCode(), ...base };
    try {
      await putLink(link);
      return link;
    } catch (err) {
      if (!isCollisionError(err) || attempt === MAX_CODE_RETRIES) {
        throw err;
      }
    }
  }
  throw new Error("No se pudo generar un código único de enlace");
}

function pairKey(channelId: string, goalId: string): string {
  return `${channelId}#${goalId}`;
}

export async function syncMessageLinks(
  tenantId: string,
  message: Message,
  goals: Goal[],
): Promise<Link[]> {
  const existing = await listLinksByMessage(tenantId, message.id);
  const existingByPair = new Map(
    existing.map((link) => [pairKey(link.channelId, link.goalId), link]),
  );
  const goalsById = new Map(goals.map((goal) => [goal.id, goal]));
  const desiredPairs = new Set<string>();
  const now = new Date().toISOString();
  const result: Link[] = [];

  for (const channelId of message.channelIds) {
    for (const goalId of message.goalIds) {
      const key = pairKey(channelId, goalId);
      desiredPairs.add(key);
      const current = existingByPair.get(key);

      if (current) {
        if (!current.active) {
          await setLinkActive(tenantId, current.code, true, now);
          result.push({ ...current, active: true, updatedAt: now });
        } else {
          result.push(current);
        }
      } else {
        const goal = goalsById.get(goalId);
        if (!goal) continue;
        const created = await createLinkWithRetry({
          tenantId,
          messageId: message.id,
          channelId,
          goalId,
          goalType: goal.type,
          targetUrl: goal.url,
          active: true,
          createdAt: now,
          updatedAt: now,
        });
        result.push(created);
      }
    }
  }

  for (const link of existing) {
    if (!desiredPairs.has(pairKey(link.channelId, link.goalId))) {
      if (link.active) {
        await setLinkActive(tenantId, link.code, false, now);
        result.push({ ...link, active: false, updatedAt: now });
      } else {
        result.push(link);
      }
    }
  }

  return result;
}

export async function listMessageLinks(
  tenantId: string,
  messageId: string,
): Promise<LinkView[]> {
  const message = await getMessage(tenantId, messageId);
  if (!message) {
    throw notFound("Mensaje no encontrado");
  }
  const links = await listLinksByMessage(tenantId, messageId);
  return links.map(toLinkView);
}

export async function assertMessageHasNoLinks(
  tenantId: string,
  messageId: string,
): Promise<void> {
  const links = await listLinksByMessage(tenantId, messageId);
  if (links.length > 0) {
    throw conflict(
      "No se puede borrar el mensaje porque ya tiene enlaces generados",
    );
  }
}

export async function propagateGoalTarget(
  tenantId: string,
  goal: Goal,
): Promise<void> {
  const links = await listLinksByGoal(tenantId, goal.id);
  const now = new Date().toISOString();
  await Promise.all(
    links
      .filter((link) => link.targetUrl !== goal.url)
      .map((link) => updateLinkTarget(tenantId, link.code, goal.url, now)),
  );
}
