import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  getAuthAdapter,
  type AuthAdapter,
  type AuthUser,
  type SignUpResult,
} from "../services/auth";

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  signUp(email: string, password: string): Promise<SignUpResult>;
  confirm(email: string, code: string): Promise<void>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
  adapter?: AuthAdapter;
}

export function AuthProvider({ children, adapter }: AuthProviderProps) {
  const auth = adapter ?? getAuthAdapter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    auth
      .currentUser()
      .then((current) => {
        if (active) setUser(current);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [auth]);

  const signUp = useCallback(
    async (email: string, password: string): Promise<SignUpResult> => {
      const result = await auth.signUp(email, password);
      if (!result.needsConfirmation) {
        setUser(await auth.currentUser());
      }
      return result;
    },
    [auth],
  );

  const confirm = useCallback(
    async (email: string, code: string): Promise<void> => {
      await auth.confirm(email, code);
    },
    [auth],
  );

  const signIn = useCallback(
    async (email: string, password: string): Promise<void> => {
      const signedIn = await auth.signIn(email, password);
      setUser(signedIn);
    },
    [auth],
  );

  const signOut = useCallback(async (): Promise<void> => {
    await auth.signOut();
    setUser(null);
  }, [auth]);

  return (
    <AuthContext.Provider
      value={{ user, loading, signUp, confirm, signIn, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth debe usarse dentro de AuthProvider");
  }
  return ctx;
}
