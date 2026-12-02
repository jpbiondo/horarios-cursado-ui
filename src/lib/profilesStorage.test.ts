import { describe, it, expect } from "vitest";
import {
  createDefaultStorage,
  getSemestreProfiles,
  parseProfilesStorage,
  sanitizeOverrides,
} from "./profilesStorage";
import type { Profile } from "@/types/Profile";

/** Un perfil como lo guardaban v1 y v2, antes de los overrides. */
type LegacyProfile = Omit<Profile, "overrides">;

/** El mismo perfil después de migrar: idéntico, con overrides vacíos. */
const conOverrides = (p: LegacyProfile): Profile => ({ ...p, overrides: {} });

const createProfile = (id: string, name: string): LegacyProfile => ({
  id,
  name,
  materias: [
    {
      materiaNombre: "Análisis Matemático I",
      comisionNombre: "1K1",
      horarios: [{ dia: "Lunes", horaDesde: "08:00", horaHasta: "10:00" }],
    },
  ],
  createdAt: 1700000000000,
});

const v1Blob = (
  profiles: LegacyProfile[],
  activeProfileId: string | null,
) =>
  JSON.stringify({ profiles, activeProfileId });

describe("parseProfilesStorage (migración v1 -> v2)", () => {
  it("devuelve un estado limpio cuando no hay nada guardado", () => {
    const { storage, hadRecoveryError, migrated } = parseProfilesStorage(null);

    expect(hadRecoveryError).toBe(false);
    expect(migrated).toBe(false);
    expect(storage.version).toBe(3);
    expect(storage.activeSemestreId).toBe(1);
    expect(storage.semestres[1].profiles).toHaveLength(1);
  });

  it("migra perfiles v1 al semestre por defecto sin perder materias", () => {
    const perfil = createProfile("abc", "Mi horario");
    const { storage, migrated } = parseProfilesStorage(
      v1Blob([perfil], "abc"),
      1,
    );

    expect(migrated).toBe(true);
    expect(storage.version).toBe(3);
    expect(storage.activeSemestreId).toBe(1);
    expect(storage.semestres[1].profiles).toEqual([conOverrides(perfil)]);
    expect(storage.semestres[1].activeProfileId).toBe("abc");
    expect(storage.semestres[1].profiles[0].materias).toHaveLength(1);
  });

  it("migra al semestre indicado cuando no es el 1", () => {
    const perfil = createProfile("abc", "Mi horario");
    const { storage } = parseProfilesStorage(v1Blob([perfil], "abc"), 3);

    expect(storage.activeSemestreId).toBe(3);
    expect(storage.semestres[3].profiles).toEqual([conOverrides(perfil)]);
    expect(storage.semestres[1]).toBeUndefined();
  });

  it("reconstruye activeProfileId si venía nulo en v1", () => {
    const perfil = createProfile("abc", "Mi horario");
    const { storage } = parseProfilesStorage(v1Blob([perfil], null), 1);

    expect(storage.semestres[1].activeProfileId).toBe("abc");
  });

  it("ignora un v1 sin perfiles y arranca limpio", () => {
    const { storage, migrated } = parseProfilesStorage(v1Blob([], null), 1);

    expect(migrated).toBe(false);
    expect(storage.semestres[1].profiles).toHaveLength(1);
    expect(storage.semestres[1].profiles[0].name).toBe("Predeterminado");
  });
});

describe("parseProfilesStorage (migración v2 -> v3)", () => {
  it("migra un v2 sin perder perfiles ni materias", () => {
    const perfil1 = createProfile("a", "1C");
    const perfil2 = createProfile("b", "2C");
    const raw = JSON.stringify({
      version: 2,
      activeSemestreId: 3,
      semestres: {
        1: { profiles: [perfil1], activeProfileId: "a" },
        3: { profiles: [perfil2], activeProfileId: "b" },
      },
    });

    const {
      storage,
      migrated: wasMigrated,
      hadRecoveryError,
    } = parseProfilesStorage(raw);

    expect(wasMigrated).toBe(true);
    expect(hadRecoveryError).toBe(false);
    expect(storage.version).toBe(3);
    expect(storage.activeSemestreId).toBe(3);
    expect(storage.semestres[1].profiles).toEqual([conOverrides(perfil1)]);
    expect(storage.semestres[3].profiles).toEqual([conOverrides(perfil2)]);
  });

  it("mantiene los semestres separados entre sí", () => {
    const perfil1 = createProfile("a", "1C");
    const perfil2 = createProfile("b", "2C");
    const raw = JSON.stringify({
      version: 2,
      activeSemestreId: 1,
      semestres: {
        1: { profiles: [perfil1], activeProfileId: "a" },
        3: { profiles: [perfil2], activeProfileId: "b" },
      },
    });

    const { storage } = parseProfilesStorage(raw);

    expect(getSemestreProfiles(storage, 1).profiles[0].id).toBe("a");
    expect(getSemestreProfiles(storage, 3).profiles[0].id).toBe("b");
  });

  it("descarta buckets malformados y conserva los válidos", () => {
    const perfil = createProfile("a", "1C");
    const raw = JSON.stringify({
      version: 2,
      activeSemestreId: 1,
      semestres: {
        1: { profiles: [perfil], activeProfileId: "a" },
        3: { profiles: "esto no es un array", activeProfileId: null },
      },
    });

    const { storage } = parseProfilesStorage(raw);

    expect(storage.semestres[1].profiles).toEqual([conOverrides(perfil)]);
    expect(storage.semestres[3]).toBeUndefined();
  });

  it("repone activeProfileId cuando falta en el bucket", () => {
    const perfil = createProfile("a", "1C");
    const raw = JSON.stringify({
      version: 2,
      activeSemestreId: 1,
      semestres: { 1: { profiles: [perfil], activeProfileId: null } },
    });

    const { storage } = parseProfilesStorage(raw);

    expect(storage.semestres[1].activeProfileId).toBe("a");
  });
});

describe("parseProfilesStorage (v3)", () => {
  it("lee un v3 existente sin migrarlo y conserva los overrides", () => {
    const perfil: Profile = {
      ...createProfile("a", "1C"),
      overrides: {
        "Análisis Matemático I": {
          color: "indigo",
          nombreCorto: "AM1",
          oculta: true,
        },
      },
    };
    const raw = JSON.stringify({
      version: 3,
      activeSemestreId: 1,
      semestres: { 1: { profiles: [perfil], activeProfileId: "a" } },
    });

    const { storage, migrated } = parseProfilesStorage(raw);

    expect(migrated).toBe(false);
    expect(storage.semestres[1].profiles).toEqual([perfil]);
  });

  it("descarta overrides inválidos sin perder el perfil", () => {
    const raw = JSON.stringify({
      version: 3,
      activeSemestreId: 1,
      semestres: {
        1: {
          profiles: [
            {
              ...createProfile("a", "1C"),
              overrides: {
                A: { color: "fucsia", nombreCorto: 42, oculta: "sí" },
                B: { color: "green", nombreCorto: "  Algo  " },
                C: "no es un objeto",
              },
            },
          ],
          activeProfileId: "a",
        },
      },
    });

    const { storage } = parseProfilesStorage(raw);
    const perfil = storage.semestres[1].profiles[0];

    expect(perfil.materias).toHaveLength(1);
    expect(perfil.overrides).toEqual({
      B: { color: "green", nombreCorto: "Algo" },
    });
  });

  it("repone overrides vacío si un v3 lo perdió", () => {
    const raw = JSON.stringify({
      version: 3,
      activeSemestreId: 1,
      semestres: {
        1: { profiles: [createProfile("a", "1C")], activeProfileId: "a" },
      },
    });

    const { storage } = parseProfilesStorage(raw);

    expect(storage.semestres[1].profiles[0].overrides).toEqual({});
  });
});

describe("sanitizeOverrides", () => {
  it("recorta el nombre corto al máximo", () => {
    expect(
      sanitizeOverrides({ A: { nombreCorto: "Un nombre larguísimo" } }),
    ).toEqual({ A: { nombreCorto: "Un nombre la" } });
  });

  it("ignora lo que no es un objeto", () => {
    expect(sanitizeOverrides(null)).toEqual({});
    expect(sanitizeOverrides([1, 2])).toEqual({});
    expect(sanitizeOverrides("x")).toEqual({});
  });
});

describe("parseProfilesStorage (recuperación)", () => {
  it("marca hadRecoveryError con JSON inválido", () => {
    const { storage, hadRecoveryError } = parseProfilesStorage("{no es json");

    expect(hadRecoveryError).toBe(true);
    expect(storage.version).toBe(3);
    expect(storage.semestres[1].profiles).toHaveLength(1);
  });

  it("no borra nada por fechas: un perfil viejo sobrevive", () => {
    // Antes se limpiaba el localStorage al pasar SEMESTER_END. Ahora el
    // aislamiento lo da el semestre, así que los perfiles persisten.
    const perfil = { ...createProfile("abc", "Semestre pasado"), createdAt: 0 };
    const { storage } = parseProfilesStorage(v1Blob([perfil], "abc"), 1);

    expect(storage.semestres[1].profiles).toEqual([conOverrides(perfil)]);
  });
});

describe("getSemestreProfiles", () => {
  it("devuelve un bucket vacío para un semestre no visitado", () => {
    const storage = createDefaultStorage(1);
    const bucket = getSemestreProfiles(storage, 99);

    expect(bucket.profiles).toEqual([]);
    expect(bucket.activeProfileId).toBeNull();
  });
});
