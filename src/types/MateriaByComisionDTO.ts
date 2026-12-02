import { CarreraMateriaComisionHorario } from "./Carrera";

export interface MateriaByComisionDTO {
  /** Vacío en las materias personalizadas: no tienen comisión. */
  comisionNombre: string;
  materiaNombre: string;
  materiaNombreAbrev?: string;
  horarios: CarreraMateriaComisionHorario[];
  /**
   * La cargó el usuario a mano (una electiva de otra facultad, un idioma, el
   * trabajo): no viene de la base.
   */
  personalizada?: boolean;
  /**
   * Sólo en las de la base cuyo horario corrigió el usuario (porque la base
   * lo tiene mal): los horarios que trae la base, para poder volver a ellos.
   */
  horariosOriginales?: CarreraMateriaComisionHorario[];
  /** Aula o nota libre; sólo la tienen las personalizadas. */
  nota?: string;
}
