import { BarChart3, Link as LinkIcon, MessageSquare, Pencil, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import type { Channel } from "@/types/channel";
import type { Goal } from "@/types/goal";
import type { Message } from "@/types/message";

interface MessagesTableProps {
  items: Message[];
  channels: Channel[];
  goals: Goal[];
  loading: boolean;
  onViewLinks: (message: Message) => void;
  onEdit: (message: Message) => void;
  onDelete: (message: Message) => void;
  onCreate: () => void;
}

export function MessagesTable({
  items,
  channels,
  goals,
  loading,
  onViewLinks,
  onEdit,
  onDelete,
  onCreate,
}: MessagesTableProps) {
  const channelNames = new Map(channels.map((c) => [c.id, c.name]));
  const goalNames = new Map(goals.map((g) => [g.id, g.name]));

  const columns: Column<Message>[] = [
    {
      key: "title",
      header: "Título",
      cell: (msg) => (
        <div>
          <div className="font-medium">{msg.title}</div>
          <div className="max-w-xs truncate text-xs text-muted-foreground">
            {msg.text}
          </div>
        </div>
      ),
    },
    {
      key: "channels",
      header: "Canales",
      cell: (msg) => (
        <div className="flex flex-wrap gap-1">
          {msg.channelIds.map((id) => (
            <Badge key={id} variant="secondary">
              {channelNames.get(id) ?? id}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: "goals",
      header: "Objetivos",
      cell: (msg) => (
        <div className="flex flex-wrap gap-1">
          {msg.goalIds.map((id) => (
            <Badge key={id} variant="outline">
              {goalNames.get(id) ?? id}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "w-40 text-right",
      cell: (msg) => (
        <div className="flex justify-end gap-1">
          <Link
            to={`/metrics/messages/${msg.id}`}
            aria-label={`Ver métricas de ${msg.title}`}
            className="inline-flex size-8 items-center justify-center rounded-md hover:bg-accent"
          >
            <BarChart3 className="size-4" />
          </Link>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Enlaces de ${msg.title}`}
            onClick={() => onViewLinks(msg)}
          >
            <LinkIcon className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Editar ${msg.title}`}
            onClick={() => onEdit(msg)}
          >
            <Pencil className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Eliminar ${msg.title}`}
            onClick={() => onDelete(msg)}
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
      getRowKey={(m) => m.id}
      loading={loading}
      empty={
        <EmptyState
          icon={<MessageSquare className="size-5" />}
          title="Todavía no hay mensajes"
          description="Crea tu primer mensaje eligiendo los canales donde lo publicarás y los objetivos hacia los que apunta."
          action={<Button onClick={onCreate}>Nuevo mensaje</Button>}
        />
      }
    />
  );
}
