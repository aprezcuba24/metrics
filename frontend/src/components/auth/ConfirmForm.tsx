import { useState, type FormEvent } from "react";
import { Button } from "../ui/Button";
import { FormError } from "../ui/FormError";
import { Input } from "../ui/Input";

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
    <form onSubmit={handleSubmit}>
      <Input
        id="confirm-email"
        label="Correo electrónico"
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <Input
        id="confirm-code"
        label="Código de verificación"
        type="text"
        required
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
      <FormError message={error} />
      <Button type="submit" disabled={submitting}>
        {submitting ? "Confirmando..." : "Confirmar"}
      </Button>
    </form>
  );
}
