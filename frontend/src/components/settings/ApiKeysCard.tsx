import { Check, Copy, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FormError } from "@/components/ui/FormError";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import type { ApiKey, ApiKeyCreated } from "@/types/apiKey";

export interface ApiKeysCardProps {
  keys: ApiKey[];
  loading: boolean;
  creating: boolean;
  revokingId: string | null;
  error: string | null;
  createdSecret: ApiKeyCreated | null;
  onCreate: (name: string) => Promise<boolean>;
  onRevoke: (id: string) => Promise<boolean>;
  onClearSecret: () => void;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export function ApiKeysCard({
  keys,
  loading,
  creating,
  revokingId,
  error,
  createdSecret,
  onCreate,
  onRevoke,
  onClearSecret,
}: ApiKeysCardProps) {
  const [name, setName] = useState("");
  const [revokeId, setRevokeId] = useState<string | null>(null);
  const { copied, copy } = useCopyToClipboard();

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const ok = await onCreate(trimmed);
    if (ok) setName("");
  }

  return (
    <Card className="md:col-span-2">
      <CardHeader>
        <CardTitle>Clave de API</CardTitle>
        <CardDescription>
          Autoriza al MCP y a herramientas externas. No es la clave pública del
          script.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <FormError message={error} />

        {createdSecret && (
          <div className="space-y-2 rounded-md border border-primary/30 bg-muted/40 p-3">
            <p className="text-sm font-medium">
              Copia la clave ahora. No se volverá a mostrar.
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-md border bg-background px-3 py-2 font-mono text-xs">
                {createdSecret.secret}
              </code>
              <Button
                variant="outline"
                size="icon"
                aria-label="Copiar clave de API"
                onClick={() => void copy(createdSecret.secret)}
              >
                {copied ? (
                  <Check className="size-4 text-primary" />
                ) : (
                  <Copy className="size-4" />
                )}
              </Button>
            </div>
            <Button variant="ghost" size="sm" onClick={onClearSecret}>
              Ya la copié
            </Button>
          </div>
        )}

        <form
          onSubmit={(e) => void handleCreate(e)}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <FormField
              id="api-key-name"
              label="Nombre"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Cursor"
              disabled={creating}
            />
          </div>
          <Button type="submit" size="sm" disabled={creating || !name.trim()}>
            {creating ? "Creando..." : "Crear clave"}
          </Button>
        </form>

        {loading ? (
          <Skeleton className="h-16 w-full" />
        ) : keys.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Todavía no hay claves. Crea una para el MCP.
          </p>
        ) : (
          <ul className="divide-y rounded-md border">
            {keys.map((key) => (
              <li
                key={key.id}
                className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{key.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {key.prefix}… · {formatDate(key.createdAt)}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Revocar ${key.name}`}
                  disabled={revokingId === key.id}
                  onClick={() => setRevokeId(key.id)}
                >
                  <Trash2 className="size-4 text-destructive" />
                </Button>
              </li>
            ))}
          </ul>
        )}

        <ConfirmDialog
          open={revokeId !== null}
          title="Revocar clave de API"
          description="Las herramientas que usen esta clave dejarán de autenticarse."
          confirmLabel="Revocar"
          loading={revokingId === revokeId}
          onOpenChange={(open) => {
            if (!open) setRevokeId(null);
          }}
          onConfirm={() => {
            if (!revokeId) return;
            void onRevoke(revokeId).then((ok) => {
              if (ok) setRevokeId(null);
            });
          }}
        />
      </CardContent>
    </Card>
  );
}
