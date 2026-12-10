import { BreakdownList } from "@/components/ui/BreakdownList";
import type { StatsBreakdown } from "@/types/stats";

const DEVICE_LABELS: Record<string, string> = {
  mobile: "Móvil",
  tablet: "Tablet",
  desktop: "Escritorio",
  unknown: "Desconocido",
};

const OS_LABELS: Record<string, string> = {
  android: "Android",
  ios: "iOS",
  windows: "Windows",
  macos: "macOS",
  linux: "Linux",
  other: "Otro",
};

function mapLabels(
  items: Array<{ value: string; count: number }>,
  dict?: Record<string, string>,
) {
  return items.map((item) => ({
    label:
      item.value === "unknown"
        ? "Desconocido"
        : (dict?.[item.value] ?? item.value),
    count: item.count,
  }));
}

export interface MessageBreakdownProps {
  breakdown: StatsBreakdown;
}

export function MessageBreakdown({ breakdown }: MessageBreakdownProps) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <BreakdownList
        title="Dispositivo"
        items={mapLabels(breakdown.device, DEVICE_LABELS)}
      />
      <BreakdownList
        title="Sistema operativo"
        items={mapLabels(breakdown.os, OS_LABELS)}
      />
      <BreakdownList title="País" items={mapLabels(breakdown.country)} />
    </div>
  );
}
