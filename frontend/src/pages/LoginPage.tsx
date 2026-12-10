import { Link, useNavigate } from "react-router-dom";
import { LoginForm } from "../components/auth/LoginForm";
import { Card } from "../components/ui/Card";
import { PageHeader } from "../components/ui/PageHeader";
import { useAuth } from "../hooks/useAuth";

export function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();

  async function handleLogin(email: string, password: string) {
    await signIn(email, password);
    navigate("/");
  }

  return (
    <main>
      <PageHeader title="Iniciar sesión" />
      <Card>
        <LoginForm onSubmit={handleLogin} />
        <p>
          ¿No tienes cuenta? <Link to="/signup">Regístrate</Link>
        </p>
      </Card>
    </main>
  );
}
