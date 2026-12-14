import { Link, useLocation, useNavigate } from "react-router-dom";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";

export function ResetPasswordPage() {
  const { confirmPasswordReset } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const initialEmail =
    (location.state as { email?: string } | null)?.email ?? "";

  async function handleReset(
    email: string,
    code: string,
    newPassword: string,
  ) {
    await confirmPasswordReset(email, code, newPassword);
    navigate("/login");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Nueva contraseña</CardTitle>
        <CardDescription>
          Si el correo está registrado, te enviamos un código. Introdúcelo
          junto con tu contraseña nueva
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ResetPasswordForm
          initialEmail={initialEmail}
          onSubmit={handleReset}
        />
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
