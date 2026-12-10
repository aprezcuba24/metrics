import { Plus } from "lucide-react";
import { GoalForm } from "@/components/goals/GoalForm";
import { GoalsTable } from "@/components/goals/GoalsTable";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormError } from "@/components/ui/FormError";
import { PageHeader } from "@/components/ui/PageHeader";
import { useCrudDialog } from "@/hooks/useCrudDialog";
import { useGoals } from "@/hooks/useGoals";

export function GoalsPage() {
  const crud = useGoals();
  const dialog = useCrudDialog(crud);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Objetivos"
        description="Grupos de WhatsApp, canales de Telegram o tu aplicación."
        actions={
          <Button onClick={dialog.openCreate}>
            <Plus className="size-4" />
            Nuevo objetivo
          </Button>
        }
      />

      <FormError message={crud.error} />

      <GoalsTable
        items={crud.items}
        loading={crud.loading}
        onEdit={dialog.openEdit}
        onDelete={dialog.openDelete}
        onCreate={dialog.openCreate}
      />

      <Dialog open={dialog.formOpen} onOpenChange={dialog.setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialog.editing ? "Editar objetivo" : "Nuevo objetivo"}
            </DialogTitle>
          </DialogHeader>
          <GoalForm
            key={dialog.editing?.id ?? "new"}
            initial={dialog.editing}
            loading={dialog.saving}
            error={dialog.formError}
            onSubmit={dialog.submit}
            onCancel={() => dialog.setFormOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(dialog.deleting)}
        title="Eliminar objetivo"
        description={`¿Seguro que quieres eliminar "${dialog.deleting?.name ?? ""}"? Esta acción no se puede deshacer.`}
        loading={dialog.deleteLoading}
        error={dialog.deleteError}
        onConfirm={dialog.confirmDelete}
        onOpenChange={(open) => {
          if (!open) dialog.setDeleting(null);
        }}
      />
    </div>
  );
}
