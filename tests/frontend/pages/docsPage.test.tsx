// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { DocsPage } from "../../../frontend/src/pages/DocsPage";

describe("DocsPage", () => {
  afterEach(() => {
    cleanup();
  });

  it("explica cómo registrar un evento y cómo crear un embudo", () => {
    render(
      <MemoryRouter>
        <DocsPage />
      </MemoryRouter>,
    );

    expect(screen.getByText("4. Registrar un evento")).toBeTruthy();
    expect(
      screen.getByText(/Quiero contar cuántas veces se comparte cada producto/),
    ).toBeTruthy();
    expect(screen.getByText("explain_event")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Copiar prompt de evento" }),
    ).toBeTruthy();

    expect(screen.getByText("5. Crear un embudo")).toBeTruthy();
    expect(
      screen.getByText(/Crea un embudo llamado «Registro»/),
    ).toBeTruthy();
    expect(screen.getByText("create_funnel")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Copiar prompt de embudo" }),
    ).toBeTruthy();
  });
});
