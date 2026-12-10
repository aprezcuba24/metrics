import {
  Clock,
  Eye,
  MousePointerClick,
  Percent,
  Target,
  Users,
} from "lucide-react";
import { KpiCard } from "@/components/ui/KpiCard";
import { formatDuration, formatNumber, formatPercent } from "@/lib/format";
import type { KpiSummary } from "@/types/stats";

export interface MessageKpisProps {
  kpis: KpiSummary;
  timeToFirstEventSeconds?: number | null;
}

export function MessageKpis({
  kpis,
  timeToFirstEventSeconds,
}: MessageKpisProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <KpiCard
        label="Visitantes únicos"
        value={formatNumber(kpis.uniqueVisitors)}
        hint={`Intención de unirse: ${formatNumber(kpis.joinIntent)}`}
        icon={Users}
      />
      <KpiCard
        label="Clics / Visitas"
        value={`${formatNumber(kpis.clicks)} / ${formatNumber(kpis.visits)}`}
        hint={`Vistas previas (bots): ${formatNumber(kpis.previews)}`}
        icon={MousePointerClick}
      />
      <KpiCard
        label="CTR"
        value={formatPercent(kpis.ctr)}
        hint={`Audiencia expuesta: ${formatNumber(kpis.exposedAudience)}`}
        icon={Percent}
      />
      <KpiCard
        label="Conversiones"
        value={formatNumber(kpis.conversions)}
        hint={`Tasa de conversión: ${formatPercent(kpis.conversionRate)}`}
        icon={Target}
      />
      {timeToFirstEventSeconds !== undefined && (
        <KpiCard
          label="Tiempo al primer clic/visita"
          value={formatDuration(timeToFirstEventSeconds)}
          hint="Desde la fecha de publicación"
          icon={Clock}
        />
      )}
      <KpiCard
        label="Vistas previas"
        value={formatNumber(kpis.previews)}
        hint="Peticiones de bots separadas de los clics"
        icon={Eye}
      />
    </div>
  );
}
