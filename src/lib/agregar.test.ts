import { describe, it, expect } from "vitest";
import {
  coincideComision,
  describeEstado,
  esComision,
  getAnioPredominante,
  getAniosDisponibles,
  getEstadoResultado,
  normalizeText,
  sortComisiones,
} from "./agregar";
import { MateriaByComisionDTO } from "../types/MateriaByComisionDTO";

const m = (
  materiaNombre: string,
  comisionNombre: string,
  horarios: [string, string, string][],
): MateriaByComisionDTO => ({
  materiaNombre,
  comisionNombre,
  horarios: horarios.map(([dia, horaDesde, horaHasta]) => ({
    dia,
    horaDesde,
    horaHasta,
  })),
});

describe("esComision", () => {
  it.each(["3K1", "3k1", "1K10", " 2K3 "])("%s es una comisión", (q) => {
    expect(esComision(q)).toBe(true);
  });
  it.each(["física", "3K", "K31", "3KK1", "31K1", ""])(
    "%s no es una comisión",
    (q) => {
      expect(esComision(q)).toBe(false);
    },
  );
});

describe("coincideComision", () => {
  it("ignora mayúsculas y ceros a la izquierda del número", () => {
    expect(coincideComision("3k1", "3K01")).toBe(true);
    expect(coincideComision("2K10", "2k10")).toBe(true);
  });
  it("no confunde comisiones distintas", () => {
    expect(coincideComision("3k1", "3K10")).toBe(false);
    expect(coincideComision("3k1", "2K01")).toBe(false);
    expect(coincideComision("2b60", "2B-60")).toBe(false);
  });
});

describe("normalizeText", () => {
  it("ignora tildes y mayúsculas", () => {
    expect(normalizeText("  Física II ")).toBe("fisica ii");
  });
});

describe("años y comisiones", () => {
  const comisiones = [
    { id: 1, nombre: "10K1" },
    { id: 2, nombre: "2K1" },
    { id: 3, nombre: "ELEC" },
    { id: 4, nombre: "1K2" },
    { id: 5, nombre: "1K1" },
  ];

  it("ordena por año numérico y después por nombre", () => {
    expect(sortComisiones(comisiones).map((c) => c.nombre)).toEqual([
      "1K1",
      "1K2",
      "2K1",
      "10K1",
      "ELEC",
    ]);
  });

  it("arma los chips de año, con las que no tienen año al final", () => {
    expect(getAniosDisponibles(comisiones)).toEqual([1, 2, null]);
  });

  it("elige el año que más se repite en el horario", () => {
    expect(
      getAnioPredominante([
        m("A", "2K1", []),
        m("B", "3K1", []),
        m("C", "3K2", []),
      ]),
    ).toBe(3);
    expect(getAnioPredominante([])).toBeNull();
  });
});

describe("getEstadoResultado", () => {
  const am2 = m("Análisis Matemático II", "2K3", [["Lunes", "08:00", "10:15"]]);

  it("marca como agregada la misma materia y comisión", () => {
    expect(getEstadoResultado(am2, [am2]).kind).toBe("agregada");
  });

  it("detecta la misma materia en otra comisión", () => {
    const otra = { ...am2, comisionNombre: "2K1" };
    expect(getEstadoResultado(otra, [am2])).toEqual({
      kind: "otra-comision",
      comision: "2K3",
    });
  });

  it("calcula el choque antes de agregar, con minutos y materia", () => {
    const cd = m("Comunicación de Datos", "3K1", [["Lunes", "08:45", "11:00"]]);
    const estado = getEstadoResultado(cd, [am2]);
    expect(estado).toEqual({
      kind: "choca",
      con: "Análisis Matemático II",
      minutos: 90,
      conMarcada: false,
    });
    expect(describeEstado(estado)).toBe(
      "Choca 1 h 30 min con Análisis Matemático II",
    );
  });

  it("tolera hasta 45 minutos", () => {
    const cd = m("Comunicación de Datos", "3K1", [["Lunes", "09:30", "11:00"]]);
    expect(getEstadoResultado(cd, [am2]).kind).toBe("entra");
  });

  it("también choca contra otra marcada en el panel", () => {
    const a = m("A", "3K1", [["Martes", "08:00", "10:00"]]);
    const b = m("B", "3K1", [["Martes", "08:30", "10:00"]]);
    const estado = getEstadoResultado(b, [], [a, b]);
    expect(estado).toMatchObject({ kind: "choca", con: "A", conMarcada: true });
  });
});
