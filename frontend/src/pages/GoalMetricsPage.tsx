import { ArrowLeft, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { GoalEventsCard } from "@/components/metrics/GoalEventsCard";
import { GoalFunnelsCard } from "@/components/metrics/GoalFunnelsCard";
import { GoalKpis } from "@/components/metrics/GoalKpis";
import { GoalTrafficTables } from "@/components/metrics/GoalTrafficTables";
import { Badge } from "@/components/ui/badge";
import { BreakdownList } from "@/components/ui/BreakdownList";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/FormError";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { useGoalFunnels } from "@/hooks/useGoalFunnels";
import { useGoalStats } from "@/hooks/useGoalStats";
import { GOAL_TYPE_LABELS } from "@/types/goal";
import type { GoalSessions } from "@/types/stats";

const PERIODS = [7, 30, 90] as const;

function formatUtcDay(day: string): string {
  const [year, month, date] = day.split("-");
  if (!year || !month || !date) return day;
  return `${date}/${month}/${year}`;
}

function sessionItems(sessions: GoalSessions) {
  const items = [
    { label: "Mensaje", count: sessions.viaMessage },
    { label: "Directo", count: sessions.direct },
  ];
  if (sessions.google > 0) {
    items.push({ label: "Google orgánico", count: sessions.google });
  }
  if (sessions.ai > 0) {
    items.push({ label: "IA", count: sessions.ai });
  }
  if (sessions.referral > 0) {
    items.push({ label: "Otro sitio", count: sessions.referral });
  }
  return items;
}

export function GoalMetricsPage() {
  const { id } = useParams<{ id: string }>();
  const [days, setDays] = useState<number>(30);
  const { data, loading, error, reload } = useGoalStats(id, days);
  const isApp = data?.goal.type === "app";
  const funnels = useGoalFunnels(isApp ? id : undefined);

  return (
    <div className="space-y-6">
      <PageHeader
        title={data?.goal.name ?? "Reporte del objetivo"}
        description={
          data
            ? `Del ${formatUtcDay(data.from)} al ${formatUtcDay(data.to)} (UTC)`
            : "Sesiones, eventos y tráfico del objetivo."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Periodo"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="h-8 rounded-md border bg-background px-2 text-sm"
            >
              {PERIODS.map((period) => (
                <option key={period} value={period}>
                  Últimos {period} días
                </option>
              ))}
            </select>
            <Link
              to="/goals"
              className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-accent"
            >
              <ArrowLeft className="size-4" />
              Volver
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void reload();
                if (isApp) void funnels.reload();
              }}
              disabled={loading}
            >
              <RefreshCw className="mr-1.5 size-4" />
              Actualizar
            </Button>
          </div>
        }
      />
      {data && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Badge variant="secondary">{GOAL_TYPE_LABELS[data.goal.type]}</Badge>
          <span className="truncate">{data.goal.url}</span>
        </div>
      )}
      <FormError message={error} />
      {loading && !data ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
          <Skeleton className="h-72" />
        </div>
      ) : (
        data && (
          <>
            <GoalKpis stats={data} />
            {isApp && data.sessions && (
              <BreakdownList
                title="Sesiones por fuente"
                description="Primera página de cada sesión, igual que en Páginas más visitadas"
                items={
                  data.sessions.total === 0
                    ? []
                    : sessionItems(data.sessions)
                }
                emptyMessage="Aún no hay sesiones en este periodo."
              />
            )}
            {isApp && <GoalEventsCard events={data.events} />}
            {isApp && (
              <GoalFunnelsCard
                funnels={funnels.items}
                events={data.events}
                results={data.funnels}
                loading={funnels.loading}
                error={funnels.error}
                onCreate={async (input) => {
                  const created = await funnels.create(input);
                  void reload();
                  return created;
                }}
                onUpdate={async (funnelId, input) => {
                  const updated = await funnels.update(funnelId, input);
                  void reload();
                  return updated;
                }}
              />
            )}
            <GoalTrafficTables
              messages={data.messages}
              channels={data.channels}
              showConversions={Boolean(isApp)}
            />
          </>
        )
      )}
    </div>
  );
}
