import { CarreraMateriaComisionHorario } from "../types/Carrera";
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

/**
 * El error de un horario solo, o `null` si está bien. `horaMinima` es la
 * primera hora en la que puede empezar ("HH:MM").
 */
export const validarHorario = (
  h: HorarioBorrador,
  horaMinima: string = HORA_MINIMA,
): string | null => {
  if (!HHMM.test(h.desde) || !HHMM.test(h.hasta))
    return ERROR_HORAS_INCOMPLETAS;
  const desde = toMinutes(h.desde);
  const hasta = finEnMinutos(h.hasta);
  const minimo = toMinutes(horaMinima);
  if (desde < minimo) return `Tiene que empezar a las ${horaMinima} o después`;
  if (hasta < minimo) return "Tiene que terminar a las 00:00 como máximo";
  if (hasta <= desde) return "Tiene que terminar después de empezar";
  return null;
};

/**
 * El error de cada horario, por id: los de cada uno solo y, entre los que
 * están bien, dos del mismo día que se pisan.
 */
export const validarHorarios = (
  horarios: HorarioBorrador[],
  horaMinima: string = HORA_MINIMA,
): Map<string, string> => {
  const errores = new Map<string, string>();
  for (const h of horarios) {
    const error = validarHorario(h, horaMinima);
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

/** El error de los horarios de una materia de la base al corregirlos. */
export const validarCorreccion = (
  horarios: HorarioBorrador[],
  horaMinima: string,
): string | null => {
  if (horarios.length === 0) return "Agregá al menos un horario";
  const [primero] = validarHorarios(
    ordenarHorarios(horarios),
    horaMinima,
  ).values();
  return primero ?? null;
};

const sinAcentos = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/**
 * El día como lo usa el formulario: la base podría escribirlo distinto
 * ("MIERCOLES"), y el selector sólo conoce los de `DIAS_SEMANA`.
 */
const normalizarDia = (dia: string) =>
  DIAS_SEMANA.find((d) => sinAcentos(d) === sinAcentos(dia)) ?? dia;

/** El borrador con el que se edita una materia ya agregada. */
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
        dia: normalizarDia(h.dia),
        desde: h.horaDesde.substring(0, 5),
        hasta: hasta === MEDIANOCHE ? "00:00" : hasta,
      };
    }),
  ),
  nota: m.nota ?? "",
});

const buildHorarios = (
  horarios: HorarioBorrador[],
): CarreraMateriaComisionHorario[] =>
  ordenarHorarios(horarios).map((h) => ({
    dia: h.dia,
    horaDesde: h.desde,
    horaHasta: h.hasta === "00:00" ? MEDIANOCHE : h.hasta,
  }));

export const buildPersonalizada = (
  b: PersonalizadaBorrador,
): MateriaByComisionDTO => {
  const corto = b.corto.trim().slice(0, NOMBRE_CORTO_MAX);
  const nota = b.nota.trim();
  return {
    materiaNombre: b.nombre.trim(),
    comisionNombre: "",
    ...(corto && { materiaNombreAbrev: corto }),
    horarios: buildHorarios(b.horarios),
    personalizada: true,
    ...(nota && { nota }),
  };
};

/** "08:15:00" y "08:15" son la misma hora. */
const claveHorarios = (horarios: CarreraMateriaComisionHorario[]) =>
  horarios
    .map(
      (h) =>
        `${sinAcentos(h.dia)} ${h.horaDesde.substring(0, 5)} ${h.horaHasta.substring(0, 5)}`,
    )
    .sort()
    .join("|");

/** Los horarios que trae la base, aunque se hayan corregido. */
export const getHorariosOriginales = (m: MateriaByComisionDTO) =>
  m.horariosOriginales ?? m.horarios;

/**
 * La materia de la base con los horarios corregidos por el usuario. Guarda
 * los de la base para poder volver a ellos; si la corrección los deja igual,
 * vuelve a ser la materia de la base tal cual.
 */
export const corregirHorarios = (
  m: MateriaByComisionDTO,
  horarios: HorarioBorrador[],
): MateriaByComisionDTO => {
  const originales = getHorariosOriginales(m);
  const nuevos = buildHorarios(horarios);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { horariosOriginales: _, ...resto } = m;
  if (claveHorarios(nuevos) === claveHorarios(originales))
    return { ...resto, horarios: originales };
  return { ...resto, horarios: nuevos, horariosOriginales: originales };
};

/** La materia de la base con los horarios que trae la base. */
export const restaurarHorarios = (
  m: MateriaByComisionDTO,
): MateriaByComisionDTO => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { horariosOriginales: _, ...resto } = m;
  return { ...resto, horarios: getHorariosOriginales(m) };
};

/**
 * Desde qué hora se puede corregir una materia de la base: las 08:00, o
 * antes si la base ya la tiene más temprano (en hora entera).
 */
export const horaMinimaCorreccion = (m: MateriaByComisionDTO): string => {
  const primera = Math.min(
    MIN_MINUTOS,
    ...getHorariosOriginales(m).map((h) => toMinutes(h.horaDesde)),
  );
  return `${String(Math.floor(primera / 60)).padStart(2, "0")}:00`;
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
    if (validarHorario(h, "00:00")) continue;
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
