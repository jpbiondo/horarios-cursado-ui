import type { Semestre } from "./types/Semestre";

export const WEEKDAYS = ["lun", "mar", "mié", "jue", "vie", "sáb"];

export const DAY_HOURS = 24;

/**
 * Rango de fechas usado únicamente para generar los eventos recurrentes del
 * export ICS. No afecta a los perfiles guardados.
 */
const CURRENT_YEAR = new Date().getFullYear();
export const SEMESTER_START = new Date(CURRENT_YEAR, 0, 1);
export const SEMESTER_END = new Date(CURRENT_YEAR, 5, 26, 23, 59, 59);

/**
 * ID de la fila de `semestre` que representa a las materias anuales. Estas
 * cursan todo el año, así que se incluyen en la búsqueda de cualquier
 * cuatrimestre.
 */
export const ANUAL_SEMESTRE_ID = 2;

/** Semestre preseleccionado la primera vez que se abre la app. */
export const DEFAULT_SEMESTRE_ID = 1;

/**
 * Las filas de la tabla `semestre`, tal cual están en la base. Son fijas, así
 * que se declaran acá en vez de pedirlas por red en cada arranque. `nombre` es
 * el valor crudo de la columna.
 */
export const SEMESTRES: Semestre[] = [
  { id: 1, nombre: "1", label: "1er semestre", short: "1S" },
  { id: ANUAL_SEMESTRE_ID, nombre: "A", label: "Anual", short: "A" },
  { id: 3, nombre: "2", label: "2do semestre", short: "2S" },
];

/**
 * Los que el usuario puede elegir. Las anuales quedan afuera porque no son un
 * cuatrimestre en sí: se incluyen siempre en la búsqueda, cualquiera sea el
 * cuatrimestre elegido (ver `useCarreraMateriasFiltered`).
 */
export const SEMESTRES_SELECCIONABLES = SEMESTRES.filter(
  (semestre) => semestre.id !== ANUAL_SEMESTRE_ID,
);

/**
 * Único semestre con datos cargados por ahora (id 3 = "2do semestre"; ojo que
 * el id 2 es el anual). Mientras tenga valor, el switcher se ve pero no se
 * puede cambiar y la app fuerza este semestre.
 *
 * Para volver a habilitar el cambio: poner en `null`.
 */
export const SEMESTRE_FIJO_ID: number | null = 3;

/**
 * La sección de consultas todavía no está disponible. En `false` el ítem sigue
 * visible en la navbar pero deshabilitado; la ruta se mantiene viva para que
 * los links ya compartidos no se rompan.
 */
export const CONSULTAS_HABILITADO = false;
