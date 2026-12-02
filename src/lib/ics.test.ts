import { describe, it, expect } from "vitest";
import {
  buildIcs,
  contarClases,
  escapeText,
  fechaFromIso,
  foldLine,
  getFechasSemestre,
  icsFileName,
  primeraOcurrencia,
} from "./ics";
import { MateriaByComisionDTO } from "../types/MateriaByComisionDTO";

const materia = (
  horarios: [string, string, string][],
  nombre = "Análisis Matemático II",
  comision = "2K3",
): MateriaByComisionDTO => ({
  materiaNombre: nombre,
  comisionNombre: comision,
  horarios: horarios.map(([dia, horaDesde, horaHasta]) => ({
    dia,
    horaDesde,
    horaHasta,
  })),
});

// 10/8/2026 es lunes.
const fechas = {
  inicio: { anio: 2026, mes: 8, dia: 10 },
  fin: { anio: 2026, mes: 11, dia: 28 },
};
const now = new Date(Date.UTC(2026, 11, 1, 12, 0, 0));

const unfold = (ics: string) => ics.replace(/\r\n /g, "");

describe("buildIcs", () => {
  const am2 = materia([
    ["Lunes", "08:00", "10:15"],
    ["Jueves", "08:00:00", "10:15:00"],
  ]);
  const ics = buildIcs({ materias: [am2], fechas, now });
  const lines = unfold(ics).split("\r\n");

  it("arma un VCALENDAR con CRLF y un VEVENT por horario", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(lines.filter((l) => l === "BEGIN:VEVENT")).toHaveLength(2);
  });

  it("declara la zona horaria de Buenos Aires", () => {
    expect(lines).toContain("BEGIN:VTIMEZONE");
    expect(lines).toContain("TZID:America/Argentina/Buenos_Aires");
    expect(lines).toContain("TZOFFSETTO:-0300");
  });

  it("arranca en la primera clase de cada día dentro del cuatrimestre", () => {
    expect(lines).toContain(
      "DTSTART;TZID=America/Argentina/Buenos_Aires:20260810T080000",
    );
    expect(lines).toContain(
      "DTEND;TZID=America/Argentina/Buenos_Aires:20260810T101500",
    );
    // El primer jueves después del lunes 10/8.
    expect(lines).toContain(
      "DTSTART;TZID=America/Argentina/Buenos_Aires:20260813T080000",
    );
  });

  it("se repite cada semana hasta el último día, en UTC", () => {
    // 28/11 23:59:59 en Argentina = 29/11 02:59:59 UTC.
    expect(lines).toContain(
      "RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20261129T025959Z",
    );
    expect(lines).toContain(
      "RRULE:FREQ=WEEKLY;BYDAY=TH;UNTIL=20261129T025959Z",
    );
  });

  it("pone materia y comisión en el título y la descripción", () => {
    expect(lines).toContain("SUMMARY:Análisis Matemático II · 2K3");
    expect(lines).toContain(
      String.raw`DESCRIPTION:Análisis Matemático II\nComisión 2K3`,
    );
  });

  it("usa UIDs estables y distintos por horario", () => {
    const uids = lines.filter((l) => l.startsWith("UID:"));
    expect(uids).toHaveLength(2);
    expect(uids[0]).not.toBe(uids[1]);
    const again = unfold(buildIcs({ materias: [am2], fechas })).split("\r\n");
    expect(again.filter((l) => l.startsWith("UID:"))).toEqual(uids);
  });

  it("agrega el aviso de 15 minutos sólo si se pide", () => {
    expect(ics).not.toContain("VALARM");
    const conAviso = buildIcs({ materias: [am2], fechas, alarma: true, now });
    expect(conAviso.match(/BEGIN:VALARM/g)).toHaveLength(2);
    expect(conAviso).toContain("TRIGGER:-PT15M");
  });

  it("acepta días sin tilde y saltea los desconocidos", () => {
    const m = materia([
      ["Miercoles", "08:00", "09:00"],
      ["Sábado", "08:00", "09:00"],
      ["", "08:00", "09:00"],
    ]);
    const out = buildIcs({ materias: [m], fechas, now });
    expect(out.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(contarClases([m])).toBe(2);
  });

  it("ninguna línea pasa de 75 octetos", () => {
    const larga = materia(
      [["Lunes", "08:00", "10:00"]],
      "Sistemas de Gestión, Organización; y Más Cosas Con Tildes Áéíóú Largas",
    );
    const out = buildIcs({ materias: [larga], fechas, alarma: true, now });
    const encoder = new TextEncoder();
    for (const line of out.split("\r\n")) {
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
    }
  });
});

describe("helpers", () => {
  it("escapa comas, punto y coma, barras y saltos", () => {
    expect(escapeText("a,b;c\\d\ne")).toBe(String.raw`a\,b\;c\\d\ne`);
  });

  it("dobla sin partir caracteres multibyte", () => {
    const folded = foldLine("SUMMARY:" + "á".repeat(60));
    expect(folded).toContain("\r\n ");
    expect(folded.replace(/\r\n /g, "")).toBe("SUMMARY:" + "á".repeat(60));
  });

  it("encuentra la primera ocurrencia de un día", () => {
    expect(primeraOcurrencia({ anio: 2026, mes: 8, dia: 10 }, 1)).toEqual({
      anio: 2026,
      mes: 8,
      dia: 10,
    });
    expect(primeraOcurrencia({ anio: 2026, mes: 8, dia: 11 }, 1)).toEqual({
      anio: 2026,
      mes: 8,
      dia: 17,
    });
  });

  it("lee fechas ISO y rechaza las inválidas", () => {
    expect(fechaFromIso("2026-08-10")).toEqual({ anio: 2026, mes: 8, dia: 10 });
    expect(fechaFromIso("2026-02-30")).toBeNull();
    expect(fechaFromIso("10/8")).toBeNull();
  });

  it("toma las fechas del semestre", () => {
    expect(getFechasSemestre(3, 2026)).toEqual(fechas);
  });

  it("arma un nombre de archivo sin tildes ni espacios", () => {
    expect(icsFileName("Perfil 1")).toBe("horario-utn-perfil-1.ics");
    expect(icsFileName("Año más")).toBe("horario-utn-ano-mas.ics");
  });
});

describe("buildIcs: personalizadas", () => {
  const trabajo = {
    ...materia([["Lunes", "20:00", "24:00"]], "Trabajo", ""),
    personalizada: true,
    nota: "Oficina",
  };
  const lines = unfold(buildIcs({ materias: [trabajo], fechas, now })).split(
    "\r\n",
  );

  it("termina a medianoche como las 00:00 del día siguiente", () => {
    expect(lines).toContain(
      "DTSTART;TZID=America/Argentina/Buenos_Aires:20260810T200000",
    );
    expect(lines).toContain(
      "DTEND;TZID=America/Argentina/Buenos_Aires:20260811T000000",
    );
  });

  it("no agrega comisión y suma la nota a la descripción", () => {
    expect(lines).toContain("SUMMARY:Trabajo");
    expect(lines).toContain("DESCRIPTION:Trabajo\\nOficina");
  });
});
