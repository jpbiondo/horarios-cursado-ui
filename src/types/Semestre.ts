export interface Semestre {
  id: number;
  /** Nombre crudo en la base de datos, p. ej. "1" o "2". */
  nombre: string;
  /** Etiqueta larga para desktop, p. ej. "1er cuatrimestre". */
  label: string;
  /** Etiqueta corta para mobile, p. ej. "1C". */
  short: string;
  /**
   * Primer y último día de clases, sin año: se aplican al año en curso. Son
   * los que usa el export a calendario; el usuario puede cambiarlos.
   */
  inicio: DiaDelAnio;
  fin: DiaDelAnio;
}

/** Mes (1-12) y día del mes. */
export interface DiaDelAnio {
  mes: number;
  dia: number;
}
