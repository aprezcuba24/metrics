// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { type CrudService, useCrud } from "../../../frontend/src/hooks/useCrud";

interface Item {
  id: string;
  name: string;
}

describe("useCrud", () => {
  it("carga, crea, actualiza y elimina elementos", async () => {
    const service: CrudService<Item, { name: string }> = {
      list: vi.fn().mockResolvedValue([{ id: "1", name: "Uno" }]),
      create: vi.fn().mockResolvedValue({ id: "2", name: "Dos" }),
      update: vi.fn().mockResolvedValue({ id: "1", name: "Uno editado" }),
      remove: vi.fn().mockResolvedValue(undefined),
    };

    const { result } = renderHook(() => useCrud(service));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.items).toEqual([{ id: "1", name: "Uno" }]);

    await act(async () => {
      await result.current.create({ name: "Dos" });
    });
    expect(result.current.items).toHaveLength(2);

    await act(async () => {
      await result.current.update("1", { name: "Uno editado" });
    });
    expect(result.current.items[0].name).toBe("Uno editado");

    await act(async () => {
      await result.current.remove("2");
    });
    expect(result.current.items).toEqual([{ id: "1", name: "Uno editado" }]);
  });
});
