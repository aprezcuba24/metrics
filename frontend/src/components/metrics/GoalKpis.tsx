import {
  Eye,
  MousePointerClick,
  Target,
  UserPlus,
  Users,
} from "lucide-react";
import { KpiCard } from "@/components/ui/KpiCard";
import { formatNumber } from "@/lib/format";
import type { GoalStatsResponse } from "@/types/stats";

export interface GoalKpisProps {
  stats: GoalStatsResponse;
}

export function GoalKpis({ stats }: GoalKpisProps) {
  const isApp = stats.goal.type === "app";

  if (!isApp) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard
          label="Clics"
          value={formatNumber(stats.totals.clicks)}
          icon={MousePointerClick}
        />
        <KpiCard
          label="Intención de unirse"
          value={formatNumber(stats.totals.joinIntent)}
          hint="Visitantes únicos de los enlaces de este grupo"
          icon={UserPlus}
        />
        <KpiCard
          label="Vistas previas"
          value={formatNumber(stats.totals.previews)}
          hint="Peticiones de bots separadas de los clics"
          icon={Eye}
        />
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard
        label="Sesiones"
        value={formatNumber(stats.sessions?.total ?? 0)}
        hint="Entradas al sitio o a la apk en el periodo"
        icon={Users}
      />
      <KpiCard
        label="Visitantes únicos"
        value={formatNumber(stats.totals.uniqueVisitors)}
        hint="Suma por enlace: quien usa dos enlaces cuenta en ambos"
        icon={Users}
      />
      <KpiCard
        label="Clics / Visitas"
        value={`${formatNumber(stats.totals.clicks)} / ${formatNumber(stats.totals.visits)}`}
        hint={`Vistas previas (bots): ${formatNumber(stats.totals.previews)}`}
        icon={MousePointerClick}
      />
      <KpiCard
        label="Conversiones"
        value={formatNumber(stats.totals.conversions)}
        hint={`Solo las que vienen de un mensaje. Valor: ${formatNumber(stats.totals.conversionValue)}`}
        icon={Target}
      />
    </div>
  );
}
