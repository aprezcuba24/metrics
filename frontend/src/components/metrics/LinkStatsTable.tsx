import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { formatNumber, formatPercent } from "@/lib/format";
import type { LinkStatsRow } from "@/types/stats";

export interface LinkStatsTableProps {
  links: LinkStatsRow[];
}

const columns: Column<LinkStatsRow>[] = [
  {
    key: "channel",
    header: "Canal",
    cell: (row) => (
      <div className="flex items-center gap-2">
        <span className="font-medium">{row.channelName}</span>
        <Badge variant="outline">{row.channelNetwork}</Badge>
      </div>
    ),
  },
  {
    key: "goal",
    header: "Objetivo",
    cell: (row) => (
      <div className="flex items-center gap-2">
        <span>{row.goalName}</span>
        <Badge variant="secondary">{row.goalType}</Badge>
      </div>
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
    cell: (row) =>
      row.goalType === "app"
        ? `${formatNumber(row.conversions)} (${formatPercent(row.conversionRate)})`
        : "—",
  },
  {
    key: "active",
    header: "Estado",
    cell: (row) => (
      <Badge variant={row.active ? "default" : "outline"}>
        {row.active ? "Activo" : "Inactivo"}
      </Badge>
    ),
  },
];

export function LinkStatsTable({ links }: LinkStatsTableProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Rendimiento por enlace</CardTitle>
        <CardDescription>
          Desglose de cada combinación de canal y objetivo
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DataTable
          columns={columns}
          items={links}
          getRowKey={(row) => row.code}
          empty={
            <p className="py-6 text-center text-sm text-muted-foreground">
              Este mensaje no tiene enlaces registrados.
            </p>
          }
        />
      </CardContent>
    </Card>
  );
}
