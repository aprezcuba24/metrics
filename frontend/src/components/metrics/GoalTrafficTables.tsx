import { Link } from "react-router-dom";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { formatNumber } from "@/lib/format";
import type { GoalChannelRow, GoalMessageRow } from "@/types/stats";

export interface GoalTrafficTablesProps {
  messages: GoalMessageRow[];
  channels: GoalChannelRow[];
  showConversions?: boolean;
}

function trafficColumns<T extends GoalMessageRow | GoalChannelRow>(
  nameKey: "title" | "name",
  nameHeader: string,
  showConversions: boolean,
): Column<T>[] {
  const columns: Column<T>[] = [
    {
      key: nameKey,
      header: nameHeader,
      cell: (row) =>
        nameKey === "title" && "messageId" in row ? (
          <Link
            to={`/metrics/messages/${row.messageId}`}
            className="font-medium hover:underline"
          >
            {row.title}
          </Link>
        ) : (
          <span className="font-medium">
            {"name" in row ? row.name : row.title}
          </span>
        ),
    },
    { key: "clicks", header: "Clics", cell: (row) => formatNumber(row.clicks) },
    {
      key: "visits",
      header: "Visitas",
      cell: (row) => formatNumber(row.visits),
    },
    {
      key: "uniqueVisitors",
      header: "Únicos",
      cell: (row) => formatNumber(row.uniqueVisitors),
    },
  ];
  if (showConversions) {
    columns.push({
      key: "conversions",
      header: "Conversiones",
      cell: (row) => formatNumber(row.conversions),
    });
  }
  return columns;
}

export function GoalTrafficTables({
  messages,
  channels,
  showConversions = true,
}: GoalTrafficTablesProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Mensajes</CardTitle>
          <CardDescription>
            Mensajes que trajeron gente a este objetivo en el periodo. Como
            máximo 50.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={trafficColumns<GoalMessageRow>(
              "title",
              "Mensaje",
              showConversions,
            )}
            items={messages}
            getRowKey={(row) => row.messageId}
            empty={
              <p className="py-6 text-center text-sm text-muted-foreground">
                Ningún mensaje ha traído tráfico a este objetivo en el periodo.
              </p>
            }
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Canales</CardTitle>
          <CardDescription>
            Canales cuyos enlaces llegaron a este objetivo en el periodo
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={trafficColumns<GoalChannelRow>(
              "name",
              "Canal",
              showConversions,
            )}
            items={channels}
            getRowKey={(row) => row.channelId}
            empty={
              <p className="py-6 text-center text-sm text-muted-foreground">
                Ningún canal ha traído tráfico a este objetivo en el periodo.
              </p>
            }
          />
        </CardContent>
      </Card>
    </div>
  );
}
