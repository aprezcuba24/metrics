import { TimeSeriesChart } from "@/components/ui/TimeSeriesChart";
import { formatHourLabel } from "@/lib/format";
import type { HourlyBucket } from "@/types/stats";

export interface MessageHourlyChartProps {
  hourly: HourlyBucket[];
  tz: string;
}

const SERIES = [
  { key: "uniqueVisitors", label: "Visitantes únicos", color: "var(--chart-1)" },
  { key: "clicks", label: "Clics (grupos)", color: "var(--chart-2)" },
  { key: "visits", label: "Visitas (app)", color: "var(--chart-3)" },
  { key: "conversions", label: "Conversiones", color: "var(--chart-4)" },
];

export function MessageHourlyChart({ hourly, tz }: MessageHourlyChartProps) {
  const data = hourly.map((b) => ({
    label: formatHourLabel(b.hour, tz),
    uniqueVisitors: b.uniqueVisitors,
    clicks: b.clicks,
    visits: b.visits,
    conversions: b.conversions,
  }));

  return (
    <TimeSeriesChart
      title="Curva temporal (primeras 48 h)"
      description={`Evolución por hora en zona ${tz}`}
      data={data}
      xKey="label"
      series={SERIES}
      emptyMessage="Aún no hay actividad registrada para este mensaje."
    />
  );
}
