import { WEEKDAYS } from "../constants";
import { MateriaByComisionDTO } from "../types/MateriaByComisionDTO";
import type { jsPDF } from "jspdf";
import { getEventHex } from "./eventColors";
import { slugPerfil } from "./ics";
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
          ? narrow
            ? ""
            : event.startHour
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

/** Puntos tipográficos a milímetros. */
const PT = 25.4 / 72;
const LINE_HEIGHT = 1.2;
const BLOCK_PADDING = 1.5;
const GRID_LINE = "#e5e5e5";
const GRID_HALF_LINE = "#f3f3f3";
const MUTED_TEXT = "#737373";
const HEADER_TEXT = "#404040";

/** Recorta `text` con "…" hasta que entre en `maxW` con la fuente actual. */
export const fitText = (doc: jsPDF, text: string, maxW: number) => {
  if (doc.getTextWidth(text) <= maxW) return text;
  let cut = text;
  while (cut.length > 1 && doc.getTextWidth(`${cut}…`) > maxW) {
    cut = cut.slice(0, -1);
  }
  return `${cut.trimEnd()}…`;
};

const drawBlock = (doc: jsPDF, block: PdfBlock) => {
  const { x, y, w, h, colors } = block;
  doc.setFillColor(colors.fill);
  doc.setDrawColor(colors.accent);
  doc.setLineWidth(0.3);
  const radius = Math.min(1.5, h / 3, w / 3);
  doc.roundedRect(x, y, w, h, radius, radius, "FD");

  const innerW = w - 2 * BLOCK_PADDING;
  if (innerW <= 2) return;
  doc.setTextColor(colors.text);

  if (block.compact) {
    const size = Math.min(8, (h / PT) * 0.7);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(size);
    let subtitleW = 0;
    if (block.subtitle) {
      doc.setFont("helvetica", "normal");
      subtitleW = doc.getTextWidth(block.subtitle) + 1.2;
      doc.setFont("helvetica", "bold");
    }
    // Si no entran las dos cosas, gana el nombre.
    const showSubtitle = subtitleW > 0 && innerW - subtitleW > innerW * 0.4;
    const title = fitText(
      doc,
      block.title,
      showSubtitle ? innerW - subtitleW : innerW,
    );
    const midY = y + h / 2;
    const titleW = doc.getTextWidth(title);
    doc.text(title, x + BLOCK_PADDING, midY, { baseline: "middle" });
    if (showSubtitle) {
      doc.setFont("helvetica", "normal");
      doc.text(block.subtitle, x + BLOCK_PADDING + titleW + 1.2, midY, {
        baseline: "middle",
      });
    }
    return;
  }

  const titleSize = 9;
  const subtitleSize = 7.5;
  const titleLineH = titleSize * PT * LINE_HEIGHT;
  const subtitleLineH = subtitleSize * PT * LINE_HEIGHT;
  const innerH = h - 2 * BLOCK_PADDING;
  const showSubtitle = innerH >= titleLineH + subtitleLineH;
  const maxTitleLines = Math.max(
    1,
    Math.floor((innerH - (showSubtitle ? subtitleLineH + 0.6 : 0)) / titleLineH),
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(titleSize);
  let lines: string[] = doc.splitTextToSize(block.title, innerW);
  if (lines.length > maxTitleLines) {
    lines = lines.slice(0, maxTitleLines);
    lines[lines.length - 1] = fitText(doc, `${lines[lines.length - 1]}…`, innerW);
  }
  lines = lines.map((line) => fitText(doc, line, innerW));

  const contentH =
    lines.length * titleLineH + (showSubtitle ? 0.6 + subtitleLineH : 0);
  let cursor = y + Math.max(BLOCK_PADDING, (h - contentH) / 2);
  for (const line of lines) {
    doc.text(line, x + BLOCK_PADDING, cursor, { baseline: "top" });
    cursor += titleLineH;
  }
  if (showSubtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(subtitleSize);
    doc.text(fitText(doc, block.subtitle, innerW), x + BLOCK_PADDING, cursor + 0.6, {
      baseline: "top",
    });
  }
};

const drawLegendItem = (
  doc: jsPDF,
  item: PdfLegendItem,
  rowHeight: number,
  fontSize: number,
) => {
  const swatch = Math.min(3, rowHeight * 0.6);
  const midY = item.y + rowHeight / 2;
  doc.setFillColor(item.colors.accent);
  doc.roundedRect(item.x, midY - swatch / 2, swatch, swatch, 0.6, 0.6, "F");

  const textX = item.x + swatch + 1.5;
  const maxW = item.w - swatch - 1.5;
  doc.setFontSize(fontSize);
  doc.setFont("helvetica", "bold");
  doc.setTextColor("#171717");
  const nombre = fitText(doc, item.nombre, item.detalle ? maxW * 0.6 : maxW);
  doc.text(nombre, textX, midY, { baseline: "middle" });
  if (!item.detalle) return;

  const nombreW = doc.getTextWidth(nombre) + 2;
  doc.setFont("helvetica", "normal");
  doc.setTextColor(MUTED_TEXT);
  doc.text(fitText(doc, item.detalle, maxW - nombreW), textX + nombreW, midY, {
    baseline: "middle",
  });
};

/** Dibuja la hoja. jsPDF se carga recién acá: no pesa en el arranque. */
export const renderSchedulePdf = async (layout: PdfLayout, title: string) => {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  doc.setProperties({ title, creator: "Horarios UTN" });

  const { grid, days, hourLines, blocks, legend } = layout;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(HEADER_TEXT);
  for (const day of days) {
    doc.text(day.label, day.x + 1, grid.y - 2, { baseline: "bottom" });
  }

  doc.setLineWidth(0.2);
  for (const line of hourLines) {
    doc.setDrawColor(line.label ? GRID_LINE : GRID_HALF_LINE);
    for (const day of days) doc.line(day.x, line.y, day.x + day.w, line.y);
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(MUTED_TEXT);
  for (const line of hourLines) {
    if (!line.label) continue;
    doc.text(line.label, grid.daysX - 1.5, line.y, {
      align: "right",
      baseline: "middle",
    });
  }

  for (const block of blocks) drawBlock(doc, block);
  for (const item of legend.items) {
    drawLegendItem(doc, item, legend.rowHeight, legend.fontSize);
  }

  return doc;
};

/** "horario-utn-perfil-1.pdf" */
export const pdfFileName = (perfil: string) => {
  const slug = slugPerfil(perfil);
  return `horario-utn${slug ? `-${slug}` : ""}.pdf`;
};

/** Arma, dibuja y descarga la hoja. */
export const exportSchedulePdf = async (
  input: PdfLayoutInput,
  perfil: string,
) => {
  const doc = await renderSchedulePdf(
    computePdfLayout(input),
    `Horarios UTN · ${perfil}`,
  );
  doc.save(pdfFileName(perfil));
};
