// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import Navbar from "./Navbar";

const renderAt = (path: string) => {
  const router = createMemoryRouter(
    [{ path: "*", element: <Navbar rightContent={<button>acción</button>} /> }],
    { initialEntries: [path] },
  );
  return render(<RouterProvider router={router} />);
};

const horarios = () => screen.getByRole("link", { name: "Horarios" });

describe("Navbar: navegación entre secciones", () => {
  it("ya no ofrece la sección de consultas", () => {
    renderAt("/");
    expect(horarios()).toBeInTheDocument();
    expect(screen.queryByLabelText("Consultas")).not.toBeInTheDocument();
  });

  it("marca Horarios como activo en la raíz", () => {
    renderAt("/");
    expect(horarios()).toHaveAttribute("aria-current", "page");
  });

  it("el logo lleva al inicio", () => {
    renderAt("/");
    expect(screen.getByRole("link", { name: "Inicio" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("sigue renderizando el contenido de la derecha", () => {
    renderAt("/");
    expect(screen.getByRole("button", { name: "acción" })).toBeInTheDocument();
  });

});
