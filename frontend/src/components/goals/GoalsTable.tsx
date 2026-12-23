import { BarChart3, Pencil, Target, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { GOAL_TYPE_LABELS, type Goal } from "@/types/goal";

interface GoalsTableProps {
  items: Goal[];
  loading: boolean;
  onEdit: (goal: Goal) => void;
  onDelete: (goal: Goal) => void;
  onCreate: () => void;
}

export function GoalsTable({
  items,
  loading,
  onEdit,
  onDelete,
  onCreate,
}: GoalsTableProps) {
  const columns: Column<Goal>[] = [
    {
      key: "name",
      header: "Nombre",
      cell: (goal) => (
        <Link
          to={`/metrics/goals/${goal.id}`}
          className="font-medium hover:underline"
        >
          {goal.name}
        </Link>
      ),
    },
    {
      key: "type",
      header: "Tipo",
      cell: (goal) => (
        <Badge variant="secondary">{GOAL_TYPE_LABELS[goal.type]}</Badge>
      ),
    },
    {
      key: "url",
      header: "URL",
      cell: (goal) => (
        <span className="block max-w-xs truncate text-muted-foreground">
          {goal.url}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "w-32 text-right",
      cell: (goal) => (
        <div className="flex justify-end gap-1">
          <Link
            to={`/metrics/goals/${goal.id}`}
            aria-label={`Ver reporte de ${goal.name}`}
            className="inline-flex size-8 items-center justify-center rounded-lg hover:bg-muted"
          >
            <BarChart3 className="size-4" />
          </Link>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Editar ${goal.name}`}
            onClick={() => onEdit(goal)}
          >
            <Pencil className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Eliminar ${goal.name}`}
            onClick={() => onDelete(goal)}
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
      getRowKey={(g) => g.id}
      loading={loading}
      empty={
        <EmptyState
          icon={<Target className="size-5" />}
          title="Todavía no hay objetivos"
          description="Añade los grupos de WhatsApp, canales de Telegram o la URL de tu aplicación hacia donde quieres dirigir personas."
          action={<Button onClick={onCreate}>Nuevo objetivo</Button>}
        />
      }
    />
  );
}
