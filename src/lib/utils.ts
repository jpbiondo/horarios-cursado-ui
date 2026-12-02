import {
  differenceInMinutes,
  format,
  isBefore,
  max,
  min,
  parse,
} from "date-fns";
import { DAY_HOURS, SEMESTER_END } from "../constants";
import { MateriaByComisionDTO } from "../types/MateriaByComisionDTO";

import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { EVENT_COLOR_PALETTE } from "./eventColors";
import type { MateriaOverride } from "../types/Profile";

export const getHours = ({
  startHour,
  offset = DAY_HOURS - startHour + 1,
}: {
  startHour: number;
  offset?: number;
}): string[] => {
  if (startHour < 0 || startHour > 23) {
    throw new RangeError("startHour must be between 0 and 23.");
  }

  if (offset < 0) {
    throw new RangeError("offset must be a non-negative number.");
  }

  return Array.from(
    { length: Math.min(DAY_HOURS - startHour + 1, offset) },
    (_, i) => `${String((i + startHour) % DAY_HOURS).padStart(2, "0")}:00`,
  );
};

export const parseTime = (time: string) => parse(time, "HH:mm", new Date());

export const getDifferenceInHours = (startTime: string, endTime: string) => {
  const start = parse(startTime, "HH:mm", new Date());
  const end = parse(endTime, "HH:mm", new Date());

  return differenceInMinutes(end, start) / 60;
};

/**
 * Asigna un color estable a cada clave: se ordenan alfabéticamente y se reparte
 * la paleta por índice, así el color de una materia no cambia según el orden en
 * que se la agregó.
 */
export const buildEventsColorMap = (keys: string[]): Map<string, string> => {
  const seen = new Set<string>();
  const orderedKeys: string[] = [];
  for (const key of keys) {
    if (!seen.has(key)) {
      seen.add(key);
      orderedKeys.push(key);
    }
  }
  orderedKeys.sort();

  const map = new Map<string, string>();
  for (let i = 0; i < orderedKeys.length; i++) {
    map.set(
      orderedKeys[i],
      EVENT_COLOR_PALETTE[i % EVENT_COLOR_PALETTE.length],
    );
  }
  return map;
};

const getMateriaKey = (materia: MateriaByComisionDTO) => {
  return `${materia.materiaNombre}|${materia.comisionNombre}`;
};

export const buildMateriaColorMap = (
  materias: MateriaByComisionDTO[],
): Map<string, string> => buildEventsColorMap(materias.map(getMateriaKey));

/**
 * Color de cada materia (por nombre). El automático se reparte como siempre,
 * alfabéticamente sobre todas las materias, y el elegido pisa sólo el de esa
 * materia: elegir un color nunca cambia el de las demás.
 */
export const resolveMateriaColors = (
  materias: MateriaByComisionDTO[],
  overrides: Record<string, MateriaOverride> = {},
): Map<string, string> => {
  const map = buildEventsColorMap(materias.map((m) => m.materiaNombre));
  for (const [nombre, override] of Object.entries(overrides)) {
    if (override.color && map.has(nombre)) map.set(nombre, override.color);
  }
  return map;
};

export const getMateriaColor = (
  materias: MateriaByComisionDTO[],
  materiaNombre: string,
  comisionNombre: string,
): string => {
  const materiaKeys = materias.map(getMateriaKey);
  const colorMap = buildEventsColorMap(materiaKeys);
  const key = `${materiaNombre}|${comisionNombre}`;
  return colorMap.get(key) ?? "blue";
};

/** Nombre corto: el elegido, si no la abreviatura de la base, si no el nombre. */
export const getNombreCorto = (
  materia: MateriaByComisionDTO,
  override?: MateriaOverride,
) =>
  override?.nombreCorto ||
  materia.materiaNombreAbrev ||
  materia.materiaNombre;

export const parseCarreraMateriasToEvents = (
  carreraMaterias: MateriaByComisionDTO[],
  overrides: Record<string, MateriaOverride> = {},
) => {
  const colorMap = resolveMateriaColors(carreraMaterias, overrides);
  const events: CalendarEvent[] = [];

  for (const materia of carreraMaterias) {
    const override = overrides[materia.materiaNombre];
    if (override?.oculta) continue;
    const color = colorMap.get(materia.materiaNombre) ?? "blue";
    const shortTitle = getNombreCorto(materia, override);
    for (const horario of materia.horarios) {
      events.push({
        title: `${shortTitle} ${materia.comisionNombre}`,
        desc: `${materia.materiaNombre} ${materia.comisionNombre}`,
        startHour: horario.horaDesde.substring(0, 5),
        endHour: horario.horaHasta.substring(0, 5),
        day: getAbreviacionDia(horario.dia),
        color,
        comisionNombre: materia.comisionNombre,
        materiaNombre: materia.materiaNombre,
        shortTitle,
      });
    }
  }

  return events;
};

export const getAbreviacionDia = (dia: string): string => {
  return dia.toLowerCase().slice(0, 3);
};

/** Más que esto ya no se puede cursar: es la tolerancia que usa la facultad. */
export const SUPERPOSICION_TOLERADA_MINUTOS = 45;

export interface Superposicion {
  /** La materia ya elegida con la que choca. */
  materia: MateriaByComisionDTO;
  /** Minutos que se pisan en el peor de los horarios. */
  minutos: number;
}

/**
 * La peor superposición de `nuevaMateria` con las ya elegidas, o `null` si
 * ninguna pasa de la tolerancia. Revisa todos los horarios: un choque chico en
 * un día no tapa uno grande en otro.
 */
export const getSuperposicion = (
  nuevaMateria: MateriaByComisionDTO,
  materiasSeleccionadas: MateriaByComisionDTO[],
): Superposicion | null => {
  let peor: Superposicion | null = null;

  for (const horarioNuevo of nuevaMateria.horarios) {
    const horaDesdeHNuevo = parseTime(horarioNuevo.horaDesde);
    const horaHastaHNuevo = parseTime(horarioNuevo.horaHasta);

    for (const materia of materiasSeleccionadas) {
      for (const horarioMateria of materia.horarios) {
        if (horarioMateria.dia !== horarioNuevo.dia) continue;

        const horaDesdeHMat = parseTime(horarioMateria.horaDesde);
        const horaHastaHMat = parseTime(horarioMateria.horaHasta);

        if (
          isBefore(horaDesdeHMat, horaHastaHNuevo) &&
          isBefore(horaDesdeHNuevo, horaHastaHMat)
        ) {
          const minutos = differenceInMinutes(
            min([horaHastaHMat, horaHastaHNuevo]),
            max([horaDesdeHMat, horaDesdeHNuevo]),
          );
          if (
            minutos > SUPERPOSICION_TOLERADA_MINUTOS &&
            (!peor || minutos > peor.minutos)
          ) {
            peor = { materia, minutos };
          }
        }
      }
    }
  }
  return peor;
};

// A genuine show of love of the craft
// Or just a shattering soul. Who cares anyway
export const haySuperposicionHorarios = (
  nuevaMateria: MateriaByComisionDTO,
  materiasSeleccionadas: MateriaByComisionDTO[],
) => getSuperposicion(nuevaMateria, materiasSeleccionadas) !== null;

// Function to format time from HH:MM:SS to HH:MM
export const formatTime = (time: string): string => {
  if (time.length > 5) {
    return time.substring(0, 5);
  }
  return time;
};

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const getDiaSemanaIndex = (dia: string): number => {
  switch (dia) {
    case "Lunes":
      return 1;
    case "Martes":
      return 2;
    case "Miércoles":
      return 3;
    case "Jueves":
      return 4;
    case "Viernes":
      return 5;
    case "Sábado":
      return 6;
    case "Domingo":
      return 0;
    default:
      return 1;
  }
};

const getFirstOccurrenceOnOrAfter = (
  semesterStart: Date,
  targetWeekday: number,
): Date => {
  const date = new Date(semesterStart.getTime());
  const diff = (targetWeekday - date.getDay() + 7) % 7;
  date.setDate(date.getDate() + diff);
  return date;
};

const formatIcsDate = (d: Date): string => {
  return format(d, "yyyyMMdd'T'HHmmss");
};

export const buildIcsFromMaterias = (
  materias: MateriaByComisionDTO[],
  semesterStart: Date,
): string => {
  if (!materias.length) {
    return "";
  }

  const lines: string[] = [];
  lines.push("BEGIN:VCALENDAR");
  lines.push("VERSION:2.0");
  lines.push("PRODID:-//horarios-calendario-ui//UTN Calendar//ES");

  const dtStamp = formatIcsDate(new Date());
  const until = format(SEMESTER_END, "yyyyMMdd'T'HHmmss'Z'");

  materias.forEach((materia, materiaIndex) => {
    materia.horarios.forEach((horario, horarioIndex) => {
      const weekday = getDiaSemanaIndex(horario.dia);
      const firstDate = getFirstOccurrenceOnOrAfter(semesterStart, weekday);

      const [startHourStr, startMinuteStr] = formatTime(
        horario.horaDesde,
      ).split(":");
      const [endHourStr, endMinuteStr] = formatTime(horario.horaHasta).split(
        ":",
      );

      const startDate = new Date(firstDate.getTime());
      startDate.setHours(Number(startHourStr), Number(startMinuteStr), 0, 0);

      const endDate = new Date(firstDate.getTime());
      endDate.setHours(Number(endHourStr), Number(endMinuteStr), 0, 0);

      const dtStart = formatIcsDate(startDate);
      const dtEnd = formatIcsDate(endDate);

      const uid = `materia-${materiaIndex}-${horarioIndex}@horarios-calendario-ui`;
      const summary = `${materia.materiaNombre} ${materia.comisionNombre}`;

      lines.push("BEGIN:VEVENT");
      lines.push(`UID:${uid}`);
      lines.push(`DTSTAMP:${dtStamp}Z`);
      lines.push(`DTSTART:${dtStart}`);
      lines.push(`DTEND:${dtEnd}`);
      lines.push(`RRULE:FREQ=WEEKLY;UNTIL=${until}`);
      lines.push(`SUMMARY:${summary}`);
      lines.push("END:VEVENT");
    });
  });

  lines.push("END:VCALENDAR");

  return lines.join("\r\n");
};
