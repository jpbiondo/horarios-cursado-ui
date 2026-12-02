import { MateriaByComisionDTO } from "../types/MateriaByComisionDTO";
import { ComisionFindAllDTO } from "../types/ComisionFindAllDTO";
import { formatDuration } from "./schedule";
import { getSuperposicion, haySuperposicionHorarios } from "./utils";

/** "3K1", "2k10": año, letra de la especialidad y número. */
export const COMISION_PATTERN = /^\d[a-z]\d+$/i;

export const esComision = (query: string) => COMISION_PATTERN.test(query.trim());

/** "3k1" y "3K01" son la misma comisión: el número se compara sin ceros. */
const claveComision = (nombre: string) => {
  const match = /^(\d)([a-z])0*(\d+)$/i.exec(nombre.trim());
  return match ? `${match[1]}${match[2]}${match[3]}`.toUpperCase() : null;
};

export const coincideComision = (query: string, nombre: string) => {
  const clave = claveComision(query);
  if (clave === null) return false;
  return clave === claveComision(nombre);
};

export const normalizeText = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/** El año sale del primer carácter de la comisión; las que no empiezan con un número no tienen. */
export const getAnioComision = (nombre: string): number | null => {
  const n = Number.parseInt(nombre.charAt(0), 10);
  return Number.isNaN(n) ? null : n;
};

/**
 * Las comisiones vienen sin ordenar de la base, y alfabéticamente "10K1"
 * quedaría antes que "2K1".
 */
export const sortComisiones = <T extends { nombre: string }>(comisiones: T[]) =>
  [...comisiones].sort((a, b) => {
    const anioA = Number.parseInt(a.nombre, 10);
    const anioB = Number.parseInt(b.nombre, 10);
    const ka = Number.isNaN(anioA) ? Number.POSITIVE_INFINITY : anioA;
    const kb = Number.isNaN(anioB) ? Number.POSITIVE_INFINITY : anioB;
    if (ka !== kb) return ka - kb;
    return a.nombre.localeCompare(b.nombre, "es", { numeric: true });
  });

/** Chip de año. `null` agrupa las comisiones que no empiezan con un número. */
export type AnioChip = number | null;

export const getAniosDisponibles = (
  comisiones: ComisionFindAllDTO[],
): AnioChip[] => {
  const anios = new Set<AnioChip>();
  for (const c of comisiones) anios.add(getAnioComision(c.nombre));
  return [...anios].sort((a, b) => {
    if (a === null) return 1;
    if (b === null) return -1;
    return a - b;
  });
};

/** El año que más se repite entre las materias que ya tiene el perfil. */
export const getAnioPredominante = (
  materias: MateriaByComisionDTO[],
): number | null => {
  const count = new Map<number, number>();
  for (const m of materias) {
    const anio = getAnioComision(m.comisionNombre);
    if (anio !== null) count.set(anio, (count.get(anio) ?? 0) + 1);
  }
  let best: number | null = null;
  let bestCount = 0;
  for (const [anio, n] of count) {
    if (n > bestCount || (n === bestCount && best !== null && anio < best)) {
      best = anio;
      bestCount = n;
    }
  }
  return best;
};

export const resultKey = (m: MateriaByComisionDTO) =>
  `${m.materiaNombre}|${m.comisionNombre}`;

export type EstadoResultado =
  | { kind: "agregada" }
  | { kind: "otra-comision"; comision: string }
  | { kind: "choca"; con: string; minutos: number; conMarcada: boolean }
  | { kind: "entra" };

/**
 * Qué pasa si se agrega `resultado`, calculado antes de agregarlo: contra lo
 * que ya está en el horario y contra lo que ya se marcó en el panel.
 */
export const getEstadoResultado = (
  resultado: MateriaByComisionDTO,
  seleccionadas: MateriaByComisionDTO[],
  marcadas: MateriaByComisionDTO[] = [],
): EstadoResultado => {
  if (seleccionadas.some((m) => resultKey(m) === resultKey(resultado))) {
    return { kind: "agregada" };
  }
  const misma = seleccionadas.find(
    (m) => m.materiaNombre === resultado.materiaNombre,
  );
  if (misma) return { kind: "otra-comision", comision: misma.comisionNombre };

  const otrasMarcadas = marcadas.filter(
    (m) => resultKey(m) !== resultKey(resultado),
  );
  const contra = [...seleccionadas, ...otrasMarcadas];
  if (haySuperposicionHorarios(resultado, contra)) {
    const peor = getSuperposicion(resultado, contra)!;
    return {
      kind: "choca",
      con: peor.materia.materiaNombre,
      minutos: peor.minutos,
      conMarcada: !seleccionadas.includes(peor.materia),
    };
  }
  return { kind: "entra" };
};

export const describeEstado = (estado: EstadoResultado): string => {
  switch (estado.kind) {
    case "agregada":
      return "Ya está en tu horario";
    case "otra-comision":
      return `Ya la cursás en ${estado.comision}`;
    case "choca":
      return `Choca ${formatDuration(estado.minutos)} con ${estado.con}${estado.conMarcada ? " (marcada)" : ""}`;
    case "entra":
      return "Entra";
  }
};
