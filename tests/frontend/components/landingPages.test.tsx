// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LandingPagesCard } from "../../../frontend/src/components/metrics/LandingPagesCard";
import { TopPagesCard } from "../../../frontend/src/components/metrics/TopPagesCard";
import * as statsApi from "../../../frontend/src/services/api/stats";

vi.mock("../../../frontend/src/services/api/stats", () => ({
  getPagesStats: vi.fn(),
}));

afterEach(cleanup);

describe("LandingPagesCard", () => {
  const pages = [
    { value: "/a", count: 5 },
    { value: "/b", count: 3 },
  ];
  const pagesByChannel = [
    {
      channelId: "c1",
      channelName: "Grupo A",
      channelNetwork: "whatsapp" as const,
      total: 5,
      items: [{ value: "/a", count: 5 }],
    },
    {
      channelId: "c2",
      channelName: "Grupo B",
      channelNetwork: "telegram" as const,
      total: 3,
      items: [{ value: "/b", count: 3 }],
    },
  ];

  it("no se muestra si no hay datos de página", () => {
    const { container } = render(
      <LandingPagesCard pages={[]} pagesByChannel={[]} />,
    );
    expect(container.childElementCount).toBe(0);
  });

  it("cambiar de canal en el selector cambia la lista", () => {
    render(<LandingPagesCard pages={pages} pagesByChannel={pagesByChannel} />);
    expect(screen.getByText("/a")).toBeTruthy();
    expect(screen.getByText("/b")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Canal"), { target: { value: "c2" } });
    expect(screen.queryByText("/a")).toBeNull();
    expect(screen.getByText("/b")).toBeTruthy();
  });
});

describe("TopPagesCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(statsApi.getPagesStats).mockResolvedValue({
      days: 30,
      totalEntries: 10,
      pages: [{ path: "/producto/arroz-1kg", entries: 10, viaMessage: 4 }],
    });
  });

  it("muestra el ranking y vuelve a pedir los datos al cambiar el periodo", async () => {
    render(<TopPagesCard />);
    await waitFor(() =>
      expect(screen.getByText("/producto/arroz-1kg")).toBeTruthy(),
    );
    expect(screen.getByText("4 desde mensajes")).toBeTruthy();
    expect(statsApi.getPagesStats).toHaveBeenCalledWith(30);

    fireEvent.change(screen.getByLabelText("Periodo"), { target: { value: "7" } });
    await waitFor(() => expect(statsApi.getPagesStats).toHaveBeenCalledWith(7));
  });
});
