import { describe, it, expect } from "vitest";
import {
  assignLanes,
  buildDayAgenda,
  formatHorasDia,
  formatMinutes,
  getDayMinutes,
  getDefaultDayIndex,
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

const evento = (
  day: string,
  startHour: string,
  endHour: string,
  materiaNombre = "Física II",
): CalendarEvent => ({
  title: materiaNombre,
  desc: `${materiaNombre} 2K3`,
  startHour,
  endHour,
  day,
  color: "blue",
  comisionNombre: "2K3",
  materiaNombre,
  shortTitle: materiaNombre,
});

describe("getDefaultDayIndex", () => {
  it("elige hoy", () => {
    // 2 de diciembre de 2026 es miércoles.
    expect(getDefaultDayIndex(new Date(2026, 11, 2))).toBe(2);
    expect(getDefaultDayIndex(new Date(2026, 11, 5))).toBe(5);
  });

  it("el domingo vuelve al lunes", () => {
    expect(getDefaultDayIndex(new Date(2026, 11, 6))).toBe(0);
  });
});

describe("horas por día", () => {
  const events = [
    evento("lun", "08:00", "10:15"),
    evento("lun", "10:30", "12:00", "Análisis"),
    evento("mar", "08:00", "10:00"),
  ];

  it("suma los minutos del día", () => {
    expect(getDayMinutes(events, "lun")).toBe(225);
    expect(getDayMinutes(events, "mié")).toBe(0);
  });

  it("formatea con coma decimal y guion si no hay clases", () => {
    expect(formatHorasDia(225)).toBe("3,8 h");
    expect(formatHorasDia(120)).toBe("2 h");
    expect(formatHorasDia(0)).toBe("—");
  });
});

describe("buildDayAgenda", () => {
  it("ordena las clases e intercala los intervalos sin clase", () => {
    const agenda = buildDayAgenda(
      [
        evento("lun", "10:30", "12:00", "Análisis"),
        evento("lun", "08:00", "10:15"),
        evento("mar", "08:00", "10:00"),
      ],
      "lun",
    );
    expect(agenda.items.map((i) => i.type)).toEqual([
      "clase",
      "sin-clase",
      "clase",
    ]);
    expect(agenda.items[1]).toEqual({ type: "sin-clase", minutos: 15 });
    expect(agenda.clases).toBe(2);
    expect(agenda.minutos).toBe(225);
    expect(formatMinutes(agenda.fin!)).toBe("12:00");
  });

  it("no inventa intervalos entre clases que se pisan o se tocan", () => {
    const agenda = buildDayAgenda(
      [
        evento("lun", "08:00", "11:00"),
        evento("lun", "09:00", "10:00", "Análisis"),
        evento("lun", "11:00", "12:00", "Química"),
      ],
      "lun",
    );
    expect(agenda.items.every((i) => i.type === "clase")).toBe(true);
    expect(agenda.fin).toBe(720);
  });

  it("marca la clase en curso sólo si se pasa la hora", () => {
    const events = [evento("lun", "08:00", "10:00")];
    const [sinHora] = buildDayAgenda(events, "lun").items;
    const [conHora] = buildDayAgenda(events, "lun", 9 * 60).items;
    const [despues] = buildDayAgenda(events, "lun", 10 * 60).items;
    expect(sinHora.type === "clase" && sinHora.ahora).toBe(false);
    expect(conHora.type === "clase" && conHora.ahora).toBe(true);
    expect(despues.type === "clase" && despues.ahora).toBe(false);
  });

  it("día sin clases", () => {
    expect(buildDayAgenda([], "sáb")).toEqual({
      items: [],
      clases: 0,
      minutos: 0,
      fin: null,
    });
  });

  it("una clase que termina a medianoche se muestra como 00:00", () => {
    const agenda = buildDayAgenda([evento("vie", "22:00", "24:00")], "vie");
    expect(formatMinutes(agenda.fin!)).toBe("00:00");
  });
});
