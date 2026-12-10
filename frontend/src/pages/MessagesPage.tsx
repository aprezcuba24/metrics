import { Plus } from "lucide-react";
import { MessageForm } from "@/components/messages/MessageForm";
import { MessagesTable } from "@/components/messages/MessagesTable";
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
import { useChannels } from "@/hooks/useChannels";
import { useCrudDialog } from "@/hooks/useCrudDialog";
import { useGoals } from "@/hooks/useGoals";
import { useMessages } from "@/hooks/useMessages";

export function MessagesPage() {
  const crud = useMessages();
  const channels = useChannels();
  const goals = useGoals();
  const dialog = useCrudDialog(crud);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mensajes"
        description="Piezas de contenido que publicas en tus canales hacia tus objetivos."
        actions={
          <Button onClick={dialog.openCreate}>
            <Plus className="size-4" />
            Nuevo mensaje
          </Button>
        }
      />

      <FormError message={crud.error ?? channels.error ?? goals.error} />

      <MessagesTable
        items={crud.items}
        channels={channels.items}
        goals={goals.items}
        loading={crud.loading || channels.loading || goals.loading}
        onEdit={dialog.openEdit}
        onDelete={dialog.openDelete}
        onCreate={dialog.openCreate}
      />

      <Dialog open={dialog.formOpen} onOpenChange={dialog.setFormOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {dialog.editing ? "Editar mensaje" : "Nuevo mensaje"}
            </DialogTitle>
          </DialogHeader>
          <MessageForm
            key={dialog.editing?.id ?? "new"}
            initial={dialog.editing}
            channels={channels.items}
            goals={goals.items}
            loading={dialog.saving}
            error={dialog.formError}
            onSubmit={dialog.submit}
            onCancel={() => dialog.setFormOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(dialog.deleting)}
        title="Eliminar mensaje"
        description={`¿Seguro que quieres eliminar "${dialog.deleting?.title ?? ""}"? Esta acción no se puede deshacer.`}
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
