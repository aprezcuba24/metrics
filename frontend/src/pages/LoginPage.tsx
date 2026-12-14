import { Link, useNavigate } from "react-router-dom";
import { LoginForm } from "@/components/auth/LoginForm";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";

export function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();

  async function handleLogin(email: string, password: string) {
    await signIn(email, password);
    navigate("/");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Iniciar sesión</CardTitle>
        <CardDescription>
          Accede al panel de métricas de tu organización
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <LoginForm onSubmit={handleLogin} />
        <p className="text-center text-sm text-muted-foreground">
          <Link
            to="/forgot-password"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            ¿Olvidaste tu contraseña?
          </Link>
        </p>
      </CardContent>
      <CardFooter className="justify-center text-sm text-muted-foreground">
        <p>
          ¿No tienes cuenta?{" "}
          <Link
            to="/signup"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Regístrate
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
