// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "../../../frontend/src/hooks/useAuth";
import type { AuthAdapter } from "../../../frontend/src/services/auth";

function createMockAdapter(): AuthAdapter {
  let current: { email: string } | null = null;
  return {
    signUp: vi.fn(async (email: string) => {
      current = { email };
      return { needsConfirmation: false };
    }),
    confirm: vi.fn(async () => {}),
    signIn: vi.fn(async (email: string) => {
      current = { email };
      return current;
    }),
    signOut: vi.fn(async () => {
      current = null;
    }),
    getIdToken: vi.fn(async () => (current ? "fake-token" : null)),
    currentUser: vi.fn(async () => current),
    requestPasswordReset: vi.fn(async () => "confirm" as const),
    confirmPasswordReset: vi.fn(async () => {}),
  };
}

describe("useAuth", () => {
  it("inicia sesión y cierra sesión actualizando el estado del usuario", async () => {
    const adapter = createMockAdapter();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthProvider adapter={adapter}>{children}</AuthProvider>
    );

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toBeNull();

    await act(async () => {
      await result.current.signIn("ana@ejemplo.com", "secreto");
    });
    expect(result.current.user).toEqual({ email: "ana@ejemplo.com" });

    await act(async () => {
      await result.current.signOut();
    });
    expect(result.current.user).toBeNull();
  });

  it("delega recuperar contraseña sin cambiar el usuario", async () => {
    const adapter = createMockAdapter();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthProvider adapter={adapter}>{children}</AuthProvider>
    );

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let nextStep: "confirm" | "done" | undefined;
    await act(async () => {
      nextStep = await result.current.requestPasswordReset("ana@ejemplo.com");
    });
    expect(nextStep).toBe("confirm");
    expect(adapter.requestPasswordReset).toHaveBeenCalledWith(
      "ana@ejemplo.com",
    );
    expect(result.current.user).toBeNull();

    await act(async () => {
      await result.current.confirmPasswordReset(
        "ana@ejemplo.com",
        "123456",
        "NuevaClave1!",
      );
    });
    expect(adapter.confirmPasswordReset).toHaveBeenCalledWith(
      "ana@ejemplo.com",
      "123456",
      "NuevaClave1!",
    );
    expect(result.current.user).toBeNull();
  });
});
