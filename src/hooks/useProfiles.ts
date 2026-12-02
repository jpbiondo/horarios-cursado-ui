import { MateriaByComisionDTO } from "@/types/MateriaByComisionDTO";
import { MateriaOverride, Profile } from "@/types/Profile";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  createEmptySemestre,
  createProfile as buildProfile,
  getSemestreProfiles,
  parseProfilesStorage,
  ProfilesStorage,
  SemestreProfiles,
  STORAGE_KEY,
} from "@/lib/profilesStorage";

function loadStorage() {
  try {
    return parseProfilesStorage(localStorage.getItem(STORAGE_KEY));
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return parseProfilesStorage(null);
  }
}

function saveStorage(storage: ProfilesStorage): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(storage));
}

const activeBucketOf = (storage: ProfilesStorage) =>
  getSemestreProfiles(storage, storage.activeSemestreId);

const activeProfileOf = (bucket: SemestreProfiles): Profile | null =>
  bucket.profiles.find((p) => p.id === bucket.activeProfileId) ??
  bucket.profiles[0] ??
  null;

const withActiveBucket = (
  storage: ProfilesStorage,
  bucket: SemestreProfiles,
): ProfilesStorage => ({
  ...storage,
  semestres: { ...storage.semestres, [storage.activeSemestreId]: bucket },
});

const sameMateria = (a: MateriaByComisionDTO, b: MateriaByComisionDTO) =>
  a.materiaNombre === b.materiaNombre && a.comisionNombre === b.comisionNombre;

export function useProfiles() {
  const [state, setState] = useState(loadStorage);
  const hasShownRecoveryToast = useRef(false);

  const storage = state.storage;
  const activeSemestreId = storage.activeSemestreId;

  useEffect(() => {
    if (state.hadRecoveryError && !hasShownRecoveryToast.current) {
      hasShownRecoveryToast.current = true;
      toast.warning(
        "Los datos de perfiles se restauraron tras un error. Verifica tu horario.",
      );
    }
  }, [state.hadRecoveryError]);

  /**
   * Toda escritura parte del estado más reciente, no del de este render. Así
   * una acción diferida (el "Deshacer" de un toast) no pisa lo que pasó entre
   * medio.
   */
  const update = useCallback(
    (fn: (prev: ProfilesStorage) => ProfilesStorage) => {
      setState((prev) => {
        const next = fn(prev.storage);
        if (next === prev.storage) return prev;
        saveStorage(next);
        return { ...prev, storage: next };
      });
    },
    [],
  );

  // Un semestre visitado por primera vez arranca con un perfil vacío.
  useEffect(() => {
    if (storage.semestres[activeSemestreId]) return;
    update((prev) =>
      prev.semestres[prev.activeSemestreId]
        ? prev
        : withActiveBucket(prev, createEmptySemestre()),
    );
  }, [storage, activeSemestreId, update]);

  const activeSemestre = useMemo(
    () => getSemestreProfiles(storage, activeSemestreId),
    [storage, activeSemestreId],
  );

  const profiles = activeSemestre.profiles;
  const activeProfile = useMemo(
    () => activeProfileOf(activeSemestre),
    [activeSemestre],
  );

  const materiasSeleccionadas = useMemo(
    () => activeProfile?.materias ?? [],
    [activeProfile],
  );
  const overrides = useMemo(
    () => activeProfile?.overrides ?? {},
    [activeProfile],
  );

  const setActiveSemestreId = useCallback(
    (semestreId: number) => {
      update((prev) =>
        prev.activeSemestreId === semestreId
          ? prev
          : { ...prev, activeSemestreId: semestreId },
      );
    },
    [update],
  );

  /** Aplica `fn` al perfil activo del semestre activo, en su versión más reciente. */
  const updateActiveProfile = useCallback(
    (fn: (profile: Profile) => Profile) => {
      update((prev) => {
        const bucket = activeBucketOf(prev);
        const profile = activeProfileOf(bucket);
        if (!profile) return prev;
        return withActiveBucket(prev, {
          ...bucket,
          profiles: bucket.profiles.map((p) =>
            p.id === profile.id ? fn(p) : p,
          ),
        });
      });
    },
    [update],
  );

  const updateActiveProfileMaterias = useCallback(
    (updater: (prev: MateriaByComisionDTO[]) => MateriaByComisionDTO[]) => {
      updateActiveProfile((p) => ({ ...p, materias: updater(p.materias) }));
    },
    [updateActiveProfile],
  );

  const pushToMateriasSeleccionadas = useCallback(
    (nuevaMateria: MateriaByComisionDTO) => {
      updateActiveProfileMaterias((prev) =>
        prev.some((m) => sameMateria(m, nuevaMateria))
          ? prev
          : [...prev, nuevaMateria],
      );
    },
    [updateActiveProfileMaterias],
  );

  const pushManyToMateriasSeleccionadas = useCallback(
    (nuevasMaterias: MateriaByComisionDTO[]) => {
      updateActiveProfileMaterias((prev) => [
        ...prev,
        ...nuevasMaterias.filter(
          (nueva) => !prev.some((m) => sameMateria(m, nueva)),
        ),
      ]);
    },
    [updateActiveProfileMaterias],
  );

  const popFromMateriasSeleccionadas = useCallback(
    (materia: MateriaByComisionDTO) => {
      updateActiveProfileMaterias((prev) =>
        prev.filter((m) => !sameMateria(m, materia)),
      );
    },
    [updateActiveProfileMaterias],
  );

  const popManyFromMateriasSeleccionadas = useCallback(
    (materias: MateriaByComisionDTO[]) => {
      updateActiveProfileMaterias((prev) =>
        prev.filter((m) => !materias.some((x) => sameMateria(m, x))),
      );
    },
    [updateActiveProfileMaterias],
  );

  /** Reemplaza la lista entera; lo usa el "Deshacer" de quitar todas. */
  const setMateriasSeleccionadas = useCallback(
    (materias: MateriaByComisionDTO[]) => {
      updateActiveProfileMaterias(() => materias);
    },
    [updateActiveProfileMaterias],
  );

  /**
   * Cambia una materia por otra en el mismo lugar de la lista (editar una
   * personalizada). Si cambió el nombre, su color y nombre corto la siguen.
   */
  const replaceMateria = useCallback(
    (prevMateria: MateriaByComisionDTO, nextMateria: MateriaByComisionDTO) => {
      updateActiveProfile((p) => {
        if (!p.materias.some((m) => sameMateria(m, prevMateria))) return p;
        const materias = p.materias.map((m) =>
          sameMateria(m, prevMateria) ? nextMateria : m,
        );
        const from = prevMateria.materiaNombre;
        const to = nextMateria.materiaNombre;
        if (from === to || !p.overrides[from]) return { ...p, materias };
        const overrides = { ...p.overrides, [to]: p.overrides[from] };
        delete overrides[from];
        return { ...p, materias, overrides };
      });
    },
    [updateActiveProfile],
  );

  const deleteAllMateriasSeleccionadas = useCallback(() => {
    updateActiveProfileMaterias(() => []);
  }, [updateActiveProfileMaterias]);

  /**
   * Cambia color o nombre corto de una materia. `undefined` en un
   * campo lo vuelve al valor automático.
   */
  const setMateriaOverride = useCallback(
    (materiaNombre: string, patch: Partial<MateriaOverride>) => {
      updateActiveProfile((p) => {
        const merged: MateriaOverride = {
          ...p.overrides[materiaNombre],
          ...patch,
        };
        const clean = Object.fromEntries(
          Object.entries(merged).filter(
            ([, v]) => v !== undefined && v !== false && v !== "",
          ),
        ) as MateriaOverride;
        const overrides = { ...p.overrides };
        if (Object.keys(clean).length === 0) delete overrides[materiaNombre];
        else overrides[materiaNombre] = clean;
        return { ...p, overrides };
      });
    },
    [updateActiveProfile],
  );

  const setActiveProfile = useCallback(
    (id: string) => {
      update((prev) => {
        const bucket = activeBucketOf(prev);
        if (!bucket.profiles.some((p) => p.id === id)) return prev;
        return withActiveBucket(prev, { ...bucket, activeProfileId: id });
      });
    },
    [update],
  );

  const createProfile = useCallback(() => {
    const newProfile = buildProfile(`Perfil ${profiles.length + 1}`);
    update((prev) => {
      const bucket = activeBucketOf(prev);
      return withActiveBucket(prev, {
        profiles: [...bucket.profiles, newProfile],
        activeProfileId: newProfile.id,
      });
    });
    return newProfile;
  }, [profiles.length, update]);

  const deleteProfile = useCallback(
    (id: string) => {
      update((prev) => {
        const bucket = activeBucketOf(prev);
        const filtered = bucket.profiles.filter((p) => p.id !== id);
        if (filtered.length === 0) {
          return withActiveBucket(prev, createEmptySemestre());
        }
        return withActiveBucket(prev, {
          profiles: filtered,
          activeProfileId:
            bucket.activeProfileId === id
              ? filtered[0].id
              : bucket.activeProfileId,
        });
      });
    },
    [update],
  );

  /**
   * Vuelve a poner un perfil eliminado en su lugar; lo usa el "Deshacer".
   * Si ya está (doble clic en el toast) no hace nada.
   */
  const restoreProfile = useCallback(
    (profile: Profile, index: number) => {
      update((prev) => {
        const bucket = activeBucketOf(prev);
        if (bucket.profiles.some((p) => p.id === profile.id)) return prev;
        const profiles = [...bucket.profiles];
        profiles.splice(Math.min(index, profiles.length), 0, profile);
        return withActiveBucket(prev, { ...bucket, profiles });
      });
    },
    [update],
  );

  /** Mueve un perfil a otra posición de la lista; no cambia el activo. */
  const moveProfile = useCallback(
    (id: string, toIndex: number) => {
      update((prev) => {
        const bucket = activeBucketOf(prev);
        const from = bucket.profiles.findIndex((p) => p.id === id);
        const to = Math.max(0, Math.min(toIndex, bucket.profiles.length - 1));
        if (from === -1 || from === to) return prev;
        const profiles = [...bucket.profiles];
        const [moved] = profiles.splice(from, 1);
        profiles.splice(to, 0, moved);
        return withActiveBucket(prev, { ...bucket, profiles });
      });
    },
    [update],
  );

  const renameProfile = useCallback(
    (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      update((prev) => {
        const bucket = activeBucketOf(prev);
        return withActiveBucket(prev, {
          ...bucket,
          profiles: bucket.profiles.map((p) =>
            p.id === id ? { ...p, name: trimmed } : p,
          ),
        });
      });
    },
    [update],
  );

  const duplicateProfile = useCallback(
    (id: string) => {
      const source = profiles.find((p) => p.id === id);
      if (!source) return null;
      const newProfile: Profile = {
        ...source,
        ...buildProfile(`${source.name} (copia)`),
        materias: [...source.materias],
      };
      update((prev) => {
        const bucket = activeBucketOf(prev);
        return withActiveBucket(prev, {
          profiles: [...bucket.profiles, newProfile],
          activeProfileId: newProfile.id,
        });
      });
      return newProfile;
    },
    [profiles, update],
  );

  return {
    profiles,
    activeProfile,
    activeSemestreId,
    setActiveSemestreId,
    materiasSeleccionadas,
    overrides,
    pushManyToMateriasSeleccionadas,
    pushToMateriasSeleccionadas,
    popFromMateriasSeleccionadas,
    popManyFromMateriasSeleccionadas,
    setMateriasSeleccionadas,
    replaceMateria,
    deleteAllMateriasSeleccionadas,
    setActiveProfile,
    createProfile,
    deleteProfile,
    restoreProfile,
    moveProfile,
    renameProfile,
    duplicateProfile,
    setMateriaOverride,
  };
}
