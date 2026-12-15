import { useState } from "react";
import { BreakdownList } from "@/components/ui/BreakdownList";
import { Skeleton } from "@/components/ui/skeleton";
import { usePagesStats } from "@/hooks/usePagesStats";
import { formatNumber } from "@/lib/format";

const PERIODS = [7, 30, 90] as const;

export function TopPagesCard() {
  const [days, setDays] = useState<number>(30);
  const { data, loading, error } = usePagesStats(days);

  const picker = (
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
  );

  if (loading && !data) {
    return <Skeleton className="h-64" />;
  }

  const items = (data?.pages ?? []).map((row) => ({
    label: row.path,
    count: row.entries,
    ...(row.viaMessage > 0
      ? { secondary: `${formatNumber(row.viaMessage)} desde mensajes` }
      : {}),
  }));

  return (
    <BreakdownList
      title="Páginas más visitadas"
      description="Primera página que abrieron los visitantes en cada sesión"
      items={items}
      monospaceLabels
      action={picker}
      emptyMessage={
        error ??
        "Aún no hay datos. Instala mt.js en tu sitio para registrar las páginas de entrada."
      }
    />
  );
}
