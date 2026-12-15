import type { ReactNode } from "react";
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
  secondary?: string;
}

export interface BreakdownListProps {
  title: string;
  description?: string;
  items: BreakdownListItem[];
  emptyMessage?: string;
  action?: ReactNode;
  monospaceLabels?: boolean;
}

export function BreakdownList({
  title,
  description,
  items,
  emptyMessage = "Sin datos todavía",
  action,
  monospaceLabels = false,
}: BreakdownListProps) {
  const total = items.reduce((sum, item) => sum + item.count, 0);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-base">{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
          {action}
        </div>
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
                    <span
                      className={`truncate font-medium ${monospaceLabels ? "font-mono text-xs" : ""}`}
                      title={item.label}
                    >
                      {item.label}
                    </span>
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
                  {item.secondary && (
                    <p className="text-xs text-muted-foreground">
                      {item.secondary}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
