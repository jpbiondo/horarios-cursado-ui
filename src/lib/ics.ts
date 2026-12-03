import { SEMESTRES } from "../constants";
import { MateriaByComisionDTO } from "../types/MateriaByComisionDTO";
import { DiaDelAnio } from "../types/Semestre";

/**
 * Generación del .ics en el cliente, sin backend.
 *
 * Las horas de la facultad son hora argentina, así que los eventos llevan
 * TZID y no dependen de la zona horaria de quien exporta: alguien de viaje
 * que exporta desde otro huso igual ve las clases a la hora correcta.
 */

export const TZID = "America/Argentina/Buenos_Aires";
/** Argentina no tiene horario de verano: UTC-3 todo el año. */
const OFFSET_HOURS = -3;

/** Fecha de calendario, sin hora ni zona. `mes` va de 1 a 12. */
export interface Fecha {
  anio: number;
  mes: number;
  dia: number;
}

export interface FechasCursado {
  inicio: Fecha;
  fin: Fecha;
}

export const fechaFromDiaDelAnio = (d: DiaDelAnio, anio: number): Fecha => ({
  anio,
  mes: d.mes,
  dia: d.dia,
});

/** Fechas de cursado del semestre en el año dado (por defecto, el actual). */
export const getFechasSemestre = (
  semestreId: number,
  anio = new Date().getFullYear(),
): FechasCursado => {
  const semestre = SEMESTRES.find((s) => s.id === semestreId) ?? SEMESTRES[0];
  return {
    inicio: fechaFromDiaDelAnio(semestre.inicio, anio),
    fin: fechaFromDiaDelAnio(semestre.fin, anio),
  };
};

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

/** "2026-08-10", lo que usa un `<input type="date">`. */
export const fechaToIso = (f: Fecha) =>
  `${pad(f.anio, 4)}-${pad(f.mes)}-${pad(f.dia)}`;

export const fechaFromIso = (iso: string): Fecha | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const f = { anio: +m[1], mes: +m[2], dia: +m[3] };
  const check = new Date(Date.UTC(f.anio, f.mes - 1, f.dia));
  return check.getUTCMonth() === f.mes - 1 && check.getUTCDate() === f.dia
    ? f
    : null;
};

/** "10/8" */
export const formatFechaCorta = (f: Fecha) => `${f.dia}/${f.mes}`;

export const compareFechas = (a: Fecha, b: Fecha) =>
  Date.UTC(a.anio, a.mes - 1, a.dia) - Date.UTC(b.anio, b.mes - 1, b.dia);

const toUtcDate = (f: Fecha) => new Date(Date.UTC(f.anio, f.mes - 1, f.dia));
const fromUtcDate = (d: Date): Fecha => ({
  anio: d.getUTCFullYear(),
  mes: d.getUTCMonth() + 1,
  dia: d.getUTCDate(),
});

const normalizeDia = (dia: string) =>
  dia
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/** Día de la semana como en `Date#getDay`: domingo = 0. */
const DIA_A_WEEKDAY: Record<string, number> = {
  domingo: 0,
  lunes: 1,
  martes: 2,
  miercoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
};

const RRULE_BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

/** Primer día >= `desde` que cae en `weekday`. */
export const primeraOcurrencia = (desde: Fecha, weekday: number): Fecha => {
  const d = toUtcDate(desde);
  d.setUTCDate(d.getUTCDate() + ((weekday - d.getUTCDay() + 7) % 7));
  return fromUtcDate(d);
};

const formatLocal = (f: Fecha, hhmm: string): string => {
  const [h = "0", m = "0"] = hhmm.split(":");
  // Una personalizada puede terminar a medianoche ("24:00"): en el .ics es
  // las 00:00 del día siguiente.
  if (+h >= 24) {
    const d = toUtcDate(f);
    d.setUTCDate(d.getUTCDate() + 1);
    return formatLocal(fromUtcDate(d), `${+h - 24}:${m}`);
  }
  return `${pad(f.anio, 4)}${pad(f.mes)}${pad(f.dia)}T${pad(+h)}${pad(+m)}00`;
};

/** Fin del último día (23:59:59 en Argentina), en UTC como pide UNTIL. */
const formatUntil = (f: Fecha) => {
  const d = new Date(
    Date.UTC(f.anio, f.mes - 1, f.dia, 23 - OFFSET_HOURS, 59, 59),
  );
  return formatUtc(d);
};

const formatUtc = (d: Date) =>
  `${pad(d.getUTCFullYear(), 4)}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

/** RFC 5545 §3.3.11: barra invertida, punto y coma, coma y saltos de línea. */
export const escapeText = (text: string) =>
  text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");

/**
 * RFC 5545 §3.1: ninguna línea pasa de 75 octetos; las siguientes empiezan
 * con un espacio. Corta por bytes UTF-8 sin partir un carácter.
 */
export const foldLine = (line: string): string => {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let currentBytes = 0;
  let limit = 75;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (currentBytes + bytes > limit) {
      parts.push(current);
      current = "";
      currentBytes = 0;
      limit = 74; // la continuación pierde un octeto por el espacio
    }
    current += char;
    currentBytes += bytes;
  }
  parts.push(current);
  return parts.join("\r\n ");
};

/** Hash corto y estable para el UID: exportar dos veces no duplica eventos. */
const hash = (text: string) => {
  let h = 5381;
  for (let i = 0; i < text.length; i++) {
    h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  }
  return h.toString(36);
};

export interface BuildIcsOptions {
  materias: MateriaByComisionDTO[];
  fechas: FechasCursado;
  /** Aviso 15 minutos antes de cada clase. */
  alarma?: boolean;
  /** Nombre del calendario cuando la app lo crea al importar. */
  calendarName?: string;
  /** Para tests: la marca DTSTAMP. */
  now?: Date;
}

export const contarClases = (materias: MateriaByComisionDTO[]) =>
  materias.reduce(
    (n, m) =>
      n + m.horarios.filter((h) => normalizeDia(h.dia) in DIA_A_WEEKDAY).length,
    0,
  );

export const buildIcs = ({
  materias,
  fechas,
  alarma = false,
  calendarName = "Horarios UTN",
  now = new Date(),
}: BuildIcsOptions): string => {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Horarios UTN//Horarios de cursado//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(calendarName)}`,
    `X-WR-TIMEZONE:${TZID}`,
    // Outlook necesita la definición de la zona; Google y Apple la toman igual.
    "BEGIN:VTIMEZONE",
    `TZID:${TZID}`,
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:-0300",
    "TZOFFSETTO:-0300",
    "TZNAME:-03",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];

  const dtStamp = formatUtc(now);
  const until = formatUntil(fechas.fin);

  for (const materia of materias) {
    for (const horario of materia.horarios) {
      const weekday = DIA_A_WEEKDAY[normalizeDia(horario.dia)];
      if (weekday === undefined) continue;
      const primera = primeraOcurrencia(fechas.inicio, weekday);
      if (compareFechas(primera, fechas.fin) > 0) continue;

      const desde = horario.horaDesde.substring(0, 5);
      const hasta = horario.horaHasta.substring(0, 5);
      // Las personalizadas no tienen comisión; sí, quizás, aula o nota.
      const summary = materia.comisionNombre
        ? `${materia.materiaNombre} · ${materia.comisionNombre}`
        : materia.materiaNombre;
      const description = [
        materia.materiaNombre,
        materia.comisionNombre && `Comisión ${materia.comisionNombre}`,
        materia.nota,
      ]
        .filter(Boolean)
        .join("\n");
      const uid = `${hash(`${materia.materiaNombre}|${materia.comisionNombre}|${weekday}|${desde}|${hasta}`)}-${hash(materia.materiaNombre)}@horarios-utn`;

      lines.push(
        "BEGIN:VEVENT",
        `UID:${uid}`,
        `DTSTAMP:${dtStamp}`,
        `DTSTART;TZID=${TZID}:${formatLocal(primera, desde)}`,
        `DTEND;TZID=${TZID}:${formatLocal(primera, hasta)}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${RRULE_BYDAY[weekday]};UNTIL=${until}`,
        `SUMMARY:${escapeText(summary)}`,
        `DESCRIPTION:${escapeText(description)}`,
      );
      if (alarma) {
        lines.push(
          "BEGIN:VALARM",
          "ACTION:DISPLAY",
          `DESCRIPTION:${escapeText(summary)}`,
          "TRIGGER:-PT15M",
          "END:VALARM",
        );
      }
      lines.push("END:VEVENT");
    }
  }

  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
};

/** "A\u00f1o m\u00e1s" \u2192 "ano-mas": para nombres de archivo. */
export const slugPerfil = (perfil: string) =>
  perfil
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** "horario-utn-perfil-1.ics" */
export const icsFileName = (perfil: string) => {
  const slug = slugPerfil(perfil);
  return `horario-utn${slug ? `-${slug}` : ""}.ics`;
};

export const downloadIcs = (contenido: string, fileName: string) => {
  const blob = new Blob([contenido], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
