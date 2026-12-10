import { Link, useNavigate } from "react-router-dom";
import { SignUpForm } from "@/components/auth/SignUpForm";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";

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
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Crear cuenta</CardTitle>
        <CardDescription>
          Registra tu organización para empezar a medir tus mensajes
        </CardDescription>
      </CardHeader>
      <CardContent>
        <SignUpForm onSubmit={handleSignUp} />
      </CardContent>
      <CardFooter className="justify-center text-sm text-muted-foreground">
        <p>
          ¿Ya tienes cuenta?{" "}
          <Link
            to="/login"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Inicia sesión
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
