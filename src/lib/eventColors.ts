/**
 * Paleta de las materias del calendario.
 *
 * Es la única fuente de verdad del color de los eventos: el resto de la UI es
 * neutra a propósito, así el color queda reservado para los datos. Cada entrada
 * define la superficie del bloque y el acento lateral que usan las vistas de
 * lista.
 */
export const EVENT_COLOR_PALETTE = [
  "blue",
  "red",
  "green",
  "orange",
  "purple",
  "cyan",
  "amber",
  "rose",
  "indigo",
  "emerald",
] as const;

export type EventColor = (typeof EVENT_COLOR_PALETTE)[number];

/** Superficie del bloque: fondo translúcido, borde y texto legible en ambos temas. */
export const EVENT_COLOR_CLASSES: Record<string, string> = {
  blue: "bg-blue-500/25 border-blue-500 text-blue-900 dark:text-blue-100",
  red: "bg-red-500/25 border-red-500 text-red-900 dark:text-red-100",
  green: "bg-green-500/25 border-green-500 text-green-900 dark:text-green-100",
  orange:
    "bg-orange-500/25 border-orange-500 text-orange-900 dark:text-orange-100",
  purple:
    "bg-purple-500/25 border-purple-500 text-purple-900 dark:text-purple-100",
  cyan: "bg-cyan-500/25 border-cyan-500 text-cyan-900 dark:text-cyan-100",
  amber: "bg-amber-500/25 border-amber-500 text-amber-900 dark:text-amber-100",
  rose: "bg-rose-500/25 border-rose-500 text-rose-900 dark:text-rose-100",
  indigo:
    "bg-indigo-500/25 border-indigo-500 text-indigo-900 dark:text-indigo-100",
  emerald:
    "bg-emerald-500/25 border-emerald-500 text-emerald-900 dark:text-emerald-100",
};

/** Acento lateral de las tarjetas en las vistas de lista (mobile y consultas). */
export const EVENT_ACCENT_CLASSES: Record<string, string> = {
  blue: "border-l-4 border-l-blue-500",
  red: "border-l-4 border-l-red-500",
  green: "border-l-4 border-l-green-500",
  orange: "border-l-4 border-l-orange-500",
  purple: "border-l-4 border-l-purple-500",
  cyan: "border-l-4 border-l-cyan-500",
  amber: "border-l-4 border-l-amber-500",
  rose: "border-l-4 border-l-rose-500",
  indigo: "border-l-4 border-l-indigo-500",
  emerald: "border-l-4 border-l-emerald-500",
};

export const NEUTRAL_EVENT_SURFACE =
  "bg-neutral/20 border-neutral text-neutral-content";
export const NEUTRAL_EVENT_ACCENT = "border-l-4 border-l-neutral-500";

export const getEventSurface = (color: string) =>
  EVENT_COLOR_CLASSES[color] ?? NEUTRAL_EVENT_SURFACE;

export const getEventAccent = (color: string) =>
  EVENT_ACCENT_CLASSES[color] ?? NEUTRAL_EVENT_ACCENT;
