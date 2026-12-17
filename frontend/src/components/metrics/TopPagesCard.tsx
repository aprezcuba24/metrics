import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { usePagesStats } from "@/hooks/usePagesStats";
import { formatNumber, formatPercent } from "@/lib/format";
import type { PageEntryRow } from "@/types/stats";

const PERIODS = [7, 30, 90] as const;

function sourceRatio(count: number, entries: number): number {
  return entries > 0 ? count / entries : 0;
}

function formatSourceLine(
  label: string,
  count: number,
  entries: number,
): string {
  return `${label} ${formatPercent(sourceRatio(count, entries))}`;
}

function pageSources(row: PageEntryRow): string[] {
  const lines = [
    formatSourceLine("Mensaje", row.viaMessage, row.entries),
    formatSourceLine("Directo", row.direct, row.entries),
  ];
  if (row.google > 0) {
    lines.push(formatSourceLine("Google orgánico", row.google, row.entries));
  }
  if (row.ai > 0) {
    lines.push(formatSourceLine("IA", row.ai, row.entries));
  }
  if (row.referral > 0) {
    lines.push(formatSourceLine("Otro sitio", row.referral, row.entries));
  }
  return lines;
}

export function TopPagesCard() {
  const [days, setDays] = useState<number>(30);
  const [siteKey, setSiteKey] = useState<string | null>(null);
  const { data, loading, error } = usePagesStats(days);

  const sites = data?.sites ?? [];

  useEffect(() => {
    if (!data || data.sites.length === 0) {
      setSiteKey(null);
      return;
    }
    setSiteKey((current) =>
      current && data.sites.some((site) => site.siteKey === current)
        ? current
        : data.sites[0].siteKey,
    );
  }, [data]);

  const selected =
    siteKey === null
      ? undefined
      : sites.find((site) => site.siteKey === siteKey);
  const siteEntries = selected?.entries ?? 0;
  const pages = selected?.pages ?? [];

  const pickers = (
    <div className="flex flex-wrap items-center gap-2">
      {sites.length > 0 && (
        <select
          aria-label="Sitio"
          value={selected?.siteKey ?? sites[0].siteKey}
          onChange={(e) => setSiteKey(e.target.value)}
          className="h-8 rounded-md border bg-background px-2 text-sm"
        >
          {sites.map((site) => (
            <option key={site.siteKey} value={site.siteKey}>
              {site.name}
            </option>
          ))}
        </select>
      )}
      <select
        aria-label="Periodo"
        value={days}
        onChange={(e) => setDays(Number(e.target.value))}
        className="h-8 rounded-md border bg-background px-2 text-sm"
      >
        {PERIODS.map((p) => (
          <option key={p} value={p}>
            Últimos {p} días
          </option>
        ))}
      </select>
    </div>
  );

  if (loading && !data) {
    return <Skeleton className="h-64" />;
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-base">Páginas más visitadas</CardTitle>
            <CardDescription>
              Primera página que abrieron los visitantes en cada sesión
            </CardDescription>
          </div>
          {pickers}
        </div>
      </CardHeader>
      <CardContent>
        {pages.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {error ??
              "Aún no hay datos. Instala mt.js en tu sitio para registrar las páginas de entrada."}
          </p>
        ) : (
          <ul className="space-y-3">
            {pages.map((row) => {
              const ratio = siteEntries > 0 ? row.entries / siteEntries : 0;
              return (
                <li key={row.path} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span
                      className="truncate font-mono text-xs font-medium"
                      title={row.path}
                    >
                      {row.pathname}
                    </span>
                    <span className="text-muted-foreground">
                      {formatNumber(row.entries)} ({formatPercent(ratio)})
                    </span>
                  </div>
                  {row.params.length > 0 && (
                    <ul className="space-y-0.5">
                      {row.params.map((param) => (
                        <li
                          key={`${row.path}:${param.key}=${param.value}`}
                          className="truncate font-mono text-xs text-muted-foreground"
                          title={`${param.key}=${param.value}`}
                        >
                          {param.key}={param.value}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${Math.round(ratio * 100)}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {pageSources(row).join(" · ")}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
