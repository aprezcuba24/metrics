import { conflict, notFound } from "../lib/http.js";
import { newEntityId } from "../lib/ids.js";
import {
  deleteGoal,
  getGoal,
  listGoals,
  putGoal,
  updateGoal,
} from "../repositories/goals.js";
import { listLinksByGoal } from "../repositories/links.js";
import type {
  CreateGoalInput,
  Goal,
  UpdateGoalInput,
} from "../types/goal.js";
import { propagateGoalTarget } from "./links.js";
import { deleteGoalFunnels } from "./funnels.js";
import { assertNotReferenced } from "./references.js";

export async function listTenantGoals(tenantId: string): Promise<Goal[]> {
  return listGoals(tenantId);
}

export async function getTenantGoal(
  tenantId: string,
  id: string,
): Promise<Goal> {
  const goal = await getGoal(tenantId, id);
  if (!goal) {
    throw notFound("Objetivo no encontrado");
  }
  return goal;
}

export async function createTenantGoal(
  tenantId: string,
  input: CreateGoalInput,
): Promise<Goal> {
  const now = new Date().toISOString();
  const goal: Goal = {
    id: newEntityId(),
    tenantId,
    name: input.name,
    type: input.type,
    url: input.url,
    createdAt: now,
    updatedAt: now,
  };
  await putGoal(goal);
  return goal;
}

export async function updateTenantGoal(
  tenantId: string,
  id: string,
  input: UpdateGoalInput,
): Promise<Goal> {
  const existing = await getTenantGoal(tenantId, id);
  if (existing.type !== input.type) {
    const links = await listLinksByGoal(tenantId, id);
    if (links.length > 0) {
      throw conflict(
        "No se puede cambiar el tipo del objetivo porque ya tiene enlaces asociados",
      );
    }
    await assertNotReferenced(tenantId, "goalIds", id, "objetivo");
  }
  const updated = await updateGoal(
    tenantId,
    id,
    input,
    new Date().toISOString(),
  );
  if (existing.url !== updated.url) {
    await propagateGoalTarget(tenantId, updated);
  }
  return updated;
}

export async function deleteTenantGoal(
  tenantId: string,
  id: string,
): Promise<void> {
  await getTenantGoal(tenantId, id);
  await assertNotReferenced(tenantId, "goalIds", id, "objetivo");
  await deleteGoal(tenantId, id);
  await deleteGoalFunnels(tenantId, id);
}
