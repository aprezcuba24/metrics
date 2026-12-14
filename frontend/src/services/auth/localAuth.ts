import type {
  AuthAdapter,
  AuthUser,
  PasswordResetNextStep,
  SignUpResult,
} from "./types";

const STORAGE_KEY = "metrics_local_auth";
const LOCAL_RESET_ERROR = "En modo local no hay contraseña que recuperar.";

interface StoredSession {
  email: string;
  idToken: string;
}

function readSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

function writeSession(session: StoredSession | null): void {
  if (!session) {
    localStorage.removeItem(STORAGE_KEY);
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

async function authenticateLocal(email: string): Promise<AuthUser> {
  const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000";
  const response = await fetch(`${apiUrl}/local/auth`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email }),
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? "No se pudo iniciar sesión en modo local");
  }

  const data = (await response.json()) as { idToken: string; email: string };
  writeSession({ email: data.email, idToken: data.idToken });
  return { email: data.email };
}

export function createLocalAuth(): AuthAdapter {
  return {
    async signUp(email: string): Promise<SignUpResult> {
      await authenticateLocal(email);
      return { needsConfirmation: false };
    },

    async confirm(): Promise<void> {
      // En modo local no hay confirmación por código.
    },

    async signIn(email: string): Promise<AuthUser> {
      return authenticateLocal(email);
    },

    async signOut(): Promise<void> {
      writeSession(null);
    },

    async getIdToken(): Promise<string | null> {
      return readSession()?.idToken ?? null;
    },

    async currentUser(): Promise<AuthUser | null> {
      const session = readSession();
      return session ? { email: session.email } : null;
    },

    async requestPasswordReset(): Promise<PasswordResetNextStep> {
      throw new Error(LOCAL_RESET_ERROR);
    },

    async confirmPasswordReset(): Promise<void> {
      throw new Error(LOCAL_RESET_ERROR);
    },
  };
}
