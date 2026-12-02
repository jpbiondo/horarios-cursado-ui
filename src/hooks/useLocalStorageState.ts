import { useCallback, useState } from "react";

const read = <T>(
  key: string,
  fallback: T,
  validate?: (value: unknown) => value is T,
): T => {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (validate && !validate(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
};

/**
 * Estado que sobrevive a recargas. Sólo para preferencias de la interfaz; los
 * horarios viven en `useProfiles`. Si lo guardado no pasa `validate` (una
 * versión vieja, alguien que editó el storage a mano) se usa el valor por
 * defecto en vez de romper.
 */
export function useLocalStorageState<T>(
  key: string,
  fallback: T,
  validate?: (value: unknown) => value is T,
) {
  const [value, setValue] = useState<T>(() => read(key, fallback, validate));

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const resolved =
          typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        try {
          if (resolved === undefined || resolved === null) {
            localStorage.removeItem(key);
          } else {
            localStorage.setItem(key, JSON.stringify(resolved));
          }
        } catch {
          // Sin storage (modo privado, cuota llena) la preferencia dura la sesión.
        }
        return resolved;
      });
    },
    [key],
  );

  return [value, set] as const;
}

export const isMacPlatform = () =>
  typeof navigator !== "undefined" &&
  /mac|iphone|ipad|ipod/i.test(
    (navigator as Navigator & { userAgentData?: { platform?: string } })
      .userAgentData?.platform ?? navigator.platform ?? navigator.userAgent,
  );
