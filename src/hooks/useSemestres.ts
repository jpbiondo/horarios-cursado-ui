import { useCallback, useState } from "react";
import { supabase } from "../lib/supabase";
import { ANUAL_SEMESTRE_ID, SEMESTRE_LABELS } from "../constants";
import type { Semestre } from "../types/Semestre";

/**
 * Trae los cuatrimestres seleccionables. Las materias anuales se excluyen
 * porque no son un cuatrimestre en sí: se incluyen siempre en la búsqueda,
 * cualquiera sea el semestre elegido.
 */
export const useSemestres = () => {
  const [semestres, setSemestres] = useState<Semestre[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSemestres = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("semestre")
        .select("id, nombre")
        .neq("id", ANUAL_SEMESTRE_ID);
      if (err) throw err;

      const parsed = (data ?? [])
        .map((row) => {
          const nombre = row.nombre ?? String(row.id);
          const labels = SEMESTRE_LABELS[nombre];
          return {
            id: row.id,
            nombre,
            label: labels?.label ?? nombre,
            short: labels?.short ?? nombre,
          };
        })
        .sort((a, b) => a.id - b.id);

      setSemestres(parsed);
    } catch {
      setError("Error al cargar los semestres");
    } finally {
      setLoading(false);
    }
  }, []);

  return { semestres, fetchSemestres, loading, error };
};
