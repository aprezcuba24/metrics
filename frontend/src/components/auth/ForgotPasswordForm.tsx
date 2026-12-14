import { Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/FormError";
import { FormField } from "@/components/ui/FormField";
import type { PasswordResetNextStep } from "@/services/auth";

interface ForgotPasswordFormProps {
  onSubmit(email: string): Promise<PasswordResetNextStep>;
}

export function ForgotPasswordForm({ onSubmit }: ForgotPasswordFormProps) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(email);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error al solicitar el código de recuperación",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <FormField
        id="forgot-email"
        label="Correo electrónico"
        type="email"
        autoComplete="email"
        placeholder="tu@organizacion.com"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <FormError message={error} />
      <Button type="submit" className="w-full" disabled={submitting}>
        {submitting && <Loader2 className="size-4 animate-spin" />}
        {submitting ? "Enviando..." : "Enviar código"}
      </Button>
    </form>
  );
}
