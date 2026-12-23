import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormError } from "@/components/ui/FormError";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  Funnel,
  FunnelCreateInput,
  FunnelUpdateInput,
} from "@/types/funnel";
import { MAX_FUNNELS_PER_GOAL } from "@/types/funnel";
import type { GoalEventRow, GoalFunnelStats } from "@/types/stats";
import { FunnelForm } from "./FunnelForm";
import { FunnelResults } from "./FunnelResults";

interface GoalFunnelsCardProps {
  funnels: Funnel[];
  events: GoalEventRow[];
  results: GoalFunnelStats[] | null;
  loading: boolean;
  error: string | null;
  onCreate: (input: FunnelCreateInput) => Promise<unknown>;
  onUpdate: (funnelId: string, input: FunnelUpdateInput) => Promise<unknown>;
}

function resultFor(
  results: GoalFunnelStats[] | null,
  funnel: Funnel,
): GoalFunnelStats | null | undefined {
  if (results === null) return undefined;
  return (
    results.find(
      (item) => item.id === funnel.id && item.version === funnel.version,
    ) ?? null
  );
}

function eventNames(events: GoalEventRow[]): string[] {
  return events.map((event) => event.name).filter((name) => name.length > 0);
}

export function GoalFunnelsCard({
  funnels,
  events,
  results,
  loading,
  error,
  onCreate,
  onUpdate,
}: GoalFunnelsCardProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Funnel | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (funnel: Funnel) => {
    setEditing(funnel);
    setFormError(null);
    setFormOpen(true);
  };

  const submit = async (input: FunnelCreateInput | FunnelUpdateInput) => {
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await onUpdate(editing.id, input as FunnelUpdateInput);
      } else {
        await onCreate(input);
      }
      setFormOpen(false);
      setEditing(null);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Error guardando");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (funnel: Funnel) => {
    setActionError(null);
    try {
      await onUpdate(funnel.id, {
        name: funnel.name,
        steps: funnel.steps,
        windowDays: funnel.windowDays,
        active: !funnel.active,
      });
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Error guardando");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Embudos</CardTitle>
        <CardDescription>
          Secuencias de eventos de este objetivo. Cada paso cuenta recorridos
          que empezaron en el periodo, no personas: al vencer el plazo, alguien
          puede empezar otro. Un recorrido entra en el día en que empezó, y los
          recientes aún pueden avanzar mientras no venza su plazo. Las cifras
          son de la versión actual; al cambiar pasos o plazo empiezan en cero.
          Un evento cuenta aunque no forme parte de ningún embudo.
        </CardDescription>
        <CardAction>
          <Button
            size="sm"
            onClick={openCreate}
            disabled={funnels.length >= MAX_FUNNELS_PER_GOAL || loading}
          >
            Nuevo embudo
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3">
        <FormError message={error ?? actionError} />
        {results === null && (
          <p className="text-sm text-muted-foreground">
            No se pudieron cargar los resultados de los embudos. El resto del
            reporte sigue visible.
          </p>
        )}
        {loading && funnels.length === 0 ? (
          <Skeleton className="h-24" />
        ) : (
          <ul className="space-y-3">
            {funnels.map((funnel) => (
              <li
                key={funnel.id}
                className="space-y-2 rounded-lg border p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{funnel.name}</span>
                      <Badge variant={funnel.active ? "secondary" : "outline"}>
                        {funnel.active ? "Activo" : "Inactivo"}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {funnel.steps.join(" → ")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Plazo de {funnel.windowDays}{" "}
                      {funnel.windowDays === 1 ? "día" : "días"} · versión{" "}
                      {funnel.version}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEdit(funnel)}
                    >
                      Editar
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void toggleActive(funnel)}
                    >
                      {funnel.active ? "Desactivar" : "Activar"}
                    </Button>
                  </div>
                </div>
                {results !== null && (
                  <FunnelResults
                    stats={resultFor(results, funnel) ?? null}
                    firstStep={funnel.steps[0] ?? ""}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Editar embudo" : "Nuevo embudo"}
            </DialogTitle>
          </DialogHeader>
          <FunnelForm
            key={editing?.id ?? "new"}
            initial={editing}
            suggestedNames={eventNames(events)}
            loading={saving}
            error={formError}
            onSubmit={submit}
            onCancel={() => setFormOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </Card>
  );
}
