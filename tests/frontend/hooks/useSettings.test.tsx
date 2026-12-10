// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSettings } from "../../../frontend/src/hooks/useSettings";
import * as settingsApi from "../../../frontend/src/services/api/settings";

vi.mock("../../../frontend/src/services/api/settings");

const baseSettings = {
  tenantId: "t-1",
  name: "Org",
  ownerEmail: "org@ejemplo.com",
  publicKey: "pk_123",
  allowedOrigins: [],
  createdAt: "2026-01-01T00:00:00.000Z",
};

describe("useSettings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("carga la configuración y permite guardar allowedOrigins", async () => {
    vi.mocked(settingsApi.getSettings).mockResolvedValue(baseSettings);
    vi.mocked(settingsApi.updateSettings).mockResolvedValue({
      ...baseSettings,
      allowedOrigins: ["https://miapp.com"],
    });

    const { result } = renderHook(() => useSettings());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.settings?.publicKey).toBe("pk_123");

    let saved = false;
    await act(async () => {
      saved = await result.current.saveAllowedOrigins(["https://miapp.com"]);
    });

    expect(saved).toBe(true);
    expect(result.current.settings?.allowedOrigins).toEqual(["https://miapp.com"]);
    expect(result.current.error).toBeNull();
  });
});
