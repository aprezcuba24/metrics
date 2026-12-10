import { Pencil, Radio, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { CHANNEL_NETWORK_LABELS, type Channel } from "@/types/channel";

interface ChannelsTableProps {
  items: Channel[];
  loading: boolean;
  onEdit: (channel: Channel) => void;
  onDelete: (channel: Channel) => void;
  onCreate: () => void;
}

export function ChannelsTable({
  items,
  loading,
  onEdit,
  onDelete,
  onCreate,
}: ChannelsTableProps) {
  const columns: Column<Channel>[] = [
    {
      key: "name",
      header: "Nombre",
      cell: (channel) => <span className="font-medium">{channel.name}</span>,
    },
    {
      key: "network",
      header: "Red",
      cell: (channel) => (
        <Badge variant="secondary">
          {CHANNEL_NETWORK_LABELS[channel.network]}
        </Badge>
      ),
    },
    {
      key: "audienceSize",
      header: "Audiencia",
      className: "text-right",
      cell: (channel) => channel.audienceSize.toLocaleString("es-ES"),
    },
    {
      key: "actions",
      header: "",
      className: "w-24 text-right",
      cell: (channel) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Editar ${channel.name}`}
            onClick={() => onEdit(channel)}
          >
            <Pencil className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Eliminar ${channel.name}`}
            onClick={() => onDelete(channel)}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <DataTable
      items={items}
      columns={columns}
      getRowKey={(c) => c.id}
      loading={loading}
      empty={
        <EmptyState
          icon={<Radio className="size-5" />}
          title="Todavía no hay canales"
          description="Crea los canales donde publicas tus mensajes para poder medir el CTR y comparar resultados."
          action={<Button onClick={onCreate}>Nuevo canal</Button>}
        />
      }
    />
  );
}
