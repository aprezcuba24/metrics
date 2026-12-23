import { formatNumber, formatPercent } from "@/lib/format";
import type { GoalFunnelItemStats, GoalFunnelStats } from "@/types/stats";

interface FunnelResultsProps {
  stats: GoalFunnelStats | null;
  firstStep: string;
}

function itemLabel(item: GoalFunnelItemStats): string {
  return item.name ?? item.id ?? "Sin nombre";
}

function itemKey(item: GoalFunnelItemStats, index: number): string {
  return `${item.type ?? ""}:${item.id ?? ""}:${item.name ?? ""}:${index}`;
}

export function FunnelResults({ stats, firstStep }: FunnelResultsProps) {
  if (!stats) {
    return (
      <p className="text-sm text-muted-foreground">
        Los resultados de esta versión aparecerán al recargar el reporte.
      </p>
    );
  }

  const started = stats.steps[0]?.count ?? 0;
  if (started === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Aún no hay recorridos que empiecen por {firstStep} en este periodo.
      </p>
    );
  }

  const showOrigins = stats.items.length > 0;

  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {stats.steps.map((step, index) => {
          const previous = index === 0 ? null : (stats.steps[index - 1]?.count ?? 0);
          const lost = previous === null ? 0 : Math.max(0, previous - step.count);
          const ratio = started > 0 ? step.count / started : 0;
          return (
            <li key={`${step.name}:${index}`} className="space-y-1">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate font-medium" title={step.name}>
                  {step.name}
                </span>
                <span className="shrink-0 text-muted-foreground">
                  {formatNumber(step.count)} ({formatPercent(ratio)})
                  {lost > 0 ? ` · se perdieron ${formatNumber(lost)}` : ""}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${Math.round(ratio * 100)}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      {showOrigins && (
        <div className="space-y-1">
          <p className="text-sm font-medium">
            Elemento que inició los recorridos completados
          </p>
          <ul className="space-y-1">
            {stats.items.map((item, index) => (
              <li
                key={itemKey(item, index)}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="truncate" title={itemLabel(item)}>
                  {itemLabel(item)}
                  {item.type ? (
                    <span className="text-muted-foreground"> · {item.type}</span>
                  ) : null}
                  {item.id && item.name ? (
                    <span className="font-mono text-xs text-muted-foreground">
                      {" "}
                      {item.id}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 text-muted-foreground">
                  {formatNumber(item.count)}
                </span>
              </li>
            ))}
            {stats.completedWithoutItem > 0 && (
              <li className="flex items-center justify-between gap-3 text-sm">
                <span className="text-muted-foreground">Sin elemento</span>
                <span className="shrink-0 text-muted-foreground">
                  {formatNumber(stats.completedWithoutItem)}
                </span>
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
