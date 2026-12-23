import type {
  Funnel,
  FunnelCreateInput,
  FunnelUpdateInput,
} from "../../types/funnel";
import { apiFetch } from "./client";

export async function listGoalFunnels(goalId: string): Promise<Funnel[]> {
  const data = await apiFetch<{ items: Funnel[] }>(
    `/v1/goals/${encodeURIComponent(goalId)}/funnels`,
  );
  return data.items;
}

export function createGoalFunnel(
  goalId: string,
  input: FunnelCreateInput,
): Promise<Funnel> {
  return apiFetch<Funnel>(`/v1/goals/${encodeURIComponent(goalId)}/funnels`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateGoalFunnel(
  goalId: string,
  funnelId: string,
  input: FunnelUpdateInput,
): Promise<Funnel> {
  return apiFetch<Funnel>(
    `/v1/goals/${encodeURIComponent(goalId)}/funnels/${encodeURIComponent(
      funnelId,
    )}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
  );
}
