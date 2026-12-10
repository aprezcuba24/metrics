export interface AuthUser {
  email: string;
}

export interface SignUpResult {
  needsConfirmation: boolean;
}

export interface AuthAdapter {
  signUp(email: string, password: string): Promise<SignUpResult>;
  confirm(email: string, code: string): Promise<void>;
  signIn(email: string, password: string): Promise<AuthUser>;
  signOut(): Promise<void>;
  getIdToken(): Promise<string | null>;
  currentUser(): Promise<AuthUser | null>;
}
