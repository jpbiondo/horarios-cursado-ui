import { WEEKDAYS } from "../constants";
import { MateriaByComisionDTO } from "../types/MateriaByComisionDTO";
import { getEventHex } from "./eventColors";
import {
  assignLanes,
  DAY_NAMES,
  formatHora,
  formatHorarios,
  formatHour,
  HourRange,
  toMinutes,
} from "./schedule";

/**
 * Export del horario a una hoja A4 horizontal, dibujada (no capturada): texto
 * y rectángulos vectoriales, siempre en tema claro, nítidos al imprimir.
 *
 * El cálculo de posiciones (`computePdfLayout`) es puro y se prueba aparte;
 * el dibujo con jsPDF (`renderSchedulePdf`) sólo recorre ese resultado.
 * Todas las medidas van en milímetros.
 */

export const PAGE_WIDTH = 297;
export const PAGE_HEIGHT = 210;
export const PAGE_MARGIN = 10;

/** Ancho de la columna de horas. */
const HOUR_COLUMN_WIDTH = 12;
/** Alto de la fila con los nombres de los días. */
const DAY_HEADER_HEIGHT = 7;
/** Separación entre columnas de día y entre bloques solapados. */
const COLUMN_GAP = 1.5;
const BLOCK_INSET = 0.4;
/** Espacio entre la grilla y la leyenda. */
const LEGEND_GAP = 6;
/** La grilla nunca baja de esto, aunque haya muchas materias en la leyenda. */
const MIN_GRID_HEIGHT = 100;
/** Por debajo de esta duración el bloque va en una sola línea, como en la app. */
const COMPACT_BLOCK_MINUTES = 75;

export interface PdfColors {
  /** Borde del bloque y muestra de la leyenda. */
  accent: string;
  /** Fondo del bloque: el acento al 25 % sobre blanco. */
  fill: string;
  text: string;
}

export interface PdfBlock {
  x: number;
  y: number;
  w: number;
  h: number;
  colors: PdfColors;
  title: string;
  /** "08:00 – 10:15 · 2K3"; en los compactos, sólo la hora de inicio. */
  subtitle: string;
  compact: boolean;
}

export interface PdfHourLine {
  y: number;
  /** Sólo las horas en punto llevan etiqueta; las medias son más tenues. */
  label?: string;
}

export interface PdfLegendItem {
  x: number;
  y: number;
  w: number;
  colors: PdfColors;
  nombre: string;
  /** "2K3 · Lun 08:00–10:15 · Jue 08:00–10:15" */
  detalle: string;
}

export interface PdfLayout {
  grid: {
    x: number;
    /** Arriba del cuerpo, debajo de los nombres de los días. */
    y: number;
    w: number;
    h: number;
    /** Borde izquierdo de la primera columna de día. */
    daysX: number;
  };
  days: { x: number; w: number; label: string }[];
  hourLines: PdfHourLine[];
  blocks: PdfBlock[];
  legend: {
    items: PdfLegendItem[];
    rowHeight: number;
    fontSize: number;
  };
}

export interface PdfLayoutInput {
  events: CalendarEvent[];
  materias: MateriaByComisionDTO[];
  range: HourRange;
  colorOf: (materia: MateriaByComisionDTO) => string;
}

/** Mezcla `hex` con blanco: la versión opaca de `bg-color/25`. */
export const tintHex = (hex: string, amount: number) => {
  const n = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number) => {
    const c = (n >> shift) & 0xff;
    return Math.round(255 - (255 - c) * amount)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(16)}${channel(8)}${channel(0)}`;
};

export const pdfColors = (color: string): PdfColors => {
  const { accent, text } = getEventHex(color);
  return { accent, text, fill: tintHex(accent, 0.25) };
};

/**
 * Filas y columnas de la leyenda: dos columnas mientras entren, tres con
 * muchas materias, y filas más bajas si aun así no queda lugar para la grilla.
 */
const legendMetrics = (count: number) => {
  if (count === 0) return { columns: 1, rows: 0, rowHeight: 0, fontSize: 8 };
  const columns = count <= 8 ? 2 : 3;
  const rows = Math.ceil(count / columns);
  const available =
    PAGE_HEIGHT -
    2 * PAGE_MARGIN -
    DAY_HEADER_HEIGHT -
    MIN_GRID_HEIGHT -
    LEGEND_GAP;
  const rowHeight = Math.min(columns === 2 ? 5.5 : 5, available / rows);
  const fontSize = Math.min(columns === 2 ? 8 : 7, rowHeight * 1.6);
  return { columns, rows, rowHeight, fontSize };
};

export const computePdfLayout = ({
  events,
  materias,
  range,
  colorOf,
}: PdfLayoutInput): PdfLayout => {
  const legend = legendMetrics(materias.length);
  const legendHeight =
    legend.rows > 0 ? LEGEND_GAP + legend.rows * legend.rowHeight : 0;

  const gridX = PAGE_MARGIN;
  const gridW = PAGE_WIDTH - 2 * PAGE_MARGIN;
  const gridY = PAGE_MARGIN + DAY_HEADER_HEIGHT;
  const gridH = PAGE_HEIGHT - PAGE_MARGIN - legendHeight - gridY;
  const daysX = gridX + HOUR_COLUMN_WIDTH;
  const dayW =
    (gridW - HOUR_COLUMN_WIDTH - (WEEKDAYS.length - 1) * COLUMN_GAP) /
    WEEKDAYS.length;

  const rangeStart = range.start * 60;
  const totalMinutes = Math.max(60, (range.end - range.start) * 60);
  const yOf = (minutes: number) =>
    gridY + ((minutes - rangeStart) / totalMinutes) * gridH;

  const days = WEEKDAYS.map((_, i) => ({
    x: daysX + i * (dayW + COLUMN_GAP),
    w: dayW,
    label: DAY_NAMES[i],
  }));

  const hourLines: PdfHourLine[] = [];
  for (let hour = range.start; hour <= range.end; hour++) {
    hourLines.push({ y: yOf(hour * 60), label: formatHour(hour) });
    if (hour < range.end) hourLines.push({ y: yOf(hour * 60 + 30) });
  }

  const blocks: PdfBlock[] = [];
  WEEKDAYS.forEach((day, dayIndex) => {
    const dayEvents = events.filter((e) => e.day === day);
    const lanes = assignLanes(
      dayEvents.map((e) => ({
        start: toMinutes(e.startHour),
        end: toMinutes(e.endHour),
      })),
    );
    const column = days[dayIndex];
    dayEvents.forEach((event, i) => {
      const start = Math.max(rangeStart, toMinutes(event.startHour));
      const end = Math.min(rangeStart + totalMinutes, toMinutes(event.endHour));
      if (end <= start) return;
      const { lane, lanes: laneCount } = lanes[i];
      const laneW = column.w / laneCount;
      const compact = end - start < COMPACT_BLOCK_MINUTES;
      const narrow = laneCount > 1;
      const time = `${event.startHour} – ${formatHora(event.endHour)}`;
      blocks.push({
        x: column.x + lane * laneW + BLOCK_INSET,
        y: yOf(start) + BLOCK_INSET,
        w: laneW - 2 * BLOCK_INSET,
        h: yOf(end) - yOf(start) - 2 * BLOCK_INSET,
        colors: pdfColors(event.color),
        title: event.shortTitle || event.materiaNombre,
        subtitle: compact
          ? event.startHour
          : event.comisionNombre && !narrow
            ? `${time} · ${event.comisionNombre}`
            : time,
        compact,
      });
    });
  });

  const legendY = gridY + gridH + LEGEND_GAP;
  const legendColumnW = gridW / legend.columns;
  const items: PdfLegendItem[] = materias.map((materia, i) => ({
    x: gridX + Math.floor(i / legend.rows) * legendColumnW,
    y: legendY + (i % legend.rows) * legend.rowHeight,
    w: legendColumnW - 4,
    colors: pdfColors(colorOf(materia)),
    nombre: materia.materiaNombre,
    detalle: [materia.comisionNombre, formatHorarios(materia)]
      .filter(Boolean)
      .join(" · "),
  }));

  return {
    grid: { x: gridX, y: gridY, w: gridW, h: gridH, daysX },
    days,
    hourLines,
    blocks,
    legend: { items, rowHeight: legend.rowHeight, fontSize: legend.fontSize },
  };
};
