// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useProfiles } from "./useProfiles";
import { STORAGE_KEY } from "@/lib/profilesStorage";
import type { MateriaByComisionDTO } from "@/types/MateriaByComisionDTO";

vi.mock("sonner", () => ({ toast: { warning: vi.fn(), info: vi.fn() } }));

const SEMESTRE_1 = 1;
const SEMESTRE_2 = 3;

const materia = (nombre: string): MateriaByComisionDTO => ({
  materiaNombre: nombre,
  comisionNombre: "1K1",
  horarios: [{ dia: "Lunes", horaDesde: "08:00", horaHasta: "10:00" }],
});

beforeEach(() => {
  localStorage.clear();
});

describe("useProfiles: aislamiento por semestre", () => {
  it("arranca con un perfil vacío en el semestre por defecto", () => {
    const { result } = renderHook(() => useProfiles());

    expect(result.current.activeSemestreId).toBe(SEMESTRE_1);
    expect(result.current.profiles).toHaveLength(1);
    expect(result.current.materiasSeleccionadas).toEqual([]);
  });

  it("no arrastra materias de un semestre al otro", () => {
    const { result } = renderHook(() => useProfiles());

    act(() => result.current.pushToMateriasSeleccionadas(materia("Análisis")));
    expect(result.current.materiasSeleccionadas).toHaveLength(1);

    act(() => result.current.setActiveSemestreId(SEMESTRE_2));

    expect(result.current.activeSemestreId).toBe(SEMESTRE_2);
    expect(result.current.materiasSeleccionadas).toEqual([]);
  });

  it("conserva el horario al volver al semestre anterior", () => {
    const { result } = renderHook(() => useProfiles());

    act(() => result.current.pushToMateriasSeleccionadas(materia("Análisis")));
    act(() => result.current.setActiveSemestreId(SEMESTRE_2));
    act(() => result.current.pushToMateriasSeleccionadas(materia("Física")));
    act(() => result.current.setActiveSemestreId(SEMESTRE_1));

    expect(result.current.materiasSeleccionadas).toHaveLength(1);
    expect(result.current.materiasSeleccionadas[0].materiaNombre).toBe(
      "Análisis",
    );

    act(() => result.current.setActiveSemestreId(SEMESTRE_2));
    expect(result.current.materiasSeleccionadas[0].materiaNombre).toBe(
      "Física",
    );
  });

  it("crea un perfil vacío la primera vez que se visita un semestre", () => {
    const { result } = renderHook(() => useProfiles());

    act(() => result.current.setActiveSemestreId(SEMESTRE_2));

    expect(result.current.profiles).toHaveLength(1);
    expect(result.current.profiles[0].name).toBe("Predeterminado");
    expect(result.current.activeProfile).not.toBeNull();
  });

  it("mantiene listas de perfiles independientes por semestre", () => {
    const { result } = renderHook(() => useProfiles());

    act(() => result.current.createProfile());
    act(() => result.current.createProfile());
    expect(result.current.profiles).toHaveLength(3);

    act(() => result.current.setActiveSemestreId(SEMESTRE_2));
    expect(result.current.profiles).toHaveLength(1);

    act(() => result.current.setActiveSemestreId(SEMESTRE_1));
    expect(result.current.profiles).toHaveLength(3);
  });

  it("renombrar en un semestre no afecta al otro", () => {
    const { result } = renderHook(() => useProfiles());
    const idEn1C = result.current.profiles[0].id;

    act(() => result.current.renameProfile(idEn1C, "Plan A"));
    act(() => result.current.setActiveSemestreId(SEMESTRE_2));

    expect(result.current.profiles[0].name).toBe("Predeterminado");

    act(() => result.current.setActiveSemestreId(SEMESTRE_1));
    expect(result.current.profiles[0].name).toBe("Plan A");
  });
});

describe("useProfiles: persistencia", () => {
  it("sobrevive a un remount leyendo del localStorage", () => {
    const first = renderHook(() => useProfiles());
    act(() => first.result.current.pushToMateriasSeleccionadas(materia("Alg")));
    act(() => first.result.current.setActiveSemestreId(SEMESTRE_2));
    act(() => first.result.current.pushToMateriasSeleccionadas(materia("Quím")));
    first.unmount();

    const second = renderHook(() => useProfiles());

    expect(second.result.current.activeSemestreId).toBe(SEMESTRE_2);
    expect(second.result.current.materiasSeleccionadas[0].materiaNombre).toBe(
      "Quím",
    );

    act(() => second.result.current.setActiveSemestreId(SEMESTRE_1));
    expect(second.result.current.materiasSeleccionadas[0].materiaNombre).toBe(
      "Alg",
    );
  });

  it("migra un horario guardado en v1 y lo deja intacto", () => {
    const perfilV1 = {
      id: "viejo",
      name: "Mi horario",
      materias: [materia("Análisis")],
      createdAt: 0,
    };
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ profiles: [perfilV1], activeProfileId: "viejo" }),
    );

    const { result } = renderHook(() => useProfiles());

    expect(result.current.activeSemestreId).toBe(SEMESTRE_1);
    expect(result.current.activeProfile?.name).toBe("Mi horario");
    expect(result.current.materiasSeleccionadas).toHaveLength(1);
  });

  it("elimina el último perfil dejando uno vacío en su lugar", () => {
    const { result } = renderHook(() => useProfiles());
    const id = result.current.profiles[0].id;

    act(() => result.current.pushToMateriasSeleccionadas(materia("Análisis")));
    act(() => result.current.deleteProfile(id));

    expect(result.current.profiles).toHaveLength(1);
    expect(result.current.materiasSeleccionadas).toEqual([]);
  });

  it("duplicar copia las materias dentro del mismo semestre", () => {
    const { result } = renderHook(() => useProfiles());
    const id = result.current.profiles[0].id;

    act(() => result.current.pushToMateriasSeleccionadas(materia("Análisis")));
    act(() => result.current.duplicateProfile(id));

    expect(result.current.profiles).toHaveLength(2);
    expect(result.current.activeProfile?.name).toBe("Predeterminado (copia)");
    expect(result.current.materiasSeleccionadas).toHaveLength(1);
  });
});

describe("useProfiles: gestionar perfiles", () => {
  it("mueve un perfil sin cambiar el activo", () => {
    const { result } = renderHook(() => useProfiles());
    act(() => {
      result.current.createProfile();
    });
    act(() => {
      result.current.createProfile();
    });
    const [a, b, c] = result.current.profiles.map((p) => p.id);
    const active = result.current.activeProfile?.id;

    act(() => result.current.moveProfile(c, 0));

    expect(result.current.profiles.map((p) => p.id)).toEqual([c, a, b]);
    expect(result.current.activeProfile?.id).toBe(active);
  });

  it("restaurar devuelve el perfil eliminado a su lugar, una sola vez", () => {
    const { result } = renderHook(() => useProfiles());
    act(() => {
      result.current.createProfile();
    });
    act(() => {
      result.current.createProfile();
    });
    const middle = result.current.profiles[1];

    act(() => result.current.deleteProfile(middle.id));
    expect(result.current.profiles).toHaveLength(2);

    act(() => result.current.restoreProfile(middle, 1));
    act(() => result.current.restoreProfile(middle, 1));

    expect(result.current.profiles.map((p) => p.id)[1]).toBe(middle.id);
    expect(result.current.profiles).toHaveLength(3);
  });
});

describe("useProfiles: configuración de materias", () => {
  it("guarda overrides en el perfil activo y los persiste", () => {
    const { result, unmount } = renderHook(() => useProfiles());
    act(() => result.current.pushToMateriasSeleccionadas(materia("Análisis")));
    act(() =>
      result.current.setMateriaOverride("Análisis", {
        color: "rose",
        nombreCorto: "AM",
      }),
    );
    expect(result.current.overrides).toEqual({
      Análisis: { color: "rose", nombreCorto: "AM" },
    });
    unmount();

    const { result: again } = renderHook(() => useProfiles());
    expect(again.current.overrides.Análisis.color).toBe("rose");
  });

  it("volver un campo a automático lo saca del override", () => {
    const { result } = renderHook(() => useProfiles());
    act(() =>
      result.current.setMateriaOverride("Análisis", { nombreCorto: "AM" }),
    );
    act(() =>
      result.current.setMateriaOverride("Análisis", { nombreCorto: "" }),
    );
    expect(result.current.overrides).toEqual({});
  });

  it("no mezcla overrides entre perfiles", () => {
    const { result } = renderHook(() => useProfiles());
    act(() =>
      result.current.setMateriaOverride("Análisis", { color: "green" }),
    );
    act(() => {
      result.current.createProfile();
    });
    expect(result.current.overrides).toEqual({});
  });

  it("deshacer después de otros cambios no los pisa", () => {
    const { result } = renderHook(() => useProfiles());
    const a = materia("A");
    const b = materia("B");
    act(() => result.current.pushToMateriasSeleccionadas(a));
    const undo = result.current.pushToMateriasSeleccionadas;
    act(() => result.current.popFromMateriasSeleccionadas(a));
    act(() => result.current.pushToMateriasSeleccionadas(b));
    // El callback viejo, como el que guarda un toast.
    act(() => undo(a));
    expect(
      result.current.materiasSeleccionadas.map((m) => m.materiaNombre),
    ).toEqual(["B", "A"]);
  });
});

describe("useProfiles: replaceMateria", () => {
  it("reemplaza en el mismo lugar y mueve el override si cambió el nombre", () => {
    const { result } = renderHook(() => useProfiles());
    const a = materia("A");
    const b = materia("B");
    act(() => result.current.pushManyToMateriasSeleccionadas([a, b]));
    act(() => result.current.setMateriaOverride("A", { color: "rose" }));

    const a2 = { ...a, materiaNombre: "A bis" };
    act(() => result.current.replaceMateria(a, a2));

    expect(result.current.materiasSeleccionadas).toEqual([a2, b]);
    expect(result.current.overrides).toEqual({ "A bis": { color: "rose" } });
  });
});
