import { DEFAULT_SEMESTRE_ID } from "../constants";
import { MateriaOverride, Profile } from "../types/Profile";
import { isEventColor } from "./eventColors";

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
  version: 3;
  activeSemestreId: number;
  semestres: Record<string, SemestreProfiles>;
}

/** Perfil tal como lo guardaban v1 y v2: sin overrides. */
type StoredProfile = Omit<Profile, "overrides"> & { overrides?: unknown };

/** Forma anterior del storage, sin noción de semestre. */
interface ProfilesStorageV1 {
  profiles: StoredProfile[];
  activeProfileId: string | null;
}

/** v2: agrupado por semestre, perfiles sin overrides. */
interface ProfilesStorageV2 {
  version: 2;
  activeSemestreId: number;
  semestres: Record<
    string,
    { profiles: StoredProfile[]; activeProfileId: string | null }
  >;
}

export interface ParseResult {
  storage: ProfilesStorage;
  /** true si el contenido guardado estaba corrupto y se descartó. */
  hadRecoveryError: boolean;
  /** true si se migró desde una forma anterior (v1 o v2). */
  migrated: boolean;
}

export const createProfile = (name: string): Profile => ({
  id: crypto.randomUUID(),
  name,
  materias: [],
  createdAt: Date.now(),
  overrides: {},
});

export const createEmptySemestre = (): SemestreProfiles => {
  const profile = createProfile("Predeterminado");
  return { profiles: [profile], activeProfileId: profile.id };
};

export const createDefaultStorage = (
  semestreId: number = DEFAULT_SEMESTRE_ID,
): ProfilesStorage => ({
  version: 3,
  activeSemestreId: semestreId,
  semestres: { [semestreId]: createEmptySemestre() },
});

const isProfileArray = (value: unknown): value is StoredProfile[] =>
  Array.isArray(value) &&
  value.every(
    (p) =>
      typeof p === "object" &&
      p !== null &&
      typeof (p as StoredProfile).id === "string" &&
      typeof (p as StoredProfile).name === "string" &&
      Array.isArray((p as StoredProfile).materias),
  );

const isV1 = (value: unknown): value is ProfilesStorageV1 =>
  typeof value === "object" &&
  value !== null &&
  !("version" in value) &&
  isProfileArray((value as ProfilesStorageV1).profiles);

/** v2 y v3 comparten forma; v3 sólo suma `overrides` a cada perfil. */
const isBucketed = (
  value: unknown,
): value is ProfilesStorageV2 | ProfilesStorage =>
  typeof value === "object" &&
  value !== null &&
  ((value as { version?: unknown }).version === 2 ||
    (value as { version?: unknown }).version === 3) &&
  typeof (value as ProfilesStorage).semestres === "object" &&
  (value as ProfilesStorage).semestres !== null;

/** Largo máximo del nombre corto: tiene que entrar en un bloque angosto. */
export const NOMBRE_CORTO_MAX = 12;

/**
 * Se queda sólo con lo que se entiende de cada override. Un color que ya no
 * existe en la paleta o un campo con otro tipo se descartan sin tirar abajo
 * el resto.
 */
export const sanitizeOverrides = (
  value: unknown,
): Record<string, MateriaOverride> => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }
  const result: Record<string, MateriaOverride> = {};
  for (const [materia, raw] of Object.entries(value)) {
    if (typeof raw !== "object" || raw === null) continue;
    const o = raw as Record<string, unknown>;
    const override: MateriaOverride = {};
    if (isEventColor(o.color)) override.color = o.color;
    if (typeof o.nombreCorto === "string" && o.nombreCorto.trim()) {
      override.nombreCorto = o.nombreCorto.trim().slice(0, NOMBRE_CORTO_MAX);
    }
    if (o.oculta === true) override.oculta = true;
    if (Object.keys(override).length > 0) result[materia] = override;
  }
  return result;
};

const toProfile = (p: StoredProfile): Profile => ({
  ...p,
  overrides: sanitizeOverrides(p.overrides),
});

/**
 * Migra los perfiles de v1 al semestre indicado. Todo lo que el usuario tenía
 * armado pertenece al cuatrimestre que estaba activo cuando lo guardó, que es
 * el único que existía en esa versión.
 */
const migrateV1 = (
  v1: ProfilesStorageV1,
  semestreId: number,
): ProfilesStorage => ({
  version: 3,
  activeSemestreId: semestreId,
  semestres: {
    [semestreId]: {
      profiles: v1.profiles.map(toProfile),
      activeProfileId: v1.activeProfileId ?? v1.profiles[0]?.id ?? null,
    },
  },
});

/**
 * Lee v2 o v3 y devuelve v3: descarta buckets malformados sin tirar abajo el
 * resto, y a los perfiles de v2 les agrega `overrides` vacío.
 */
const sanitizeBucketed = (
  value: ProfilesStorageV2 | ProfilesStorage,
): ProfilesStorage => {
  const semestres: Record<string, SemestreProfiles> = {};
  for (const [key, bucket] of Object.entries(value.semestres ?? {})) {
    if (
      typeof bucket === "object" &&
      bucket !== null &&
      isProfileArray(bucket.profiles) &&
      bucket.profiles.length > 0
    ) {
      semestres[key] = {
        profiles: bucket.profiles.map(toProfile),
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

  return { version: 3, activeSemestreId, semestres };
};

/**
 * Lee el storage crudo y devuelve siempre una estructura v3 utilizable,
 * migrando desde v1 o v2, o cayendo a un estado limpio si el JSON está roto.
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

  if (isBucketed(parsed)) {
    return {
      storage: sanitizeBucketed(parsed),
      hadRecoveryError: false,
      migrated: parsed.version === 2,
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
