import { RefreshCw } from "lucide-react";
import { ComparisonsGrid } from "@/components/metrics/ComparisonsGrid";
import { MessageKpis } from "@/components/metrics/MessageKpis";
import { MessagesStatsTable } from "@/components/metrics/MessagesStatsTable";
import { TopPagesCard } from "@/components/metrics/TopPagesCard";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/FormError";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { useMetricsOverview } from "@/hooks/useMetricsOverview";

export function DashboardPage() {
  const { data, loading, error, reload } = useMetricsOverview();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Resumen global de rendimiento y comparativas por canal, objetivo, día y hora."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void reload()}
            disabled={loading}
          >
            <RefreshCw className="mr-1.5 size-4" />
            Actualizar
          </Button>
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
          <Skeleton className="h-64" />
        </div>
      ) : (
        data && (
          <>
            <MessageKpis kpis={data.totals} />
            <MessagesStatsTable messages={data.messages} />
            <TopPagesCard />
            <ComparisonsGrid
              byChannel={data.byChannel}
              byGoal={data.byGoal}
              byWeekday={data.byWeekday}
              byPublishHour={data.byPublishHour}
            />
          </>
        )
      )}
    </div>
  );
}
