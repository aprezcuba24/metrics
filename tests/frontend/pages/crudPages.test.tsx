// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChannelsPage } from "../../../frontend/src/pages/ChannelsPage";
import { GoalsPage } from "../../../frontend/src/pages/GoalsPage";
import { MessagesPage } from "../../../frontend/src/pages/MessagesPage";
import * as channelsApi from "../../../frontend/src/services/api/channels";
import * as goalsApi from "../../../frontend/src/services/api/goals";
import * as messagesApi from "../../../frontend/src/services/api/messages";

vi.mock("../../../frontend/src/services/api/channels");
vi.mock("../../../frontend/src/services/api/goals");
vi.mock("../../../frontend/src/services/api/messages");

describe("páginas CRUD", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(channelsApi.listChannels).mockResolvedValue([]);
    vi.mocked(goalsApi.listGoals).mockResolvedValue([]);
    vi.mocked(messagesApi.listMessages).mockResolvedValue([]);
  });

  it("abre el modal de crear canal sin errores", async () => {
    render(<ChannelsPage />);
    await waitFor(() =>
      expect(screen.getByText("Todavía no hay canales")).toBeTruthy(),
    );
    fireEvent.click(screen.getAllByRole("button", { name: /Nuevo canal/i })[0]);
    expect(screen.getByLabelText("Nombre")).toBeTruthy();
    expect(screen.getByLabelText("Tamaño de audiencia")).toBeTruthy();
  });

  it("abre el modal de crear objetivo sin errores", async () => {
    render(
      <MemoryRouter>
        <GoalsPage />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByText("Todavía no hay objetivos")).toBeTruthy(),
    );
    fireEvent.click(
      screen.getAllByRole("button", { name: /Nuevo objetivo/i })[0],
    );
    expect(screen.getByLabelText("Nombre")).toBeTruthy();
    expect(screen.getByLabelText("URL de destino")).toBeTruthy();
  });

  it("abre el modal de crear mensaje sin errores", async () => {
    render(<MessagesPage />);
    await waitFor(() =>
      expect(screen.getByText("Todavía no hay mensajes")).toBeTruthy(),
    );
    fireEvent.click(
      screen.getAllByRole("button", { name: /Nuevo mensaje/i })[0],
    );
    expect(screen.getByLabelText("Título")).toBeTruthy();
    expect(screen.getByLabelText("Texto")).toBeTruthy();
  });
});
