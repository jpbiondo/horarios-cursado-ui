import { WEEKDAYS } from "../constants";
import { MateriaByComisionDTO } from "../types/MateriaByComisionDTO";
import {
  formatDuration,
  getHourRange,
  getWeeklyMinutes,
  toMinutes,
} from "./schedule";
import { getAbreviacionDia } from "./utils";

const SABADO = WEEKDAYS.indexOf("sáb");

/**
 * Qué días ocupa el perfil, en pocas palabras: "lun a vie", "solo mié",
 * "incluye sábado". El sábado se dice aparte porque es lo que más pesa al
 * comparar dos combinaciones.
 */
export const getDiasRango = (materias: MateriaByComisionDTO[]): string => {
  const dias = new Set<number>();
  for (const materia of materias) {
    for (const h of materia.horarios) {
      const i = WEEKDAYS.indexOf(getAbreviacionDia(h.dia));
      if (i !== -1) dias.add(i);
    }
  }
  if (dias.size === 0) return "";
  if (dias.has(SABADO)) return "incluye sábado";
  const sorted = [...dias].sort((a, b) => a - b);
  const first = WEEKDAYS[sorted[0]];
  const last = WEEKDAYS[sorted[sorted.length - 1]];
  return first === last ? `solo ${first}` : `${first} a ${last}`;
};

/** "6 materias · 21 h · lun a vie", o "Sin materias". */
export const getProfileResumen = (materias: MateriaByComisionDTO[]): string => {
  if (materias.length === 0) return "Sin materias";
  return [
    materias.length === 1 ? "1 materia" : `${materias.length} materias`,
    formatDuration(getWeeklyMinutes(materias)),
    getDiasRango(materias),
  ]
    .filter(Boolean)
    .join(" · ");
};

export interface MiniaturaBloque {
  /** Porcentaje desde arriba de la columna. */
  top: number;
  /** Porcentaje del alto de la columna. */
  height: number;
}

/**
 * Una semana en miniatura: una columna por día (lun a sáb) con un bloque por
 * clase, en porcentajes del rango horario del propio perfil. Sirve para
 * reconocer cada combinación de un vistazo sin leer nombres.
 */
export const getProfileMiniatura = (
  materias: MateriaByComisionDTO[],
): MiniaturaBloque[][] => {
  const cols: MiniaturaBloque[][] = WEEKDAYS.map(() => []);
  if (materias.length === 0) return cols;
  const { start, end } = getHourRange(materias);
  const total = (end - start) * 60;
  for (const materia of materias) {
    for (const h of materia.horarios) {
      const i = WEEKDAYS.indexOf(getAbreviacionDia(h.dia));
      if (i === -1) continue;
      const desde = toMinutes(h.horaDesde) - start * 60;
      const hasta = toMinutes(h.horaHasta) - start * 60;
      if (hasta <= desde) continue;
      cols[i].push({
        top: (desde / total) * 100,
        height: ((hasta - desde) / total) * 100,
      });
    }
  }
  return cols;
};
