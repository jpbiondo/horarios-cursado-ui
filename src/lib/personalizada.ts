import { MateriaByComisionDTO } from "../types/MateriaByComisionDTO";
import { NOMBRE_CORTO_MAX } from "./profilesStorage";
import { toMinutes } from "./schedule";
import { getAbreviacionDia } from "./utils";

/** Los días que tienen columna en la grilla, como los guarda la base. */
export const DIAS_SEMANA = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
] as const;

export interface HorarioBorrador {
  /** Estable mientras se edita: las filas se reordenan sin perder el foco. */
  id: string;
  dia: string;
  desde: string;
  /** "00:00" es la medianoche del final del día, no el principio. */
  hasta: string;
}

export interface PersonalizadaBorrador {
  nombre: string;
  corto: string;
  horarios: HorarioBorrador[];
  nota: string;
}

export const NOMBRE_PERSONALIZADA_MAX = 60;
export const NOTA_MAX = 120;

/** Las personalizadas van de las 08:00 a la medianoche. */
export const HORA_MINIMA = "08:00";
const MIN_MINUTOS = 8 * 60;
const MAX_MINUTOS = 24 * 60;

/** Cómo se guarda la medianoche como fin: la grilla y el .ics cuentan 24:00. */
const MEDIANOCHE = "24:00";

let nextId = 0;
const newId = () => `h${++nextId}`;

/** Un horario nuevo arranca con las mismas horas que el último, al día siguiente. */
export const nextHorario = (prev?: HorarioBorrador): HorarioBorrador => {
  if (!prev)
    return { id: newId(), dia: "Lunes", desde: "09:00", hasta: "11:00" };
  const i = DIAS_SEMANA.indexOf(prev.dia as (typeof DIAS_SEMANA)[number]);
  return {
    id: newId(),
    dia: DIAS_SEMANA[(i + 1) % DIAS_SEMANA.length],
    desde: prev.desde,
    hasta: prev.hasta,
  };
};

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

const diaIndex = (dia: string) => {
  const i = DIAS_SEMANA.indexOf(dia as (typeof DIAS_SEMANA)[number]);
  return i === -1 ? DIAS_SEMANA.length : i;
};

/** Minutos del fin: "00:00" cuenta como la medianoche del final del día. */
export const finEnMinutos = (hasta: string) =>
  hasta === "00:00" ? MAX_MINUTOS : toMinutes(hasta);

/** Por día de la semana y, dentro del día, por hora de inicio. */
export const ordenarHorarios = (horarios: HorarioBorrador[]) =>
  [...horarios].sort(
    (a, b) =>
      diaIndex(a.dia) - diaIndex(b.dia) ||
      (toMinutes(a.desde) || MAX_MINUTOS) - (toMinutes(b.desde) || MAX_MINUTOS),
  );

export const ERROR_HORAS_INCOMPLETAS = "Completá las horas";

/** El error de un horario solo, o `null` si está bien. */
export const validarHorario = (h: HorarioBorrador): string | null => {
  if (!HHMM.test(h.desde) || !HHMM.test(h.hasta))
    return ERROR_HORAS_INCOMPLETAS;
  const desde = toMinutes(h.desde);
  const hasta = finEnMinutos(h.hasta);
  if (desde < MIN_MINUTOS)
    return `Tiene que empezar a las ${HORA_MINIMA} o después`;
  if (hasta < MIN_MINUTOS) return "Tiene que terminar a las 00:00 como máximo";
  if (hasta <= desde) return "Tiene que terminar después de empezar";
  return null;
};

/**
 * El error de cada horario, por id: los de cada uno solo y, entre los que
 * están bien, dos del mismo día que se pisan.
 */
export const validarHorarios = (
  horarios: HorarioBorrador[],
): Map<string, string> => {
  const errores = new Map<string, string>();
  for (const h of horarios) {
    const error = validarHorario(h);
    if (error) errores.set(h.id, error);
  }
  const validos = horarios.filter((h) => !errores.has(h.id));
  for (const h of validos) {
    const pisa = validos.some(
      (o) =>
        o.id !== h.id &&
        o.dia === h.dia &&
        toMinutes(o.desde) < finEnMinutos(h.hasta) &&
        toMinutes(h.desde) < finEnMinutos(o.hasta),
    );
    if (pisa)
      errores.set(h.id, `Se pisa con otro horario del ${h.dia.toLowerCase()}`);
  }
  return errores;
};

/**
 * El error del nombre, o `null`. Dos materias con el mismo nombre
 * compartirían color y nombre corto, que se guardan por nombre.
 */
export const validarNombre = (
  nombre: string,
  existentes: MateriaByComisionDTO[],
): string | null => {
  const trimmed = nombre.trim();
  if (!trimmed) return "Ponele un nombre";
  const lower = trimmed.toLocaleLowerCase("es");
  if (existentes.some((m) => m.materiaNombre.toLocaleLowerCase("es") === lower))
    return "Ya tenés una materia con ese nombre";
  return null;
};

/** El primer error del formulario, o `null` si se puede guardar. */
export const validarPersonalizada = (
  b: PersonalizadaBorrador,
  existentes: MateriaByComisionDTO[],
): string | null => {
  const nombre = validarNombre(b.nombre, existentes);
  if (nombre) return nombre;
  if (b.horarios.length === 0) return "Agregá al menos un horario";
  const [primero] = validarHorarios(ordenarHorarios(b.horarios)).values();
  return primero ?? null;
};

/** El borrador con el que se edita una personalizada ya agregada. */
export const borradorFromMateria = (
  m: MateriaByComisionDTO,
): PersonalizadaBorrador => ({
  nombre: m.materiaNombre,
  corto: m.materiaNombreAbrev ?? "",
  horarios: ordenarHorarios(
    m.horarios.map((h) => {
      const hasta = h.horaHasta.substring(0, 5);
      return {
        id: newId(),
        dia: h.dia,
        desde: h.horaDesde.substring(0, 5),
        hasta: hasta === MEDIANOCHE ? "00:00" : hasta,
      };
    }),
  ),
  nota: m.nota ?? "",
});

export const buildPersonalizada = (
  b: PersonalizadaBorrador,
): MateriaByComisionDTO => {
  const corto = b.corto.trim().slice(0, NOMBRE_CORTO_MAX);
  const nota = b.nota.trim();
  return {
    materiaNombre: b.nombre.trim(),
    comisionNombre: "",
    ...(corto && { materiaNombreAbrev: corto }),
    horarios: ordenarHorarios(b.horarios).map((h) => ({
      dia: h.dia,
      horaDesde: h.desde,
      horaHasta: h.hasta === "00:00" ? MEDIANOCHE : h.hasta,
    })),
    personalizada: true,
    ...(nota && { nota }),
  };
};

/**
 * La peor superposición de los horarios del borrador con las materias del
 * perfil, sin tolerancia: lo personal (el trabajo) no se puede pisar ni un
 * poco. `null` si no choca con nada.
 */
export const getChoquePersonalizada = (
  horarios: HorarioBorrador[],
  existentes: MateriaByComisionDTO[],
): { materia: string; minutos: number } | null => {
  let peor: { materia: string; minutos: number } | null = null;
  for (const h of horarios) {
    if (validarHorario(h)) continue;
    const dia = getAbreviacionDia(h.dia);
    const desde = toMinutes(h.desde);
    const hasta = finEnMinutos(h.hasta);
    for (const m of existentes) {
      for (const otro of m.horarios) {
        if (getAbreviacionDia(otro.dia) !== dia) continue;
        const minutos =
          Math.min(hasta, toMinutes(otro.horaHasta)) -
          Math.max(desde, toMinutes(otro.horaDesde));
        if (minutos > 0 && (!peor || minutos > peor.minutos)) {
          peor = { materia: m.materiaNombre, minutos };
        }
      }
    }
  }
  return peor;
};
