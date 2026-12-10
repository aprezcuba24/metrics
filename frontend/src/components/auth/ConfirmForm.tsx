import { Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/FormError";
import { FormField } from "@/components/ui/FormField";

interface ConfirmFormProps {
  initialEmail?: string;
  onSubmit(email: string, code: string): Promise<void>;
}

export function ConfirmForm({
  initialEmail = "",
  onSubmit,
}: ConfirmFormProps) {
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(email, code);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al confirmar");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <FormField
        id="confirm-email"
        label="Correo electrónico"
        type="email"
        autoComplete="email"
        placeholder="tu@organizacion.com"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <FormField
        id="confirm-code"
        label="Código de verificación"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        required
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
      <FormError message={error} />
      <Button type="submit" className="w-full" disabled={submitting}>
        {submitting && <Loader2 className="size-4 animate-spin" />}
        {submitting ? "Confirmando..." : "Confirmar"}
      </Button>
    </form>
  );
}
