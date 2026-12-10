import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormError } from "@/components/ui/FormError";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Channel } from "@/types/channel";
import type { Goal } from "@/types/goal";
import type { Message, MessageInput } from "@/types/message";

interface MessageFormProps {
  initial?: Message | null;
  channels: Channel[];
  goals: Goal[];
  loading?: boolean;
  error?: string | null;
  onSubmit: (input: MessageInput) => void;
  onCancel: () => void;
}

function toDatetimeLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toggleId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
}

export function MessageForm({
  initial,
  channels,
  goals,
  loading = false,
  error = null,
  onSubmit,
  onCancel,
}: MessageFormProps) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [text, setText] = useState(initial?.text ?? "");
  const [publishedAt, setPublishedAt] = useState(
    toDatetimeLocal(initial?.publishedAt),
  );
  const [channelIds, setChannelIds] = useState<string[]>(
    initial?.channelIds ?? [],
  );
  const [goalIds, setGoalIds] = useState<string[]>(initial?.goalIds ?? []);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (channelIds.length === 0) {
      setLocalError("Selecciona al menos un canal");
      return;
    }
    if (goalIds.length === 0) {
      setLocalError("Selecciona al menos un objetivo");
      return;
    }
    setLocalError(null);
    onSubmit({
      title: title.trim(),
      text: text.trim(),
      publishedAt: publishedAt ? new Date(publishedAt).toISOString() : null,
      channelIds,
      goalIds,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <FormField id="message-title" label="Título">
        <Input
          id="message-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ej. Lanzamiento de abril"
          required
        />
      </FormField>

      <FormField id="message-text" label="Texto">
        <Textarea
          id="message-text"
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Contenido del mensaje que vas a publicar"
          required
        />
      </FormField>

      <FormField id="message-published-at" label="Fecha de publicación (opcional)">
        <Input
          id="message-published-at"
          type="datetime-local"
          value={publishedAt}
          onChange={(e) => setPublishedAt(e.target.value)}
        />
      </FormField>

      <div className="space-y-2">
        <Label>Canales</Label>
        {channels.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Primero crea al menos un canal.
          </p>
        ) : (
          <div className="grid gap-2 rounded-md border p-3">
            {channels.map((channel) => (
              <label
                key={channel.id}
                className="flex items-center gap-2 text-sm"
              >
                <Checkbox
                  checked={channelIds.includes(channel.id)}
                  onCheckedChange={() =>
                    setChannelIds((prev) => toggleId(prev, channel.id))
                  }
                />
                <span>{channel.name}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2">
        <Label>Objetivos</Label>
        {goals.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Primero crea al menos un objetivo.
          </p>
        ) : (
          <div className="grid gap-2 rounded-md border p-3">
            {goals.map((goal) => (
              <label key={goal.id} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={goalIds.includes(goal.id)}
                  onCheckedChange={() =>
                    setGoalIds((prev) => toggleId(prev, goal.id))
                  }
                />
                <span>{goal.name}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      <FormError message={localError ?? error} />

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={loading || channels.length === 0 || goals.length === 0}
        >
          {loading
            ? "Guardando..."
            : initial
              ? "Guardar cambios"
              : "Crear mensaje"}
        </Button>
      </div>
    </form>
  );
}
