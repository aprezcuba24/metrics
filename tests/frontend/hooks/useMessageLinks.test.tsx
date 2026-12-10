// @vitest-environment jsdom
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useMessageLinks } from "../../../frontend/src/hooks/useMessageLinks";
import * as linksApi from "../../../frontend/src/services/api/links";

vi.mock("../../../frontend/src/services/api/links");

describe("useMessageLinks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("no llama a la API si messageId es null", () => {
    const { result } = renderHook(() => useMessageLinks(null));
    expect(result.current.items).toEqual([]);
    expect(result.current.loading).toBe(false);
    expect(linksApi.listMessageLinks).not.toHaveBeenCalled();
  });

  it("carga los enlaces de un mensaje", async () => {
    vi.mocked(linksApi.listMessageLinks).mockResolvedValue([
      {
        code: "AbCd1234",
        tenantId: "t-1",
        messageId: "m-1",
        channelId: "ch-1",
        goalId: "g-1",
        goalType: "whatsapp_group",
        targetUrl: "https://chat.whatsapp.com/abc",
        active: true,
        kind: "short",
        url: "http://localhost:3000/r/AbCd1234",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    const { result } = renderHook(() => useMessageLinks("m-1"));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.items).toHaveLength(1);
    expect(result.current.error).toBeNull();
  });

  it("expone el error si la carga falla", async () => {
    vi.mocked(linksApi.listMessageLinks).mockRejectedValue(
      new Error("Fallo de red"),
    );

    const { result } = renderHook(() => useMessageLinks("m-1"));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe("Fallo de red");
    expect(result.current.items).toEqual([]);
  });
});
