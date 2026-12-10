import { Link, useNavigate } from "react-router-dom";
import { SignUpForm } from "../components/auth/SignUpForm";
import { Card } from "../components/ui/Card";
import { PageHeader } from "../components/ui/PageHeader";
import { useAuth } from "../hooks/useAuth";

export function SignUpPage() {
  const { signUp } = useAuth();
  const navigate = useNavigate();

  async function handleSignUp(email: string, password: string) {
    const result = await signUp(email, password);
    if (result.needsConfirmation) {
      navigate("/confirm", { state: { email } });
    } else {
      navigate("/");
    }
  }

  return (
    <main>
      <PageHeader title="Crear cuenta" />
      <Card>
        <SignUpForm onSubmit={handleSignUp} />
        <p>
          ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link>
        </p>
      </Card>
    </main>
  );
}
