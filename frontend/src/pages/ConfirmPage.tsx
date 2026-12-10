import { Link, useLocation, useNavigate } from "react-router-dom";
import { ConfirmForm } from "@/components/auth/ConfirmForm";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";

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
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Confirmar cuenta</CardTitle>
        <CardDescription>
          Introduce el código que te hemos enviado por correo
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ConfirmForm initialEmail={initialEmail} onSubmit={handleConfirm} />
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
