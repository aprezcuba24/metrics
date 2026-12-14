import { Link, useNavigate } from "react-router-dom";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";

export function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth();
  const navigate = useNavigate();

  async function handleRequest(email: string) {
    const nextStep = await requestPasswordReset(email);
    if (nextStep === "confirm") {
      navigate("/reset-password", { state: { email } });
      return nextStep;
    }
    navigate("/login");
    return nextStep;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Recuperar contraseña</CardTitle>
        <CardDescription>
          Te enviaremos un código a tu correo para elegir una contraseña nueva
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ForgotPasswordForm onSubmit={handleRequest} />
      </CardContent>
      <CardFooter className="justify-center text-sm text-muted-foreground">
        <Link
          to="/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Volver al inicio de sesión
        </Link>
      </CardFooter>
    </Card>
  );
}
