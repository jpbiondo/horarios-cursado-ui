import { MateriaByComisionDTO } from "@/types/MateriaByComisionDTO";
import { Profile } from "@/types/Profile";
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

  const persist = useCallback((next: ProfilesStorage) => {
    saveStorage(next);
    setState((prev) => ({ ...prev, storage: next }));
  }, []);

  /** Reemplaza el bucket del semestre activo dejando los demás intactos. */
  const persistActiveSemestre = useCallback(
    (bucket: SemestreProfiles) => {
      persist({
        ...storage,
        semestres: { ...storage.semestres, [activeSemestreId]: bucket },
      });
    },
    [persist, storage, activeSemestreId],
  );

  // Un semestre visitado por primera vez arranca con un perfil vacío.
  useEffect(() => {
    if (storage.semestres[activeSemestreId]) return;
    persist({
      ...storage,
      semestres: {
        ...storage.semestres,
        [activeSemestreId]: createEmptySemestre(),
      },
    });
  }, [storage, activeSemestreId, persist]);

  const activeSemestre = useMemo(
    () => getSemestreProfiles(storage, activeSemestreId),
    [storage, activeSemestreId],
  );

  const profiles = activeSemestre.profiles;

  const activeProfile = useMemo(
    () =>
      profiles.find((p) => p.id === activeSemestre.activeProfileId) ??
      profiles[0] ??
      null,
    [profiles, activeSemestre.activeProfileId],
  );

  const materiasSeleccionadas = activeProfile?.materias ?? [];

  const setActiveSemestreId = useCallback(
    (semestreId: number) => {
      if (semestreId === storage.activeSemestreId) return;
      persist({ ...storage, activeSemestreId: semestreId });
    },
    [persist, storage],
  );

  const updateActiveProfileMaterias = useCallback(
    (updater: (prev: MateriaByComisionDTO[]) => MateriaByComisionDTO[]) => {
      if (!activeProfile) return;
      const next = updater(activeProfile.materias);
      persistActiveSemestre({
        ...activeSemestre,
        profiles: profiles.map((p) =>
          p.id === activeProfile.id ? { ...p, materias: next } : p,
        ),
      });
    },
    [activeProfile, activeSemestre, profiles, persistActiveSemestre],
  );

  const pushToMateriasSeleccionadas = useCallback(
    (nuevaMateria: MateriaByComisionDTO) => {
      updateActiveProfileMaterias((prev) => [...prev, nuevaMateria]);
    },
    [updateActiveProfileMaterias],
  );

  const pushManyToMateriasSeleccionadas = useCallback(
    (nuevasMaterias: MateriaByComisionDTO[]) => {
      updateActiveProfileMaterias((prev) => [...prev, ...nuevasMaterias]);
    },
    [updateActiveProfileMaterias],
  );

  const popFromMateriasSeleccionadas = useCallback(
    (materia: MateriaByComisionDTO) => {
      updateActiveProfileMaterias((prev) =>
        prev.filter(
          (m) =>
            m.comisionNombre !== materia.comisionNombre ||
            m.materiaNombre !== materia.materiaNombre,
        ),
      );
    },
    [updateActiveProfileMaterias],
  );

  const deleteAllMateriasSeleccionadas = useCallback(() => {
    updateActiveProfileMaterias(() => []);
  }, [updateActiveProfileMaterias]);

  const setActiveProfile = useCallback(
    (id: string) => {
      if (profiles.some((p) => p.id === id)) {
        persistActiveSemestre({ ...activeSemestre, activeProfileId: id });
      }
    },
    [profiles, activeSemestre, persistActiveSemestre],
  );

  const createProfile = useCallback(() => {
    const newProfile = buildProfile(`Perfil ${profiles.length + 1}`);
    persistActiveSemestre({
      profiles: [...profiles, newProfile],
      activeProfileId: newProfile.id,
    });
    return newProfile;
  }, [profiles, persistActiveSemestre]);

  const deleteProfile = useCallback(
    (id: string) => {
      const filtered = profiles.filter((p) => p.id !== id);
      if (filtered.length === 0) {
        persistActiveSemestre(createEmptySemestre());
        return;
      }
      persistActiveSemestre({
        profiles: filtered,
        activeProfileId:
          activeSemestre.activeProfileId === id
            ? filtered[0].id
            : activeSemestre.activeProfileId,
      });
    },
    [profiles, activeSemestre, persistActiveSemestre],
  );

  const renameProfile = useCallback(
    (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      persistActiveSemestre({
        ...activeSemestre,
        profiles: profiles.map((p) =>
          p.id === id ? { ...p, name: trimmed } : p,
        ),
      });
    },
    [profiles, activeSemestre, persistActiveSemestre],
  );

  const duplicateProfile = useCallback(
    (id: string) => {
      const source = profiles.find((p) => p.id === id);
      if (!source) return null;
      const newProfile: Profile = {
        ...buildProfile(`${source.name} (copia)`),
        materias: [...source.materias],
      };
      persistActiveSemestre({
        profiles: [...profiles, newProfile],
        activeProfileId: newProfile.id,
      });
      return newProfile;
    },
    [profiles, persistActiveSemestre],
  );

  return {
    profiles,
    activeProfile,
    activeSemestreId,
    setActiveSemestreId,
    materiasSeleccionadas,
    pushManyToMateriasSeleccionadas,
    pushToMateriasSeleccionadas,
    popFromMateriasSeleccionadas,
    deleteAllMateriasSeleccionadas,
    setActiveProfile,
    createProfile,
    deleteProfile,
    renameProfile,
    duplicateProfile,
  };
}
