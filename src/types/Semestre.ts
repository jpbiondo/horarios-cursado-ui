export interface Semestre {
  id: number;
  /** Nombre crudo en la base de datos, p. ej. "1" o "2". */
  nombre: string;
  /** Etiqueta larga para desktop, p. ej. "1er cuatrimestre". */
  label: string;
  /** Etiqueta corta para mobile, p. ej. "1C". */
  short: string;
}
