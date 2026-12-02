import { describe, it, expect } from "vitest";
import {
  assignLanes,
  formatDuration,
  formatHorarios,
  getDiasResumen,
  getHourRange,
  getWeeklyMinutes,
  toMinutes,
} from "./schedule";
import { MateriaByComisionDTO } from "../types/MateriaByComisionDTO";

const materia = (
  horarios: [string, string, string][],
  nombre = "Física II",
): MateriaByComisionDTO => ({
  materiaNombre: nombre,
  comisionNombre: "2K3",
  horarios: horarios.map(([dia, horaDesde, horaHasta]) => ({
    dia,
    horaDesde,
    horaHasta,
  })),
});

describe("toMinutes", () => {
  it("acepta HH:mm y HH:mm:ss", () => {
    expect(toMinutes("08:15")).toBe(495);
    expect(toMinutes("08:15:00")).toBe(495);
  });
});

describe("getHourRange", () => {
  it("recorta de la hora anterior a la primera clase a la posterior a la última", () => {
    const m = materia([
      ["Lunes", "08:30", "10:15"],
      ["Jueves", "14:00", "15:30"],
    ]);
    expect(getHourRange([m])).toEqual({ start: 8, end: 16 });
  });

  it("no deja una grilla de menos de 4 horas", () => {
    const m = materia([["Lunes", "08:00", "09:30"]]);
    expect(getHourRange([m])).toEqual({ start: 8, end: 12 });
  });

  it("estira hacia arriba si no entra antes de la medianoche", () => {
    const m = materia([["Lunes", "22:00", "23:30"]]);
    expect(getHourRange([m])).toEqual({ start: 20, end: 24 });
  });

  it("día completo cubre al menos de 7 a 24", () => {
    const m = materia([["Lunes", "08:00", "10:00"]]);
    expect(getHourRange([m], "completo")).toEqual({ start: 7, end: 24 });
  });

  it("día completo se estira si hay clases antes de las 7", () => {
    const m = materia([["Lunes", "06:30", "08:00"]]);
    expect(getHourRange([m], "completo")).toEqual({ start: 6, end: 24 });
  });

  it("sin materias usa un rango por defecto", () => {
    expect(getHourRange([])).toEqual({ start: 8, end: 22 });
  });
});

describe("resúmenes", () => {
  const m = materia([
    ["Jueves", "08:00", "10:15"],
    ["Lunes", "08:00", "10:15"],
  ]);

  it("suma los minutos semanales", () => {
    expect(getWeeklyMinutes([m])).toBe(270);
    expect(formatDuration(270)).toBe("4 h 30 min");
    expect(formatDuration(120)).toBe("2 h");
    expect(formatDuration(45)).toBe("45 min");
  });

  it("lista los días en orden de la semana", () => {
    expect(getDiasResumen(m)).toBe("Lun · Jue");
  });

  it("formatea los horarios ordenados", () => {
    expect(formatHorarios(m)).toBe("Lun 08:00–10:15 · Jue 08:00–10:15");
  });
});

describe("assignLanes", () => {
  it("deja en un solo carril lo que no se pisa", () => {
    expect(
      assignLanes([
        { start: 480, end: 600 },
        { start: 600, end: 700 },
      ]),
    ).toEqual([
      { lane: 0, lanes: 1 },
      { lane: 0, lanes: 1 },
    ]);
  });

  it("reparte en carriles lo que se pisa, respetando el orden recibido", () => {
    expect(
      assignLanes([
        { start: 540, end: 600 },
        { start: 480, end: 570 },
        { start: 720, end: 780 },
      ]),
    ).toEqual([
      { lane: 1, lanes: 2 },
      { lane: 0, lanes: 2 },
      { lane: 0, lanes: 1 },
    ]);
  });
});
