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
      totalEntries: 20,
      sites: [
        {
          siteKey: "goal:web",
          name: "Tienda web",
          entries: 10,
          pages: [
            {
              path: "/producto?id=5&color=rojo",
              pathname: "/producto",
              params: [
                { key: "id", value: "5" },
                { key: "color", value: "rojo" },
              ],
              entries: 10,
              viaMessage: 4,
              direct: 6,
              google: 0,
              ai: 0,
              referral: 0,
            },
          ],
        },
        {
          siteKey: "goal:app",
          name: "App nativa",
          entries: 10,
          pages: [
            {
              path: "/",
              pathname: "/",
              params: [],
              entries: 10,
              viaMessage: 2,
              direct: 5,
              google: 3,
              ai: 0,
              referral: 0,
            },
          ],
        },
      ],
    });
  });

  it("muestra el ranking del sitio por defecto y vuelve a pedir los datos al cambiar el periodo", async () => {
    render(<TopPagesCard />);
    await waitFor(() => expect(screen.getByText("/producto")).toBeTruthy());
    expect(screen.getByText("id=5")).toBeTruthy();
    expect(screen.getByText("color=rojo")).toBeTruthy();
    expect(screen.getByText(/Mensaje 40\s*%/)).toBeTruthy();
    expect(screen.getByText(/Directo 60\s*%/)).toBeTruthy();
    expect(screen.queryByText(/Google orgánico/)).toBeNull();
    expect(screen.queryByText(/IA /)).toBeNull();
    expect(screen.queryByText(/Otro sitio/)).toBeNull();
    expect(statsApi.getPagesStats).toHaveBeenCalledWith(30);

    const siteSelect = screen.getByLabelText("Sitio") as HTMLSelectElement;
    expect(siteSelect.value).toBe("goal:web");

    fireEvent.change(screen.getByLabelText("Periodo"), { target: { value: "7" } });
    await waitFor(() => expect(statsApi.getPagesStats).toHaveBeenCalledWith(7));
  });

  it("cambiar de sitio muestra otra lista y fuentes opcionales", async () => {
    render(<TopPagesCard />);
    await waitFor(() => expect(screen.getByText("/producto")).toBeTruthy());

    fireEvent.change(screen.getByLabelText("Sitio"), {
      target: { value: "goal:app" },
    });
    expect(screen.getByText("/")).toBeTruthy();
    expect(screen.queryByText("/producto")).toBeNull();
    expect(screen.getByText(/Google orgánico 30\s*%/)).toBeTruthy();
    expect(screen.queryByText(/IA /)).toBeNull();
  });
});
