declare interface CalendarEvent {
  title: string;
  desc: string;
  startHour: string;
  endHour: string;
  day: string;
  color: string;
  comisionNombre?: string;
  /** Nombre completo, sin la comisión. Identifica a la materia en el perfil. */
  materiaNombre: string;
  /** Lo que se muestra cuando el bloque es angosto y en la imagen exportada. */
  shortTitle: string;
  /**
   * El usuario eligió el nombre corto: entonces se usa en todos lados, no
   * sólo donde no entra el completo.
   */
  customShortTitle?: boolean;
}

declare interface Subject {
  id: string;
  name: string;
  commission: string;
  semester: "Primero" | "Segundo";
  career: string;
  calendar: SubjectEvent[];
}

declare interface SubjectEvent {
  day: Day;
  startHour: string;
  endHour: string;
}
