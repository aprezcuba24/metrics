import { Plus } from "lucide-react";
import { ChannelForm } from "@/components/channels/ChannelForm";
import { ChannelsTable } from "@/components/channels/ChannelsTable";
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

export function ChannelsPage() {
  const crud = useChannels();
  const dialog = useCrudDialog(crud);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Canales"
        description="Canales donde publicas tus mensajes y su tamaño de audiencia."
        actions={
          <Button onClick={dialog.openCreate}>
            <Plus className="size-4" />
            Nuevo canal
          </Button>
        }
      />

      <FormError message={crud.error} />

      <ChannelsTable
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
              {dialog.editing ? "Editar canal" : "Nuevo canal"}
            </DialogTitle>
          </DialogHeader>
          <ChannelForm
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
        title="Eliminar canal"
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
