import { Check, Copy } from "lucide-react";
import { AllowedOriginsForm } from "@/components/settings/AllowedOriginsForm";
import { ApiKeysCard } from "@/components/settings/ApiKeysCard";
import { SdkSnippetCard } from "@/components/settings/SdkSnippetCard";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FormError } from "@/components/ui/FormError";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { useApiKeys } from "@/hooks/useApiKeys";
import { useAuth } from "@/hooks/useAuth";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { useSettings } from "@/hooks/useSettings";

export function SettingsPage() {
  const { user } = useAuth();
  const { settings, loading, saving, error, saveAllowedOrigins } = useSettings();
  const apiKeys = useApiKeys();
  const { copied, copy } = useCopyToClipboard();

  return (
    <>
      <PageHeader
        title="Configuración"
        description="Resumen de tu organización y credenciales de integración."
      />
      <FormError message={error} />
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Organización</CardTitle>
            <CardDescription>
              Datos de tu cuenta y espacio de trabajo
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-5 w-56" />
              </div>
            ) : (
              settings && (
                <dl className="space-y-3 text-sm">
                  <div>
                    <dt className="text-muted-foreground">Correo</dt>
                    <dd className="font-medium">
                      {settings.ownerEmail || user?.email}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Tenant ID</dt>
                    <dd className="font-mono text-xs">{settings.tenantId}</dd>
                  </div>
                </dl>
              )
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Clave pública y orígenes</CardTitle>
            <CardDescription>
              Usa esta clave en el script web y autoriza los orígenes que pueden
              enviar eventos
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {loading ? (
              <Skeleton className="h-10 w-full" />
            ) : (
              settings && (
                <>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 truncate rounded-md border bg-muted px-3 py-2 font-mono text-xs">
                      {settings.publicKey}
                    </code>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label="Copiar clave pública"
                      onClick={() => void copy(settings.publicKey)}
                    >
                      {copied ? (
                        <Check className="size-4 text-primary" />
                      ) : (
                        <Copy className="size-4" />
                      )}
                    </Button>
                  </div>
                  <AllowedOriginsForm
                    origins={settings.allowedOrigins}
                    saving={saving}
                    onSave={saveAllowedOrigins}
                  />
                </>
              )
            )}
          </CardContent>
        </Card>

        <ApiKeysCard
          keys={apiKeys.keys}
          loading={apiKeys.loading}
          creating={apiKeys.creating}
          revokingId={apiKeys.revokingId}
          error={apiKeys.error}
          createdSecret={apiKeys.createdSecret}
          onCreate={apiKeys.create}
          onRevoke={apiKeys.revoke}
          onClearSecret={apiKeys.clearCreatedSecret}
        />

        <SdkSnippetCard
          publicKey={settings?.publicKey}
          apiUrl={import.meta.env.VITE_API_URL ?? ""}
          loading={loading}
        />
      </div>
    </>
  );
}
