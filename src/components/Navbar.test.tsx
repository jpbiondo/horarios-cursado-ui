// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import Navbar from "./Navbar";
import { CONSULTAS_HABILITADO } from "@/constants";

const renderAt = (path: string) => {
  const router = createMemoryRouter(
    [{ path: "*", element: <Navbar rightContent={<button>acción</button>} /> }],
    { initialEntries: [path] },
  );
  return render(<RouterProvider router={router} />);
};

const horarios = () => screen.getByRole("link", { name: "Horarios" });
// Deshabilitado deja de ser un link, así que se lo busca por nombre accesible.
const consultas = () => screen.getByLabelText("Consultas");
const consultasLink = () => screen.queryByRole("link", { name: "Consultas" });

describe("Navbar: navegación entre secciones", () => {
  it("muestra ambas secciones desde cualquier ruta", () => {
    renderAt("/");
    expect(horarios()).toBeInTheDocument();
    expect(consultas()).toBeInTheDocument();
  });

  it("marca Horarios como activo en la raíz", () => {
    renderAt("/");
    expect(horarios()).toHaveAttribute("aria-current", "page");
  });

  it("permite volver al inicio desde consultas", () => {
    renderAt("/consultas");
    expect(screen.getByRole("link", { name: "Inicio" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("sigue renderizando el contenido de la derecha", () => {
    renderAt("/");
    expect(screen.getByRole("button", { name: "acción" })).toBeInTheDocument();
  });

  describe.runIf(!CONSULTAS_HABILITADO)("con consultas deshabilitado", () => {
    it("muestra el ítem pero no navega", () => {
      renderAt("/");
      expect(consultas()).toHaveAttribute("aria-disabled", "true");
      expect(consultasLink()).not.toBeInTheDocument();
    });

    // La ruta sigue viva para no romper los links ya compartidos, pero el ítem
    // no se enciende: no es un destino al que se pueda volver desde la navbar.
    it("no se marca activo al llegar por un link compartido", () => {
      renderAt("/consultas/materia/Análisis%20Matemático%20I");
      expect(consultas()).not.toHaveAttribute("aria-current");
    });
  });

  describe.skipIf(!CONSULTAS_HABILITADO)("con consultas habilitado", () => {
    it("marca Consultas como activo en /consultas", () => {
      renderAt("/consultas");
      expect(consultas()).toHaveAttribute("aria-current", "page");
      expect(horarios()).not.toHaveAttribute("aria-current");
    });

    it("mantiene Consultas activo en una consulta compartida por link", () => {
      renderAt("/consultas/materia/Análisis%20Matemático%20I");
      expect(consultas()).toHaveAttribute("aria-current", "page");
      // "/" no debe activarse en rutas anidadas: por eso lleva `end`.
      expect(horarios()).not.toHaveAttribute("aria-current");
    });
  });
});
