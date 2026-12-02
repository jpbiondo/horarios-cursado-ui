import { WEEKDAYS } from "../constants";
import { MateriaByComisionDTO } from "../types/MateriaByComisionDTO";
import { getAbreviacionDia } from "./utils";

/** "08:15" o "08:15:00" → minutos desde las 00:00. */
export const toMinutes = (time: string): number => {
  const [h = "0", m = "0"] = time.split(":");
  const hours = Number.parseInt(h, 10);
  const minutes = Number.parseInt(m, 10);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return 0;
  return hours * 60 + minutes;
};

/**
 * Una hora para mostrar: "08:15:00" → "08:15". Las personalizadas pueden
 * terminar a medianoche, que se guarda como "24:00" para que la grilla la
 * ubique al final del día; se muestra como "00:00".
 */
export const formatHora = (time: string) => {
  const hhmm = time.substring(0, 5);
  return hhmm === "24:00" ? "00:00" : hhmm;
};

export const formatHour = (hour: number) =>
  `${String(hour % 24).padStart(2, "0")}:00`;

/** "Mis horas" recorta la grilla a las materias; "Día completo" no. */
export type RangoHorario = "mis-horas" | "completo";

export interface HourRange {
  /** Hora entera en la que arranca la grilla (incluida). */
  start: number;
  /** Hora entera en la que termina la grilla (excluida). */
  end: number;
}

/** Rango del modo "Día completo": cubre de la primera a la última clase posible. */
export const FULL_DAY_RANGE: HourRange = { start: 7, end: 24 };

/** Rango que se usa cuando todavía no hay ninguna materia. */
export const DEFAULT_RANGE: HourRange = { start: 8, end: 22 };

/** Con menos horas la grilla queda tan petiza que parece rota. */
const MIN_SPAN_HOURS = 4;

/**
 * Rango de horas que hace falta para mostrar todas las materias: de la hora
 * entera anterior a la primera clase a la hora entera posterior a la última.
 * Es el mismo recorte que usaba el export a PNG.
 */
export const getHourRange = (
  materias: MateriaByComisionDTO[],
  mode: RangoHorario = "mis-horas",
): HourRange => {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const materia of materias) {
    for (const horario of materia.horarios) {
      min = Math.min(min, toMinutes(horario.horaDesde));
      max = Math.max(max, toMinutes(horario.horaHasta));
    }
  }

  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return mode === "completo" ? FULL_DAY_RANGE : DEFAULT_RANGE;
  }

  const start = Math.floor(min / 60);
  const end = Math.min(24, Math.ceil(max / 60));

  if (mode === "completo") {
    return {
      start: Math.min(FULL_DAY_RANGE.start, start),
      end: Math.max(FULL_DAY_RANGE.end, end),
    };
  }

  if (end - start >= MIN_SPAN_HOURS) return { start, end };
  const extendedEnd = Math.min(24, start + MIN_SPAN_HOURS);
  return { start: extendedEnd - MIN_SPAN_HOURS, end: extendedEnd };
};

/** Horas semanales de cursado, contando cada horario de cada materia. */
export const getWeeklyMinutes = (materias: MateriaByComisionDTO[]): number =>
  materias.reduce(
    (total, materia) =>
      total +
      materia.horarios.reduce(
        (sum, h) =>
          sum + Math.max(0, toMinutes(h.horaHasta) - toMinutes(h.horaDesde)),
        0,
      ),
    0,
  );

/** "7 h", "7 h 30 min", "45 min". */
export const formatDuration = (minutes: number): string => {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
};

/** "Lun · Jue", en orden de la semana y sin repetir. */
export const getDiasResumen = (materia: MateriaByComisionDTO): string => {
  const dias = new Set(materia.horarios.map((h) => getAbreviacionDia(h.dia)));
  return WEEKDAYS.filter((d) => dias.has(d))
    .map(capitalize)
    .join(" · ");
};

export const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

/** "Lun 08:00–10:15 · Jue 08:00–10:15" */
export const formatHorarios = (materia: MateriaByComisionDTO): string =>
  [...materia.horarios]
    .sort(
      (a, b) =>
        WEEKDAYS.indexOf(getAbreviacionDia(a.dia)) -
          WEEKDAYS.indexOf(getAbreviacionDia(b.dia)) ||
        toMinutes(a.horaDesde) - toMinutes(b.horaDesde),
    )
    .map(
      (h) =>
        `${capitalize(getAbreviacionDia(h.dia))} ${formatHora(h.horaDesde)}–${formatHora(h.horaHasta)}`,
    )
    .join(" · ");

export interface Interval {
  start: number;
  end: number;
}

/**
 * Reparte intervalos que se pisan en carriles, para dibujarlos lado a lado en
 * vez de uno encima del otro. Devuelve, para cada intervalo en el orden
 * recibido, su carril y cuántos carriles tiene su grupo de solapados.
 */
export const assignLanes = (
  intervals: Interval[],
): { lane: number; lanes: number }[] => {
  const order = intervals
    .map((interval, index) => ({ ...interval, index }))
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const result: { lane: number; lanes: number }[] = intervals.map(() => ({
    lane: 0,
    lanes: 1,
  }));

  let group: typeof order = [];
  let laneEnds: number[] = [];
  let groupEnd = Number.NEGATIVE_INFINITY;

  const closeGroup = () => {
    for (const item of group) result[item.index].lanes = laneEnds.length;
    group = [];
    laneEnds = [];
  };

  for (const item of order) {
    if (item.start >= groupEnd) closeGroup();
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(item.end);
    } else {
      laneEnds[lane] = item.end;
    }
    result[item.index].lane = lane;
    group.push(item);
    groupEnd = Math.max(groupEnd, item.end);
  }
  closeGroup();

  return result;
};

/** Lunes = 0 … sábado = 5; el domingo (6) no tiene columna. */
export const getTodayIndex = (date = new Date()) => (date.getDay() + 6) % 7;

/** Nombre completo de cada día, en el orden de `WEEKDAYS`. */
export const DAY_NAMES = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

/** Día que se muestra al abrir: hoy, o el lunes si hoy es domingo. */
export const getDefaultDayIndex = (date = new Date()) => {
  const today = getTodayIndex(date);
  return today < WEEKDAYS.length ? today : 0;
};

/** Minutos de clase de un día ("lun", "mar"…), sumando cada evento. */
export const getDayMinutes = (events: CalendarEvent[], day: string): number =>
  events
    .filter((e) => e.day === day)
    .reduce(
      (sum, e) =>
        sum + Math.max(0, toMinutes(e.endHour) - toMinutes(e.startHour)),
      0,
    );

/** Horas de un día para la tira: "3,8 h", "2 h", o "—" si no hay clases. */
export const formatHorasDia = (minutes: number): string => {
  if (minutes <= 0) return "—";
  const tenths = Math.round(minutes / 6);
  const text =
    tenths % 10 === 0
      ? String(tenths / 10)
      : `${Math.floor(tenths / 10)},${tenths % 10}`;
  return `${text} h`;
};

export type DayAgendaItem =
  | {
      type: "clase";
      event: CalendarEvent;
      start: number;
      end: number;
      /** Está en curso ahora (sólo si el día es hoy). */
      ahora: boolean;
    }
  | { type: "sin-clase"; minutos: number };

export interface DayAgenda {
  items: DayAgendaItem[];
  clases: number;
  minutos: number;
  /** Minutos desde las 00:00 en que termina la última clase, o null. */
  fin: number | null;
}

/**
 * Las clases de un día en orden, con los intervalos sin clase entre ellas.
 * Si dos clases se pisan no hay intervalo: se cuenta desde la que termina más
 * tarde. `now` (minutos desde las 00:00) marca la clase en curso; pasarlo sólo
 * cuando el día mostrado es hoy.
 */
export const buildDayAgenda = (
  events: CalendarEvent[],
  day: string,
  now: number | null = null,
): DayAgenda => {
  const clases = events
    .filter((e) => e.day === day)
    .map((event) => ({
      event,
      start: toMinutes(event.startHour),
      end: toMinutes(event.endHour),
    }))
    .sort((a, b) => a.start - b.start || a.end - b.end);

  const items: DayAgendaItem[] = [];
  let finAnterior: number | null = null;
  let minutos = 0;
  for (const clase of clases) {
    if (finAnterior !== null && clase.start > finAnterior) {
      items.push({ type: "sin-clase", minutos: clase.start - finAnterior });
    }
    items.push({
      type: "clase",
      ...clase,
      ahora: now !== null && now >= clase.start && now < clase.end,
    });
    minutos += Math.max(0, clase.end - clase.start);
    finAnterior = Math.max(finAnterior ?? clase.end, clase.end);
  }

  return { items, clases: clases.length, minutos, fin: finAnterior };
};

/** Minutos desde las 00:00 → "12:00" (y 24:00 → "00:00"). */
export const formatMinutes = (minutes: number): string =>
  formatHora(
    `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`,
  );
