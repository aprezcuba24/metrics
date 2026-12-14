import { Amplify } from "aws-amplify";
import {
  confirmResetPassword,
  confirmSignUp,
  fetchAuthSession,
  getCurrentUser,
  resetPassword,
  signIn as amplifySignIn,
  signOut as amplifySignOut,
  signUp as amplifySignUp,
} from "aws-amplify/auth";
import type {
  AuthAdapter,
  AuthUser,
  PasswordResetNextStep,
  SignUpResult,
} from "./types";

let configured = false;

function ensureConfigured(): void {
  if (configured) return;
  Amplify.configure({
    Auth: {
      Cognito: {
        userPoolId: import.meta.env.VITE_USER_POOL_ID ?? "",
        userPoolClientId: import.meta.env.VITE_USER_POOL_CLIENT_ID ?? "",
      },
    },
  });
  configured = true;
}

export function createCognitoAuth(): AuthAdapter {
  ensureConfigured();

  return {
    async signUp(email: string, password: string): Promise<SignUpResult> {
      const result = await amplifySignUp({
        username: email,
        password,
        options: { userAttributes: { email } },
      });
      return { needsConfirmation: !result.isSignUpComplete };
    },

    async confirm(email: string, code: string): Promise<void> {
      await confirmSignUp({ username: email, confirmationCode: code });
    },

    async signIn(email: string, password: string): Promise<AuthUser> {
      await amplifySignIn({ username: email, password });
      return { email };
    },

    async signOut(): Promise<void> {
      await amplifySignOut();
    },

    async getIdToken(): Promise<string | null> {
      try {
        const session = await fetchAuthSession();
        return session.tokens?.idToken?.toString() ?? null;
      } catch {
        return null;
      }
    },

    async currentUser(): Promise<AuthUser | null> {
      try {
        const user = await getCurrentUser();
        return { email: user.signInDetails?.loginId ?? user.username };
      } catch {
        return null;
      }
    },

    async requestPasswordReset(email: string): Promise<PasswordResetNextStep> {
      try {
        const result = await resetPassword({ username: email });
        return result.nextStep.resetPasswordStep ===
          "CONFIRM_RESET_PASSWORD_WITH_CODE"
          ? "confirm"
          : "done";
      } catch (err) {
        if (
          err instanceof Error &&
          err.name === "UserNotFoundException"
        ) {
          return "confirm";
        }
        throw err;
      }
    },

    async confirmPasswordReset(
      email: string,
      code: string,
      newPassword: string,
    ): Promise<void> {
      await confirmResetPassword({
        username: email,
        confirmationCode: code,
        newPassword,
      });
    },
  };
}
