import { EventColor } from "@/lib/eventColors";
import { MateriaByComisionDTO } from "./MateriaByComisionDTO";

/**
 * Lo que el usuario cambió de una materia. Todo es opcional: sin override la
 * materia usa el color automático, la abreviatura de la base y se ve.
 */
export interface MateriaOverride {
  color?: EventColor;
  /** Lo usan los bloques angostos y la imagen exportada. */
  nombreCorto?: string;
  /** Sigue en el horario (y en la lista) pero no se dibuja en la grilla. */
  oculta?: boolean;
}

export interface Profile {
  id: string;
  name: string;
  materias: MateriaByComisionDTO[];
  createdAt: number;
  /**
   * Por nombre de materia, no por comisión: cambiar de comisión conserva el
   * color y el nombre corto.
   */
  overrides: Record<string, MateriaOverride>;
}
