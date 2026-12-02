import type { Semestre } from "./types/Semestre";

export const WEEKDAYS = ["lun", "mar", "mié", "jue", "vie", "sáb"];

export const DAY_HOURS = 24;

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
 *
 * `inicio` y `fin` son aproximados del calendario académico y sólo se usan
 * para que los eventos exportados se repitan entre esas fechas. Hay que
 * revisarlos cada año; el usuario igual puede cambiarlos al exportar.
 */
export const SEMESTRES: Semestre[] = [
  {
    id: 1,
    nombre: "1",
    label: "1er semestre",
    short: "1S",
    inicio: { mes: 3, dia: 16 },
    fin: { mes: 7, dia: 4 },
  },
  {
    id: ANUAL_SEMESTRE_ID,
    nombre: "A",
    label: "Anual",
    short: "A",
    inicio: { mes: 3, dia: 16 },
    fin: { mes: 11, dia: 28 },
  },
  {
    id: 3,
    nombre: "2",
    label: "2do semestre",
    short: "2S",
    inicio: { mes: 8, dia: 10 },
    fin: { mes: 11, dia: 28 },
  },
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


/** Repositorio público del front; el menú de info enlaza acá. */
export const REPO_URL = "https://github.com/jpbiondo/horarios-cursado-ui";
