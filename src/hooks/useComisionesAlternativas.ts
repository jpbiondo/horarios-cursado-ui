import { useEffect, useMemo, useState } from "react";
import { MateriaByComisionDTO } from "@/types/MateriaByComisionDTO";
import { readCarreraPlan } from "@/lib/carreraPlan";
import { getSuperposicion } from "@/lib/utils";
import { useMaterias } from "./useMaterias";
import { useCarreraMateriasFiltered } from "./useCarreraMateriasFiltered";

/**
 * Las otras comisiones de `materia` que entran en el horario sin ella. Busca
 * sólo mientras `materia` no sea null (el popover abierto).
 */
export function useComisionesAlternativas(
  materia: MateriaByComisionDTO | null,
  semestreId: number,
  seleccionadas: MateriaByComisionDTO[],
) {
  const { fetchMateriaByName } = useMaterias();
  const { carreraMaterias, fetchCarreraMaterias, clearCarreraMaterias, loading } =
    useCarreraMateriasFiltered();
  const [sinPlan, setSinPlan] = useState(false);
  const materiaNombre = materia?.materiaNombre ?? null;

  useEffect(() => {
    clearCarreraMaterias();
    if (!materiaNombre) return;
    const plan = readCarreraPlan();
    setSinPlan(!plan);
    if (!plan) return;
    let cancelled = false;
    fetchMateriaByName(materiaNombre).then((m) => {
      if (cancelled || !m) return;
      fetchCarreraMaterias({
        planId: plan.planId,
        semestreId,
        materiaIds: [m.id],
      });
    });
    return () => {
      cancelled = true;
    };
  }, [materiaNombre, semestreId, fetchMateriaByName, fetchCarreraMaterias, clearCarreraMaterias]);

  const alternativas = useMemo(() => {
    if (!materia) return [];
    const resto = seleccionadas.filter(
      (m) => m.materiaNombre !== materia.materiaNombre,
    );
    return carreraMaterias
      .filter(
        (c) =>
          c.materiaNombre === materia.materiaNombre &&
          c.comisionNombre !== materia.comisionNombre &&
          getSuperposicion(c, resto) === null,
      )
      .sort((a, b) =>
        a.comisionNombre.localeCompare(b.comisionNombre, "es", {
          numeric: true,
        }),
      );
  }, [carreraMaterias, materia, seleccionadas]);

  return { alternativas, loading, sinPlan };
}
