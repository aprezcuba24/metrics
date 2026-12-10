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
  CHANNEL_NETWORK_LABELS,
  CHANNEL_NETWORKS,
  type Channel,
  type ChannelInput,
  type ChannelNetwork,
} from "@/types/channel";

interface ChannelFormProps {
  initial?: Channel | null;
  loading?: boolean;
  error?: string | null;
  onSubmit: (input: ChannelInput) => void;
  onCancel: () => void;
}

export function ChannelForm({
  initial,
  loading = false,
  error = null,
  onSubmit,
  onCancel,
}: ChannelFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [network, setNetwork] = useState<ChannelNetwork>(
    initial?.network ?? "facebook",
  );
  const [audienceSize, setAudienceSize] = useState(
    String(initial?.audienceSize ?? 0),
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      name: name.trim(),
      network,
      audienceSize: Math.max(0, Number.parseInt(audienceSize, 10) || 0),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <FormField id="channel-name" label="Nombre">
        <Input
          id="channel-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ej. Página de Facebook principal"
          required
        />
      </FormField>

      <FormField id="channel-network" label="Red">
        <Select
          value={network}
          onValueChange={(value) => {
            if (value) setNetwork(value as ChannelNetwork);
          }}
        >
          <SelectTrigger id="channel-network" className="w-full">
            <SelectValue>{CHANNEL_NETWORK_LABELS[network]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {CHANNEL_NETWORKS.map((net) => (
              <SelectItem key={net} value={net}>
                {CHANNEL_NETWORK_LABELS[net]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>

      <FormField id="channel-audience" label="Tamaño de audiencia">
        <Input
          id="channel-audience"
          type="number"
          min={0}
          step={1}
          value={audienceSize}
          onChange={(e) => setAudienceSize(e.target.value)}
          required
        />
      </FormField>

      <FormError message={error} />

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={loading}>
          {loading ? "Guardando..." : initial ? "Guardar cambios" : "Crear canal"}
        </Button>
      </div>
    </form>
  );
}
