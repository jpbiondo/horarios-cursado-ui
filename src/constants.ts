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
 * Etiquetas para mostrar los semestres. La clave es `semestre.nombre` tal como
 * está en la base de datos; si aparece un nombre desconocido se muestra el
 * valor crudo.
 */
export const SEMESTRE_LABELS: Record<string, { label: string; short: string }> =
  {
    "1": { label: "1er cuatrimestre", short: "1C" },
    "2": { label: "2do cuatrimestre", short: "2C" },
  };
