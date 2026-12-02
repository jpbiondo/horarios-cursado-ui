import { useCallback, useRef, useState } from "react";
import { ANUAL_SEMESTRE_ID } from "../constants";
import { supabase } from "../lib/supabase";
import type { MateriaByComisionDTO } from "../types/MateriaByComisionDTO";
import type { CarreraMateriaComisionHorario } from "../types/Carrera";

const SELECT =
  "id, materia_id, materia(nombre, abreviatura), carrera_plan_comision(nombre), carrera_plan_comision_materia_horario(hora_inicio, hora_fin, dia(nombre))";

type Row = {
  id: number;
  materia_id: number | null;
  materia: { nombre: string | null; abreviatura: string | null } | null;
  carrera_plan_comision: { nombre: string | null } | null;
  carrera_plan_comision_materia_horario: {
    hora_inicio: string | null;
    hora_fin: string | null;
    dia: { nombre: string } | null;
  }[];
};

function toHorario(h: {
  hora_inicio: string | null;
  hora_fin: string | null;
  dia: { nombre: string } | null;
}): CarreraMateriaComisionHorario {
  const trim = (t: string | null) =>
    t ? (t.length > 5 ? t.substring(0, 5) : t) : "";
  return {
    dia: h.dia?.nombre ?? "",
    horaDesde: trim(h.hora_inicio) || "00:00",
    horaHasta: trim(h.hora_fin) || "00:00",
  };
}

function toDto(r: Row): MateriaByComisionDTO {
  return {
    comisionNombre: r.carrera_plan_comision?.nombre ?? "",
    materiaNombre: r.materia?.nombre ?? "",
    materiaNombreAbrev: r.materia?.abreviatura ?? "",
    horarios: (r.carrera_plan_comision_materia_horario ?? []).map(toHorario),
  };
}

export interface CarreraMateriasQuery {
  planId: number;
  semestreId: number;
  /** Todas las materias de estas comisiones. */
  comisionIds?: number[];
  /** Todas las comisiones de estas materias. */
  materiaIds?: number[];
}

export const useCarreraMateriasFiltered = () => {
  const [carreraMaterias, setCarreraMaterias] = useState<
    MateriaByComisionDTO[]
  >([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  // Si el usuario sigue tipeando, una respuesta vieja puede llegar después de
  // una nueva. Sólo vale la del último pedido.
  const lastRequest = useRef(0);

  const fetchCarreraMaterias = useCallback(
    async ({ planId, semestreId, comisionIds, materiaIds }: CarreraMateriasQuery) => {
      const requestId = ++lastRequest.current;
      if (!comisionIds?.length && !materiaIds?.length) {
        setCarreraMaterias([]);
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        setError(null);

        let query = supabase
          .from("carrera_plan_comision_materia")
          .select(SELECT)
          .eq("carrera_plan_id", planId)
          // Las materias anuales cursan todo el año, así que aparecen en
          // cualquier cuatrimestre.
          .or(
            `semestre_id.eq.${semestreId},semestre_id.eq.${ANUAL_SEMESTRE_ID}`,
          );
        if (comisionIds?.length) {
          query = query.in("carrera_plan_comision_id", comisionIds);
        }
        if (materiaIds?.length) {
          query = query.in("materia_id", materiaIds);
        }

        const { data: rows, error: rowsErr } = await query;
        if (requestId !== lastRequest.current) return;
        if (rowsErr) throw rowsErr;
        setCarreraMaterias((rows ?? []).map((r: Row) => toDto(r)));
      } catch {
        if (requestId !== lastRequest.current) return;
        setError("Error al buscar materias");
        setCarreraMaterias([]);
      } finally {
        if (requestId === lastRequest.current) setLoading(false);
      }
    },
    [],
  );

  const clearCarreraMaterias = useCallback(() => {
    lastRequest.current++;
    setCarreraMaterias([]);
    setLoading(false);
  }, []);

  return {
    carreraMaterias,
    fetchCarreraMaterias,
    clearCarreraMaterias,
    loading,
    error,
  };
};
