import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import type { GoalEventItemRow, GoalEventRow } from "@/types/stats";

export interface GoalEventsCardProps {
  events: GoalEventRow[];
}

function eventKey(event: GoalEventRow): string {
  return `${event.type}:${event.name}`;
}

function itemLabel(item: GoalEventItemRow): string {
  return item.name ?? item.id ?? "Sin nombre";
}

function itemKey(item: GoalEventItemRow, index: number): string {
  return `${item.type ?? ""}:${item.id ?? ""}:${item.name ?? ""}:${index}`;
}

export function GoalEventsCard({ events }: GoalEventsCardProps) {
  const [openKey, setOpenKey] = useState<string | null>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Eventos</CardTitle>
        <CardDescription>
          Acciones del sitio o de la apk, por nombre. Un evento y una
          conversión con el mismo nombre son filas distintas. Incluye
          conversiones con y sin mensaje.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {events.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Aún no hay eventos. Instrumenta el sitio con mt.event o mt.track
            para ver acciones, productos y compras.
          </p>
        ) : (
          <ul className="space-y-3">
            {events.map((event) => {
              const key = eventKey(event);
              const expanded = openKey === key;
              const hasItems = event.items.length > 0;
              return (
                <li key={key} className="space-y-2">
                  <button
                    type="button"
                    className="flex w-full items-start justify-between gap-3 text-left"
                    disabled={!hasItems}
                    aria-expanded={hasItems ? expanded : undefined}
                    aria-label={
                      hasItems
                        ? `Ver elementos de ${event.name} (${event.type === "conversion" ? "conversión" : "evento"})`
                        : undefined
                    }
                    onClick={() =>
                      setOpenKey((current) => (current === key ? null : key))
                    }
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {hasItems ? (
                        expanded ? (
                          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                        )
                      ) : (
                        <span className="inline-block size-4 shrink-0" />
                      )}
                      <span className="truncate font-medium">{event.name}</span>
                      <Badge variant="secondary">
                        {event.type === "conversion"
                          ? "Conversión"
                          : "Evento"}
                      </Badge>
                    </span>
                    <span className="shrink-0 text-sm text-muted-foreground">
                      {formatNumber(event.count)}
                      {event.value > 0
                        ? ` · valor ${formatNumber(event.value)}`
                        : ""}
                    </span>
                  </button>
                  {expanded && hasItems && (
                    <ul className="space-y-1 pl-6">
                      {event.items.map((item, index) => (
                        <li
                          key={itemKey(item, index)}
                          className="flex items-center justify-between gap-3 text-sm"
                        >
                          <span className="truncate" title={itemLabel(item)}>
                            {itemLabel(item)}
                            {item.type ? (
                              <span className="text-muted-foreground">
                                {" "}
                                · {item.type}
                              </span>
                            ) : null}
                            {item.id && item.name ? (
                              <span className="font-mono text-xs text-muted-foreground">
                                {" "}
                                {item.id}
                              </span>
                            ) : null}
                          </span>
                          <span className="shrink-0 text-muted-foreground">
                            {formatNumber(item.count)}
                            {item.value > 0
                              ? ` · ${formatNumber(item.value)}`
                              : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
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
