import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatNumber, formatPercent } from "@/lib/format";

export interface BreakdownListItem {
  label: string;
  count: number;
}

export interface BreakdownListProps {
  title: string;
  description?: string;
  items: BreakdownListItem[];
  emptyMessage?: string;
}

export function BreakdownList({
  title,
  description,
  items,
  emptyMessage = "Sin datos todavía",
}: BreakdownListProps) {
  const total = items.reduce((sum, item) => sum + item.count, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{emptyMessage}</p>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => {
              const ratio = total > 0 ? item.count / total : 0;
              return (
                <li key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="truncate font-medium">{item.label}</span>
                    <span className="text-muted-foreground">
                      {formatNumber(item.count)} ({formatPercent(ratio)})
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
        )}
      </CardContent>
    </Card>
  );
}
