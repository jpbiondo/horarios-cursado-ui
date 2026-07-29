import { DEFAULT_SEMESTRE_ID } from "../constants";
import { Profile } from "../types/Profile";

export const STORAGE_KEY = "horarios-profiles";

export interface SemestreProfiles {
  profiles: Profile[];
  activeProfileId: string | null;
}

/**
 * Los perfiles se guardan agrupados por semestre: cada cuatrimestre tiene su
 * propio conjunto de perfiles y su propio perfil activo, así al cambiar de
 * semestre no se mezclan materias de cursadas distintas.
 */
export interface ProfilesStorage {
  version: 2;
  activeSemestreId: number;
  semestres: Record<string, SemestreProfiles>;
}

/** Forma anterior del storage, sin noción de semestre. */
interface ProfilesStorageV1 {
  profiles: Profile[];
  activeProfileId: string | null;
}

export interface ParseResult {
  storage: ProfilesStorage;
  /** true si el contenido guardado estaba corrupto y se descartó. */
  hadRecoveryError: boolean;
  /** true si se migró desde la forma anterior (v1). */
  migrated: boolean;
}

export const createProfile = (name: string): Profile => ({
  id: crypto.randomUUID(),
  name,
  materias: [],
  createdAt: Date.now(),
});

export const createEmptySemestre = (): SemestreProfiles => {
  const profile = createProfile("Predeterminado");
  return { profiles: [profile], activeProfileId: profile.id };
};

export const createDefaultStorage = (
  semestreId: number = DEFAULT_SEMESTRE_ID,
): ProfilesStorage => ({
  version: 2,
  activeSemestreId: semestreId,
  semestres: { [semestreId]: createEmptySemestre() },
});

const isProfileArray = (value: unknown): value is Profile[] =>
  Array.isArray(value) &&
  value.every(
    (p) =>
      typeof p === "object" &&
      p !== null &&
      typeof (p as Profile).id === "string" &&
      typeof (p as Profile).name === "string" &&
      Array.isArray((p as Profile).materias),
  );

const isV1 = (value: unknown): value is ProfilesStorageV1 =>
  typeof value === "object" &&
  value !== null &&
  !("version" in value) &&
  isProfileArray((value as ProfilesStorageV1).profiles);

const isV2 = (value: unknown): value is ProfilesStorage =>
  typeof value === "object" &&
  value !== null &&
  (value as ProfilesStorage).version === 2 &&
  typeof (value as ProfilesStorage).semestres === "object" &&
  (value as ProfilesStorage).semestres !== null;

/**
 * Migra los perfiles de v1 al semestre indicado. Todo lo que el usuario tenía
 * armado pertenece al cuatrimestre que estaba activo cuando lo guardó, que es
 * el único que existía en esa versión.
 */
const migrateV1 = (
  v1: ProfilesStorageV1,
  semestreId: number,
): ProfilesStorage => ({
  version: 2,
  activeSemestreId: semestreId,
  semestres: {
    [semestreId]: {
      profiles: v1.profiles,
      activeProfileId: v1.activeProfileId ?? v1.profiles[0]?.id ?? null,
    },
  },
});

/** Descarta buckets malformados sin tirar abajo el resto del storage. */
const sanitizeV2 = (value: ProfilesStorage): ProfilesStorage => {
  const semestres: Record<string, SemestreProfiles> = {};
  for (const [key, bucket] of Object.entries(value.semestres ?? {})) {
    if (
      typeof bucket === "object" &&
      bucket !== null &&
      isProfileArray(bucket.profiles) &&
      bucket.profiles.length > 0
    ) {
      semestres[key] = {
        profiles: bucket.profiles,
        activeProfileId: bucket.activeProfileId ?? bucket.profiles[0].id,
      };
    }
  }

  const activeSemestreId =
    typeof value.activeSemestreId === "number"
      ? value.activeSemestreId
      : DEFAULT_SEMESTRE_ID;

  if (Object.keys(semestres).length === 0) {
    return createDefaultStorage(activeSemestreId);
  }

  return { version: 2, activeSemestreId, semestres };
};

/**
 * Lee el storage crudo y devuelve siempre una estructura v2 utilizable,
 * migrando desde v1 o cayendo a un estado limpio si el JSON está roto.
 */
export const parseProfilesStorage = (
  raw: string | null,
  defaultSemestreId: number = DEFAULT_SEMESTRE_ID,
): ParseResult => {
  if (!raw) {
    return {
      storage: createDefaultStorage(defaultSemestreId),
      hadRecoveryError: false,
      migrated: false,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      storage: createDefaultStorage(defaultSemestreId),
      hadRecoveryError: true,
      migrated: false,
    };
  }

  if (isV2(parsed)) {
    return {
      storage: sanitizeV2(parsed),
      hadRecoveryError: false,
      migrated: false,
    };
  }

  if (isV1(parsed) && parsed.profiles.length > 0) {
    return {
      storage: migrateV1(parsed, defaultSemestreId),
      hadRecoveryError: false,
      migrated: true,
    };
  }

  return {
    storage: createDefaultStorage(defaultSemestreId),
    hadRecoveryError: false,
    migrated: false,
  };
};

/** Devuelve el bucket del semestre, creándolo vacío si aún no existe. */
export const getSemestreProfiles = (
  storage: ProfilesStorage,
  semestreId: number,
): SemestreProfiles =>
  storage.semestres[semestreId] ?? {
    profiles: [],
    activeProfileId: null,
  };
