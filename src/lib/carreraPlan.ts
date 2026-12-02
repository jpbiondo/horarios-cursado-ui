/** La carrera y el plan del usuario: se eligen una vez en "Agregar materias". */
export interface CarreraPlan {
  carreraId: number;
  carreraNombre: string;
  planId: number;
  planNombre: string;
}

export const CARRERA_PLAN_KEY = "horarios-carrera-plan";

export const isCarreraPlan = (v: unknown): v is CarreraPlan =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as CarreraPlan).carreraId === "number" &&
  typeof (v as CarreraPlan).planId === "number" &&
  typeof (v as CarreraPlan).carreraNombre === "string" &&
  typeof (v as CarreraPlan).planNombre === "string";

export const readCarreraPlan = (): CarreraPlan | null => {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(CARRERA_PLAN_KEY) ?? "null",
    );
    return isCarreraPlan(parsed) ? parsed : null;
  } catch {
    return null;
  }
};
