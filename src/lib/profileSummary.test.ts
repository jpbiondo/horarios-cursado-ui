import { describe, it, expect } from "vitest";
import {
  getDiasRango,
  getProfileMiniatura,
  getProfileResumen,
} from "./profileSummary";
import type { MateriaByComisionDTO } from "@/types/MateriaByComisionDTO";

const materia = (
  horarios: [string, string, string][],
): MateriaByComisionDTO => ({
  materiaNombre: "M",
  comisionNombre: "1K1",
  horarios: horarios.map(([dia, horaDesde, horaHasta]) => ({
    dia,
    horaDesde,
    horaHasta,
  })),
});

describe("getDiasRango", () => {
  it("dice de qué día a qué día", () => {
    expect(
      getDiasRango([materia([["Lunes", "08:00", "10:00"], ["Viernes", "08:00", "09:00"]])]),
    ).toBe("lun a vie");
  });
  it("un solo día", () => {
    expect(getDiasRango([materia([["Miércoles", "08:00", "10:00"]])])).toBe(
      "solo mié",
    );
  });
  it("el sábado se dice aparte", () => {
    expect(
      getDiasRango([materia([["Lunes", "08:00", "10:00"], ["Sábado", "08:00", "12:00"]])]),
    ).toBe("incluye sábado");
  });
});

describe("getProfileResumen", () => {
  it("sin materias", () => {
    expect(getProfileResumen([])).toBe("Sin materias");
  });
  it("materias, horas y días", () => {
    expect(
      getProfileResumen([
        materia([["Lunes", "08:00", "10:00"]]),
        materia([["Jueves", "10:00", "11:30"]]),
      ]),
    ).toBe("2 materias · 3 h 30 min · lun a jue");
  });
});

describe("getProfileMiniatura", () => {
  it("ubica cada clase en su día, en porcentajes del rango del perfil", () => {
    const cols = getProfileMiniatura([
      materia([["Lunes", "08:00", "10:00"], ["Martes", "10:00", "12:00"]]),
    ]);
    expect(cols).toHaveLength(6);
    expect(cols[0]).toEqual([{ top: 0, height: 50 }]);
    expect(cols[1]).toEqual([{ top: 50, height: 50 }]);
    expect(cols[5]).toEqual([]);
  });
});
