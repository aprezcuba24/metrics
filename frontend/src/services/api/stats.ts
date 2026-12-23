import { apiFetch } from "./client";
import type {
  GoalStatsResponse,
  MessageStatsResponse,
  OverviewStatsResponse,
  PagesStatsResponse,
} from "@/types/stats";

export function getPagesStats(days: number): Promise<PagesStatsResponse> {
  return apiFetch<PagesStatsResponse>(`/v1/stats/pages?days=${days}`);
}

function withTz(path: string, tz: string): string {
  const params = new URLSearchParams({ tz });
  return `${path}?${params.toString()}`;
}

export function getOverviewStats(tz: string): Promise<OverviewStatsResponse> {
  return apiFetch<OverviewStatsResponse>(withTz("/v1/stats/overview", tz));
}

export function getMessageStats(
  messageId: string,
  tz: string,
): Promise<MessageStatsResponse> {
  return apiFetch<MessageStatsResponse>(
    withTz(`/v1/stats/messages/${encodeURIComponent(messageId)}`, tz),
  );
}

export function getGoalStats(
  goalId: string,
  days: number,
): Promise<GoalStatsResponse> {
  const params = new URLSearchParams({ days: String(days) });
  return apiFetch<GoalStatsResponse>(
    `/v1/stats/goals/${encodeURIComponent(goalId)}?${params.toString()}`,
  );
}
