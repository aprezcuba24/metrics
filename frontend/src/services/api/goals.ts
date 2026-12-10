import type { Goal, GoalInput } from "../../types/goal";
import { apiFetch } from "./client";

export async function listGoals(): Promise<Goal[]> {
  const data = await apiFetch<{ items: Goal[] }>("/v1/goals");
  return data.items;
}

export function createGoal(input: GoalInput): Promise<Goal> {
  return apiFetch<Goal>("/v1/goals", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateGoal(id: string, input: GoalInput): Promise<Goal> {
  return apiFetch<Goal>(`/v1/goals/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function deleteGoal(id: string): Promise<void> {
  return apiFetch<void>(`/v1/goals/${id}`, { method: "DELETE" });
}
