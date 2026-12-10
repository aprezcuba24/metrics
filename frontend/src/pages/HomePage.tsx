import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { FormError } from "../components/ui/FormError";
import { PageHeader } from "../components/ui/PageHeader";
import { useAuth } from "../hooks/useAuth";
import { useSettings } from "../hooks/useSettings";

export function HomePage() {
  const { user, signOut } = useAuth();
  const { settings, loading, error } = useSettings();

  return (
    <main>
      <PageHeader title="Métricas" />
      <Card title="Organización">
        {loading && <p>Cargando...</p>}
        <FormError message={error} />
        {settings && (
          <dl>
            <dt>Correo</dt>
            <dd>{settings.ownerEmail || user?.email}</dd>
            <dt>Tenant ID</dt>
            <dd>{settings.tenantId}</dd>
            <dt>Clave pública</dt>
            <dd>
              <code>{settings.publicKey}</code>
            </dd>
          </dl>
        )}
        <Button onClick={() => void signOut()}>Cerrar sesión</Button>
      </Card>
    </main>
  );
}
