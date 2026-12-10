import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/FormError";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  GOAL_TYPE_LABELS,
  GOAL_TYPES,
  type Goal,
  type GoalInput,
  type GoalType,
} from "@/types/goal";

interface GoalFormProps {
  initial?: Goal | null;
  loading?: boolean;
  error?: string | null;
  onSubmit: (input: GoalInput) => void;
  onCancel: () => void;
}

export function GoalForm({
  initial,
  loading = false,
  error = null,
  onSubmit,
  onCancel,
}: GoalFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [type, setType] = useState<GoalType>(initial?.type ?? "whatsapp_group");
  const [url, setUrl] = useState(initial?.url ?? "");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({ name: name.trim(), type, url: url.trim() });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <FormField id="goal-name" label="Nombre">
        <Input
          id="goal-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ej. Comunidad de WhatsApp"
          required
        />
      </FormField>

      <FormField id="goal-type" label="Tipo">
        <Select
          value={type}
          onValueChange={(value) => {
            if (value) setType(value as GoalType);
          }}
        >
          <SelectTrigger id="goal-type" className="w-full">
            <SelectValue>{GOAL_TYPE_LABELS[type]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {GOAL_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {GOAL_TYPE_LABELS[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>

      <FormField id="goal-url" label="URL de destino">
        <Input
          id="goal-url"
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://chat.whatsapp.com/..."
          required
        />
      </FormField>

      <FormError message={error} />

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={loading}>
          {loading
            ? "Guardando..."
            : initial
              ? "Guardar cambios"
              : "Crear objetivo"}
        </Button>
      </div>
    </form>
  );
}
