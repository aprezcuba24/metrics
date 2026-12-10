import { BarChart3 } from "lucide-react";
import { Link } from "react-router-dom";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { formatNumber, formatPercent } from "@/lib/format";
import type { MessageOverviewRow } from "@/types/stats";

export interface MessagesStatsTableProps {
  messages: MessageOverviewRow[];
}

const columns: Column<MessageOverviewRow>[] = [
  {
    key: "title",
    header: "Mensaje",
    cell: (row) => (
      <Link
        to={`/metrics/messages/${row.messageId}`}
        className="font-medium hover:underline"
      >
        {row.title}
      </Link>
    ),
  },
  { key: "clicks", header: "Clics", cell: (row) => formatNumber(row.clicks) },
  { key: "visits", header: "Visitas", cell: (row) => formatNumber(row.visits) },
  {
    key: "uniqueVisitors",
    header: "Únicos",
    cell: (row) => formatNumber(row.uniqueVisitors),
  },
  { key: "ctr", header: "CTR", cell: (row) => formatPercent(row.ctr) },
  {
    key: "conversions",
    header: "Conversiones",
    cell: (row) => formatNumber(row.conversions),
  },
  {
    key: "detail",
    header: "Detalle",
    cell: (row) => (
      <Link
        to={`/metrics/messages/${row.messageId}`}
        className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-accent"
      >
        <BarChart3 className="size-3.5" />
        Ver
      </Link>
    ),
  },
];

export function MessagesStatsTable({ messages }: MessagesStatsTableProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Mensajes</CardTitle>
        <CardDescription>
          Resumen de resultados por mensaje; abre cualquiera para ver su curva
          de 48 h y desglose
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DataTable
          columns={columns}
          items={messages}
          getRowKey={(row) => row.messageId}
          empty={
            <p className="py-6 text-center text-sm text-muted-foreground">
              Crea y publica un mensaje para empezar a ver métricas.
            </p>
          }
        />
      </CardContent>
    </Card>
  );
}
