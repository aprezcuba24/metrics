import { Link2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CopyButton } from "@/components/ui/CopyButton";
import { type Column, DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import type { Channel } from "@/types/channel";
import type { Goal } from "@/types/goal";
import type { MessageLink } from "@/types/link";

interface MessageLinksTableProps {
  items: MessageLink[];
  channels: Channel[];
  goals: Goal[];
  loading: boolean;
}

export function MessageLinksTable({
  items,
  channels,
  goals,
  loading,
}: MessageLinksTableProps) {
  const channelNames = new Map(channels.map((c) => [c.id, c.name]));
  const goalNames = new Map(goals.map((g) => [g.id, g.name]));

  const columns: Column<MessageLink>[] = [
    {
      key: "channel",
      header: "Canal",
      cell: (link) => (
        <span className={link.active ? "font-medium" : "text-muted-foreground"}>
          {channelNames.get(link.channelId) ?? link.channelId}
        </span>
      ),
    },
    {
      key: "goal",
      header: "Objetivo",
      cell: (link) => (
        <span className={link.active ? undefined : "text-muted-foreground"}>
          {goalNames.get(link.goalId) ?? link.goalId}
        </span>
      ),
    },
    {
      key: "kind",
      header: "Tipo",
      cell: (link) => (
        <div className="flex flex-wrap items-center gap-1">
          <Badge variant={link.kind === "app" ? "secondary" : "outline"}>
            {link.kind === "app" ? "App" : "Corto"}
          </Badge>
          {!link.active ? <Badge variant="secondary">Inactivo</Badge> : null}
        </div>
      ),
    },
    {
      key: "url",
      header: "URL",
      cell: (link) => (
        <code
          className={`block max-w-xs truncate text-xs ${
            link.active ? "" : "text-muted-foreground opacity-60"
          }`}
          title={link.url}
        >
          {link.url}
        </code>
      ),
    },
    {
      key: "copy",
      header: "",
      className: "w-28 text-right",
      cell: (link) => (
        <div className="flex justify-end">
          <CopyButton
            text={link.url}
            ariaLabel={`Copiar enlace ${link.code}`}
          />
        </div>
      ),
    },
  ];

  return (
    <DataTable
      items={items}
      columns={columns}
      getRowKey={(l) => l.code}
      loading={loading}
      empty={
        <EmptyState
          icon={<Link2 className="size-5" />}
          title="No hay enlaces para este mensaje"
          description="Los enlaces se generan automáticamente al asociar canales y objetivos al mensaje."
        />
      }
    />
  );
}
