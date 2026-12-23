import { conflict, notFound } from "../lib/http.js";
import { newEntityId } from "../lib/ids.js";
import {
  deleteFunnelsByGoal,
  getFunnel,
  isConditionalCheckFailed,
  listFunnels,
  putFunnel,
  updateFunnel,
} from "../repositories/funnels.js";
import { getGoal } from "../repositories/goals.js";
import type { Goal } from "../types/goal.js";
import type {
  CreateFunnelInput,
  Funnel,
  UpdateFunnelInput,
} from "../types/funnel.js";
import {
  MAX_FUNNELS_PER_GOAL,
  SALE_FUNNEL_ID,
  saleFunnelTemplate,
} from "../types/funnel.js";

function sameSteps(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((step, index) => step === b[index]);
}

function mergeFunnels(goal: Goal, stored: Funnel[]): Funnel[] {
  const hasSale = stored.some((funnel) => funnel.id === SALE_FUNNEL_ID);
  const items = hasSale
    ? stored
    : [
        saleFunnelTemplate(
          goal.tenantId,
          goal.id,
          goal.createdAt,
          goal.updatedAt,
        ),
        ...stored,
      ];
  return items.sort((left, right) => {
    if (left.id === SALE_FUNNEL_ID) return -1;
    if (right.id === SALE_FUNNEL_ID) return 1;
    return left.createdAt.localeCompare(right.createdAt);
  });
}

async function requireAppGoal(tenantId: string, goalId: string): Promise<Goal> {
  const goal = await getGoal(tenantId, goalId);
  if (!goal) {
    throw notFound("Objetivo no encontrado");
  }
  if (goal.type !== "app") {
    throw conflict(
      "Los embudos solo están disponibles en objetivos de tipo aplicación",
    );
  }
  return goal;
}

export async function listGoalFunnels(
  tenantId: string,
  goalId: string,
): Promise<Funnel[]> {
  const goal = await requireAppGoal(tenantId, goalId);
  return mergeFunnels(goal, await listFunnels(tenantId, goalId));
}

export async function createGoalFunnel(
  tenantId: string,
  goalId: string,
  input: CreateFunnelInput,
): Promise<Funnel> {
  const goal = await requireAppGoal(tenantId, goalId);
  const existing = mergeFunnels(goal, await listFunnels(tenantId, goalId));
  if (existing.length >= MAX_FUNNELS_PER_GOAL) {
    throw conflict("Este objetivo ya tiene el máximo de 5 embudos");
  }
  const now = new Date().toISOString();
  const funnel: Funnel = {
    id: newEntityId(),
    tenantId,
    goalId,
    name: input.name,
    steps: input.steps,
    windowDays: input.windowDays,
    active: true,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
  await putFunnel(funnel);
  return funnel;
}

export async function updateGoalFunnel(
  tenantId: string,
  goalId: string,
  funnelId: string,
  input: UpdateFunnelInput,
): Promise<Funnel> {
  const goal = await requireAppGoal(tenantId, goalId);
  const stored = await getFunnel(tenantId, goalId, funnelId);
  const current =
    stored ??
    (funnelId === SALE_FUNNEL_ID
      ? saleFunnelTemplate(tenantId, goalId, goal.createdAt, goal.updatedAt)
      : null);
  if (!current) {
    throw notFound("Embudo no encontrado");
  }

  const now = new Date().toISOString();
  const versionChanged =
    !sameSteps(current.steps, input.steps) ||
    current.windowDays !== input.windowDays;
  const next: Funnel = {
    ...current,
    name: input.name,
    steps: input.steps,
    windowDays: input.windowDays,
    active: input.active,
    version: versionChanged ? current.version + 1 : current.version,
    updatedAt: now,
  };

  try {
    if (!stored) {
      await putFunnel(next);
      return next;
    }
    return await updateFunnel(next, stored.updatedAt);
  } catch (err) {
    if (isConditionalCheckFailed(err)) {
      throw conflict(
        "El embudo cambió mientras se guardaba. Vuelve a intentarlo",
      );
    }
    throw err;
  }
}

export async function deleteGoalFunnels(
  tenantId: string,
  goalId: string,
): Promise<void> {
  await deleteFunnelsByGoal(tenantId, goalId);
}
