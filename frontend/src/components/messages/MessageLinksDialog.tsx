import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormError } from "@/components/ui/FormError";
import { useMessageLinks } from "@/hooks/useMessageLinks";
import type { Channel } from "@/types/channel";
import type { Goal } from "@/types/goal";
import type { Message } from "@/types/message";
import { MessageLinksTable } from "./MessageLinksTable";

interface MessageLinksDialogProps {
  message: Message | null;
  channels: Channel[];
  goals: Goal[];
  onClose: () => void;
}

export function MessageLinksDialog({
  message,
  channels,
  goals,
  onClose,
}: MessageLinksDialogProps) {
  const { items, loading, error } = useMessageLinks(message?.id ?? null);

  return (
    <Dialog
      open={Boolean(message)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Enlaces de {message?.title ?? ""}</DialogTitle>
          <DialogDescription>
            Copia cada enlace en el canal correspondiente para atribuir clics y
            visitas.
          </DialogDescription>
        </DialogHeader>

        <FormError message={error} />

        <MessageLinksTable
          items={items}
          channels={channels}
          goals={goals}
          loading={loading}
        />
      </DialogContent>
    </Dialog>
  );
}
