// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useApiKeys } from "../../../frontend/src/hooks/useApiKeys";
import * as apiKeysApi from "../../../frontend/src/services/api/apiKeys";

vi.mock("../../../frontend/src/services/api/apiKeys");

describe("useApiKeys", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("carga la lista, crea con secreto y revoca", async () => {
    vi.mocked(apiKeysApi.listApiKeys).mockResolvedValue([
      {
        id: "k-1",
        name: "Antigua",
        prefix: "mk_oldkey01",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ]);
    vi.mocked(apiKeysApi.createApiKey).mockResolvedValue({
      id: "k-2",
      name: "Cursor",
      prefix: "mk_abcdef12",
      createdAt: "2026-01-02T00:00:00.000Z",
      secret: "mk_abcdef12secreto",
    });
    vi.mocked(apiKeysApi.revokeApiKey).mockResolvedValue();

    const { result } = renderHook(() => useApiKeys());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.keys).toHaveLength(1);

    let created = false;
    await act(async () => {
      created = await result.current.create("Cursor");
    });
    expect(created).toBe(true);
    expect(result.current.createdSecret?.secret).toBe("mk_abcdef12secreto");
    expect(result.current.keys[0]?.id).toBe("k-2");

    let revoked = false;
    await act(async () => {
      revoked = await result.current.revoke("k-2");
    });
    expect(revoked).toBe(true);
    expect(result.current.keys.every((k) => k.id !== "k-2")).toBe(true);
    expect(result.current.createdSecret).toBeNull();
  });
});
