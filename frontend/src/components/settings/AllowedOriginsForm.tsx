import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/FormField";
import { Textarea } from "@/components/ui/textarea";

export interface AllowedOriginsFormProps {
  origins: string[];
  saving: boolean;
  onSave: (origins: string[]) => Promise<boolean>;
}

function parseLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function AllowedOriginsForm({
  origins,
  saving,
  onSave,
}: AllowedOriginsFormProps) {
  const [text, setText] = useState(origins.join("\n"));
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setText(origins.join("\n"));
  }, [origins]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaved(false);
    const ok = await onSave(parseLines(text));
    if (ok) {
      setSaved(true);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
      <FormField
        id="allowed-origins"
        label="Orígenes permitidos (uno por línea)"
      >
        <Textarea
          id="allowed-origins"
          rows={3}
          placeholder={"https://miapp.com\nhttp://localhost:5173"}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setSaved(false);
          }}
        />
      </FormField>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? "Guardando..." : "Guardar orígenes"}
        </Button>
        {saved && (
          <span className="text-xs text-muted-foreground">Guardado</span>
        )}
      </div>
    </form>
  );
}
