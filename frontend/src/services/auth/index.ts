import { createCognitoAuth } from "./cognitoAuth";
import { createLocalAuth } from "./localAuth";
import type { AuthAdapter } from "./types";

export type {
  AuthAdapter,
  AuthUser,
  PasswordResetNextStep,
  SignUpResult,
} from "./types";

let adapterInstance: AuthAdapter | null = null;

export function getAuthAdapter(): AuthAdapter {
  if (!adapterInstance) {
    const mode = import.meta.env.VITE_AUTH_MODE ?? "cognito";
    adapterInstance =
      mode === "local" ? createLocalAuth() : createCognitoAuth();
  }
  return adapterInstance;
}
