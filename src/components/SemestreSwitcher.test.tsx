// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import SemestreSwitcher from "./SemestreSwitcher";
import { ANUAL_SEMESTRE_ID, SEMESTRES_SELECCIONABLES } from "@/constants";

// Las etiquetas salen de la constante y no se copian acá: son texto de
// producto y cambian sin que cambie el comportamiento del control.
const [PRIMERO, SEGUNDO] = SEMESTRES_SELECCIONABLES;

const renderSwitcher = (
  activeSemestreId: number,
  onSelectSemestre = vi.fn(),
) => {
  render(
    <SemestreSwitcher
      activeSemestreId={activeSemestreId}
      onSelectSemestre={onSelectSemestre}
    />,
  );
  return onSelectSemestre;
};

// El nombre accesible viene del aria-label (la etiqueta larga), no del texto
// corto que se muestra en mobile.
const opcion = (label: string) => screen.getByRole("radio", { name: label });

describe("SemestreSwitcher", () => {
  it("muestra ambos semestres a la vez, sin desplegable", () => {
    renderSwitcher(PRIMERO.id);
    expect(screen.getAllByRole("radio")).toHaveLength(2);
    expect(opcion(PRIMERO.label)).toBeInTheDocument();
    expect(opcion(SEGUNDO.label)).toBeInTheDocument();
  });

  // Las anuales no son un semestre: se incluyen en la búsqueda de cualquiera,
  // así que no se eligen desde acá.
  it("no ofrece el semestre anual", () => {
    renderSwitcher(PRIMERO.id);
    expect(
      SEMESTRES_SELECCIONABLES.some((s) => s.id === ANUAL_SEMESTRE_ID),
    ).toBe(false);
    expect(
      screen.queryByRole("radio", { name: "Anual" }),
    ).not.toBeInTheDocument();
  });

  it("expone la etiqueta corta y la larga para cada breakpoint", () => {
    renderSwitcher(PRIMERO.id);
    expect(opcion(PRIMERO.label)).toHaveTextContent(PRIMERO.short);
    expect(opcion(PRIMERO.label)).toHaveTextContent(PRIMERO.label);
  });

  it("marca el semestre activo con aria-checked", () => {
    renderSwitcher(SEGUNDO.id);
    expect(opcion(PRIMERO.label)).toHaveAttribute("aria-checked", "false");
    expect(opcion(SEGUNDO.label)).toHaveAttribute("aria-checked", "true");
  });

  it("cambia de semestre con un solo click", () => {
    const onSelect = renderSwitcher(PRIMERO.id);
    fireEvent.click(opcion(SEGUNDO.label));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(SEGUNDO.id);
  });

  it("no deselecciona al volver a clickear el activo", () => {
    const onSelect = renderSwitcher(PRIMERO.id);
    fireEvent.click(opcion(PRIMERO.label));
    // Radix emite "" al deseleccionar; siempre debe quedar un semestre activo.
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("cae al primero si el semestre guardado ya no es elegible", () => {
    renderSwitcher(99);
    expect(opcion(PRIMERO.label)).toHaveAttribute("aria-checked", "true");
  });

  // El id del anual pudo quedar guardado por una versión anterior.
  it("cae al primero si el guardado es el anual", () => {
    renderSwitcher(ANUAL_SEMESTRE_ID);
    expect(opcion(PRIMERO.label)).toHaveAttribute("aria-checked", "true");
  });
});
