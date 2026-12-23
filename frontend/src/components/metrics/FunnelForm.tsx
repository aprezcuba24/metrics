import { type FormEvent, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/FormError";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import {
  FUNNEL_WINDOW_DAYS,
  RECOMMENDED_EVENT_NAMES,
  type Funnel,
  type FunnelCreateInput,
  type FunnelUpdateInput,
  type FunnelWindowDays,
} from "@/types/funnel";

interface FunnelFormProps {
  initial?: Funnel | null;
  suggestedNames?: string[];
  loading?: boolean;
  error?: string | null;
  onSubmit: (input: FunnelCreateInput | FunnelUpdateInput) => void;
  onCancel: () => void;
}

function uniqueNames(names: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const name of names) {
    const trimmed = name.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

function sameSteps(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((step, index) => step === b[index]);
}

export function FunnelForm({
  initial,
  suggestedNames = [],
  loading = false,
  error = null,
  onSubmit,
  onCancel,
}: FunnelFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [windowDays, setWindowDays] = useState<FunnelWindowDays>(
    initial?.windowDays ?? 7,
  );
  const [steps, setSteps] = useState<string[]>(initial?.steps ?? []);
  const [draft, setDraft] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const suggestions = useMemo(
    () => uniqueNames([...RECOMMENDED_EVENT_NAMES, ...suggestedNames]),
    [suggestedNames],
  );

  const versionWillChange = Boolean(
    initial &&
      (!sameSteps(initial.steps, steps) || initial.windowDays !== windowDays),
  );

  const addStep = (raw: string) => {
    const step = raw.trim();
    if (!step) return;
    if (step.length > 100) {
      setLocalError("El paso no puede superar 100 caracteres");
      return;
    }
    if (steps.includes(step)) {
      setLocalError("Los pasos no se pueden repetir");
      return;
    }
    if (steps.length >= 8) {
      setLocalError("El embudo admite como máximo 8 pasos");
      return;
    }
    setSteps((current) => [...current, step]);
    setDraft("");
    setLocalError(null);
  };

  const moveStep = (index: number, offset: number) => {
    const next = index + offset;
    if (next < 0 || next >= steps.length) return;
    setSteps((current) => {
      const copy = [...current];
      const [item] = copy.splice(index, 1);
      if (!item) return current;
      copy.splice(next, 0, item);
      return copy;
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (steps.length < 2 || steps.length > 8) {
      setLocalError("El embudo necesita entre 2 y 8 pasos");
      return;
    }
    const payload = {
      name: name.trim(),
      steps,
      windowDays,
    };
    if (initial) {
      onSubmit({ ...payload, active: initial.active });
      return;
    }
    onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <FormField id="funnel-name" label="Nombre">
        <Input
          id="funnel-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ej. Venta"
          required
          maxLength={120}
        />
      </FormField>

      <FormField id="funnel-window" label="Plazo">
        <select
          id="funnel-window"
          aria-label="Plazo"
          value={windowDays}
          onChange={(e) =>
            setWindowDays(Number(e.target.value) as FunnelWindowDays)
          }
          className="h-8 w-full rounded-md border bg-background px-2 text-sm"
        >
          {FUNNEL_WINDOW_DAYS.map((days) => (
            <option key={days} value={days}>
              {days} {days === 1 ? "día" : "días"}
            </option>
          ))}
        </select>
      </FormField>

      <div className="space-y-2">
        <p className="text-sm font-medium">Pasos</p>
        <ol className="space-y-2">
          {steps.map((step, index) => (
            <li
              key={`${step}-${index}`}
              className="flex items-center gap-2"
            >
              <span className="w-5 shrink-0 text-xs text-muted-foreground">
                {index + 1}.
              </span>
              <span className="min-w-0 flex-1 truncate font-medium">{step}</span>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label={`Subir ${step}`}
                disabled={index === 0}
                onClick={() => moveStep(index, -1)}
              >
                ↑
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label={`Bajar ${step}`}
                disabled={index === steps.length - 1}
                onClick={() => moveStep(index, 1)}
              >
                ↓
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={`Quitar ${step}`}
                onClick={() =>
                  setSteps((current) => current.filter((_, i) => i !== index))
                }
              >
                Quitar
              </Button>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2">
          {suggestions
            .filter((suggestion) => !steps.includes(suggestion))
            .map((suggestion) => (
              <Button
                key={suggestion}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => addStep(suggestion)}
              >
                {suggestion}
              </Button>
            ))}
        </div>
        <div className="flex gap-2">
          <Input
            id="funnel-step"
            aria-label="Nombre del paso"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Nombre propio"
            maxLength={100}
          />
          <Button type="button" variant="outline" onClick={() => addStep(draft)}>
            Añadir
          </Button>
        </div>
      </div>

      {versionWillChange && (
        <p className="text-sm text-muted-foreground">
          Al cambiar los pasos o el plazo empieza una versión nueva. Los
          resultados anteriores no se recalculan.
        </p>
      )}

      <FormError message={localError ?? error} />

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={loading}>
          {loading
            ? "Guardando..."
            : initial
              ? "Guardar cambios"
              : "Crear embudo"}
        </Button>
      </div>
    </form>
  );
}
