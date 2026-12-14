// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createLocalAuth } from "../../../frontend/src/services/auth/localAuth";

describe("createLocalAuth password reset", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("rechaza requestPasswordReset sin llamar a fetch", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const auth = createLocalAuth();

    await expect(auth.requestPasswordReset("ana@ejemplo.com")).rejects.toThrow(
      "En modo local no hay contraseña que recuperar.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rechaza confirmPasswordReset sin llamar a fetch", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const auth = createLocalAuth();

    await expect(
      auth.confirmPasswordReset("ana@ejemplo.com", "123456", "NuevaClave1!"),
    ).rejects.toThrow("En modo local no hay contraseña que recuperar.");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
