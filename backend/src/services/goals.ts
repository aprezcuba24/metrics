import { notFound } from "../lib/http.js";
import { newEntityId } from "../lib/ids.js";
import {
  deleteGoal,
  getGoal,
  listGoals,
  putGoal,
  updateGoal,
} from "../repositories/goals.js";
import type {
  CreateGoalInput,
  Goal,
  UpdateGoalInput,
} from "../types/goal.js";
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
  await getTenantGoal(tenantId, id);
  return updateGoal(tenantId, id, input, new Date().toISOString());
}

export async function deleteTenantGoal(
  tenantId: string,
  id: string,
): Promise<void> {
  await getTenantGoal(tenantId, id);
  await assertNotReferenced(tenantId, "goalIds", id, "objetivo");
  await deleteGoal(tenantId, id);
}
