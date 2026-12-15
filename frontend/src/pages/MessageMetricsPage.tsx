import { ArrowLeft, RefreshCw } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { LandingPagesCard } from "@/components/metrics/LandingPagesCard";
import { LinkStatsTable } from "@/components/metrics/LinkStatsTable";
import { MessageBreakdown } from "@/components/metrics/MessageBreakdown";
import { MessageHourlyChart } from "@/components/metrics/MessageHourlyChart";
import { MessageKpis } from "@/components/metrics/MessageKpis";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/FormError";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { useMessageStats } from "@/hooks/useMessageStats";

export function MessageMetricsPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error, reload } = useMessageStats(id);

  return (
    <div className="space-y-6">
      <PageHeader
        title={data?.message.title ?? "Métricas del mensaje"}
        description="KPIs, curva temporal de las primeras 48 horas, enlaces y desglose."
        actions={
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-accent"
            >
              <ArrowLeft className="size-4" />
              Volver
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void reload()}
              disabled={loading}
            >
              <RefreshCw className="mr-1.5 size-4" />
              Actualizar
            </Button>
          </div>
        }
      />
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
            <MessageKpis
              kpis={data.kpis}
              timeToFirstEventSeconds={data.timeToFirstEventSeconds}
            />
            <MessageHourlyChart hourly={data.hourly} tz={data.tz} />
            <LinkStatsTable links={data.links} />
            <MessageBreakdown breakdown={data.breakdown} />
            <LandingPagesCard
              pages={data.breakdown.page ?? []}
              pagesByChannel={data.pagesByChannel ?? []}
            />
          </>
        )
      )}
    </div>
  );
}
