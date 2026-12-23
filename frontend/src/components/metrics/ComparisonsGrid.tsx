import { Link } from "react-router-dom";
import { BarComparisonChart } from "@/components/ui/BarComparisonChart";
import type {
  ChannelComparisonRow,
  GoalComparisonRow,
  TimeComparisonRow,
} from "@/types/stats";

export interface ComparisonsGridProps {
  byChannel: ChannelComparisonRow[];
  byGoal: GoalComparisonRow[];
  byWeekday: TimeComparisonRow[];
  byPublishHour: TimeComparisonRow[];
}

export function ComparisonsGrid({
  byChannel,
  byGoal,
  byWeekday,
  byPublishHour,
}: ComparisonsGridProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <BarComparisonChart
        title="Por canal"
        description="Visitantes únicos acumulados por canal de publicación"
        data={byChannel.map((c) => ({ label: c.name, value: c.uniqueVisitors }))}
        valueLabel="Visitantes únicos"
        color="var(--chart-1)"
      />
      <BarComparisonChart
        title="Por objetivo"
        description="Visitantes únicos acumulados por objetivo"
        data={byGoal.map((g) => ({ label: g.name, value: g.uniqueVisitors }))}
        valueLabel="Visitantes únicos"
        color="var(--chart-2)"
        footer={
          byGoal.length > 0 ? (
            <ul className="mt-3 space-y-1">
              {byGoal.map((goal) => (
                <li key={goal.goalId}>
                  <Link
                    to={`/metrics/goals/${goal.goalId}`}
                    className="text-sm font-medium hover:underline"
                  >
                    {goal.name}
                  </Link>
                </li>
              ))}
            </ul>
          ) : undefined
        }
      />
      <BarComparisonChart
        title="Por día de publicación"
        description="Visitantes únicos según el día de la semana de publicación"
        data={byWeekday.map((d) => ({ label: d.label, value: d.uniqueVisitors }))}
        valueLabel="Visitantes únicos"
        color="var(--chart-3)"
      />
      <BarComparisonChart
        title="Por hora de publicación"
        description="Visitantes únicos según la hora de publicación"
        data={byPublishHour.map((h) => ({
          label: h.label,
          value: h.uniqueVisitors,
        }))}
        valueLabel="Visitantes únicos"
        color="var(--chart-4)"
      />
    </div>
  );
}
