import { Link, useLocation, useNavigate } from "react-router-dom";
import { ConfirmForm } from "../components/auth/ConfirmForm";
import { Card } from "../components/ui/Card";
import { PageHeader } from "../components/ui/PageHeader";
import { useAuth } from "../hooks/useAuth";

export function ConfirmPage() {
  const { confirm } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const initialEmail =
    (location.state as { email?: string } | null)?.email ?? "";

  async function handleConfirm(email: string, code: string) {
    await confirm(email, code);
    navigate("/login");
  }

  return (
    <main>
      <PageHeader title="Confirmar cuenta" />
      <Card>
        <ConfirmForm initialEmail={initialEmail} onSubmit={handleConfirm} />
        <p>
          <Link to="/login">Volver al inicio de sesión</Link>
        </p>
      </Card>
    </main>
  );
}
