// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../../../frontend/src/hooks/useAuth";
import { ForgotPasswordPage } from "../../../frontend/src/pages/ForgotPasswordPage";
import { LoginPage } from "../../../frontend/src/pages/LoginPage";
import { ResetPasswordPage } from "../../../frontend/src/pages/ResetPasswordPage";
import type { AuthAdapter } from "../../../frontend/src/services/auth";
import { createLocalAuth } from "../../../frontend/src/services/auth/localAuth";

function createMockAdapter(
  overrides: Partial<AuthAdapter> = {},
): AuthAdapter {
  return {
    signUp: vi.fn(async () => ({ needsConfirmation: false })),
    confirm: vi.fn(async () => {}),
    signIn: vi.fn(async (email: string) => ({ email })),
    signOut: vi.fn(async () => {}),
    getIdToken: vi.fn(async () => null),
    currentUser: vi.fn(async () => null),
    requestPasswordReset: vi.fn(async () => "confirm" as const),
    confirmPasswordReset: vi.fn(async () => {}),
    ...overrides,
  };
}

function renderAuthApp(
  initialPath: string,
  adapter: AuthAdapter,
  initialEntries?: string[],
) {
  const entries = initialEntries ?? [initialPath];
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <AuthProvider adapter={adapter}>
        <MemoryRouter initialEntries={entries}>{children}</MemoryRouter>
      </AuthProvider>
    );
  }

  return render(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
    </Routes>,
    { wrapper: Wrapper },
  );
}

describe("páginas de recuperar contraseña", () => {
  afterEach(() => {
    cleanup();
  });

  it("muestra el enlace al flujo desde el login", async () => {
    renderAuthApp("/login", createMockAdapter());
    await waitFor(() =>
      expect(screen.getByText("Iniciar sesión")).toBeTruthy(),
    );
    const link = screen.getByRole("link", {
      name: /¿Olvidaste tu contraseña\?/i,
    });
    expect(link.getAttribute("href")).toBe("/forgot-password");
  });

  it("navega a restablecer tras solicitar el código", async () => {
    const adapter = createMockAdapter({
      requestPasswordReset: vi.fn(async () => "confirm" as const),
    });
    renderAuthApp("/forgot-password", adapter);

    fireEvent.change(screen.getByLabelText("Correo electrónico"), {
      target: { value: "ana@ejemplo.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Enviar código/i }));

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Restablecer contraseña/i }),
      ).toBeTruthy(),
    );
    expect(adapter.requestPasswordReset).toHaveBeenCalledWith(
      "ana@ejemplo.com",
    );
    expect(
      (screen.getByLabelText("Correo electrónico") as HTMLInputElement).value,
    ).toBe("ana@ejemplo.com");
  });

  it("muestra el error de modo local al solicitar el código", async () => {
    renderAuthApp("/forgot-password", createLocalAuth());

    fireEvent.change(screen.getByLabelText("Correo electrónico"), {
      target: { value: "ana@ejemplo.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Enviar código/i }));

    await waitFor(() =>
      expect(
        screen.getByText("En modo local no hay contraseña que recuperar."),
      ).toBeTruthy(),
    );
  });

  it("valida que las contraseñas coincidan antes de llamar al adaptador", async () => {
    const adapter = createMockAdapter();
    renderAuthApp("/reset-password", adapter, [
      { pathname: "/reset-password", state: { email: "ana@ejemplo.com" } } as never,
    ]);

    fireEvent.change(screen.getByLabelText("Código de verificación"), {
      target: { value: "123456" },
    });
    fireEvent.change(screen.getByLabelText("Nueva contraseña"), {
      target: { value: "NuevaClave1!" },
    });
    fireEvent.change(screen.getByLabelText("Repetir contraseña"), {
      target: { value: "OtraClave1!" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Restablecer contraseña/i }),
    );

    expect(screen.getByText("Las contraseñas no coinciden")).toBeTruthy();
    expect(adapter.confirmPasswordReset).not.toHaveBeenCalled();
  });

  it("muestra el error de modo local al confirmar el reset", async () => {
    renderAuthApp("/reset-password", createLocalAuth(), [
      { pathname: "/reset-password", state: { email: "ana@ejemplo.com" } } as never,
    ]);

    fireEvent.change(screen.getByLabelText("Código de verificación"), {
      target: { value: "123456" },
    });
    fireEvent.change(screen.getByLabelText("Nueva contraseña"), {
      target: { value: "NuevaClave1!" },
    });
    fireEvent.change(screen.getByLabelText("Repetir contraseña"), {
      target: { value: "NuevaClave1!" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Restablecer contraseña/i }),
    );

    await waitFor(() =>
      expect(
        screen.getByText("En modo local no hay contraseña que recuperar."),
      ).toBeTruthy(),
    );
  });
});
