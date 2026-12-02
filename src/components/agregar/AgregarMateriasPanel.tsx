import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, Loader2, Search, X } from "lucide-react";
import { toast } from "sonner";
import { useCarreras } from "@/hooks/useCarreras";
import { usePlanes } from "@/hooks/usePlanes";
import { useComisiones } from "@/hooks/useComisiones";
import { useMaterias } from "@/hooks/useMaterias";
import { useCarreraMateriasFiltered } from "@/hooks/useCarreraMateriasFiltered";
import { useLocalStorageState } from "@/hooks/useLocalStorageState";
import {
  AnioChip,
  coincideComision,
  describeEstado,
  esComision,
  EstadoResultado,
  getAnioComision,
  getAniosDisponibles,
  getAnioPredominante,
  getEstadoResultado,
  normalizeText,
  resultKey,
  sortComisiones,
} from "@/lib/agregar";
import { formatDuration, formatHorarios, getWeeklyMinutes } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { CARRERA_PLAN_KEY, CarreraPlan, isCarreraPlan } from "@/lib/carreraPlan";
import { MateriaByComisionDTO } from "@/types/MateriaByComisionDTO";
import { Button } from "../ui/button";

/** Cuántas materias distintas se piden a la vez al buscar por nombre. */
const MAX_MATERIAS_POR_BUSQUEDA = 8;

type Filtro = { comisionId: number } | { anio: AnioChip; todas: true } | null;

interface Grupo {
  key: string;
  titulo: string;
  /** Qué se muestra como título de cada fila del grupo. */
  filas: "materia" | "comision";
  resultados: MateriaByComisionDTO[];
}

interface AgregarMateriasPanelProps {
  semestreId: number;
  selectedMaterias: MateriaByComisionDTO[];
  onAdd: (materias: MateriaByComisionDTO[]) => void;
  onClose: () => void;
  /** Título accesible del panel. */
  titleId?: string;
  showHeader?: boolean;
  /**
   * `mobile`: hoja inferior de una mano. Los resultados arriba y la búsqueda,
   * los filtros y el botón abajo, cerca del pulgar. Sin encabezado propio (lo
   * pone la hoja).
   */
  layout?: "panel" | "mobile";
}

export default function AgregarMateriasPanel({
  semestreId,
  selectedMaterias,
  onAdd,
  onClose,
  titleId,
  showHeader = true,
  layout = "panel",
}: AgregarMateriasPanelProps) {
  const mobile = layout === "mobile";
  const [carreraPlan, setCarreraPlan] = useLocalStorageState<CarreraPlan | null>(
    CARRERA_PLAN_KEY,
    null,
    isCarreraPlan as (v: unknown) => v is CarreraPlan | null,
  );
  const [eligiendoCarrera, setEligiendoCarrera] = useState(!carreraPlan);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputId = useId();

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [filtro, setFiltro] = useState<Filtro>(null);
  const [anio, setAnio] = useState<AnioChip | undefined>(undefined);
  const [marcadas, setMarcadas] = useState<MateriaByComisionDTO[]>([]);
  // Con un filtro elegido los chips se resumen en una línea, para que los
  // resultados tengan lugar; "Cambiar" los vuelve a mostrar.
  const [editandoFiltro, setEditandoFiltro] = useState(false);
  // Mobile: con el teclado abierto el pie queda sólo con el campo.
  const [escribiendo, setEscribiendo] = useState(false);
  const filtrosRef = useRef<HTMLDivElement>(null);
  const cambiarRef = useRef<HTMLButtonElement>(null);
  const focoPendiente = useRef<"cambiar" | "chips" | null>(null);

  const { comisiones, fetchComisiones, error: comisionesError } = useComisiones();
  const {
    materias: materiasDelPlan,
    fetchMateriasByPlanId,
    error: materiasError,
  } = useMaterias();
  const {
    carreraMaterias,
    fetchCarreraMaterias,
    clearCarreraMaterias,
    loading,
    error: searchError,
  } = useCarreraMateriasFiltered();

  useEffect(() => {
    const err = comisionesError ?? materiasError ?? searchError;
    if (err) toast.error(err);
  }, [comisionesError, materiasError, searchError]);

  // En mobile no: abriría el teclado y taparía los filtros de entrada.
  useEffect(() => {
    if (!mobile) inputRef.current?.focus();
  }, [eligiendoCarrera, mobile]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 200);
    return () => clearTimeout(t);
  }, [query]);

  // Catálogo del plan: comisiones (para los chips y para reconocer "3K1") y
  // materias (para buscar por nombre sin ir a la base en cada tecla).
  const planId = carreraPlan?.planId;
  useEffect(() => {
    if (!planId) return;
    fetchComisiones(planId);
    fetchMateriasByPlanId(planId);
    setFiltro(null);
    setAnio(undefined);
    setMarcadas([]);
    setEditandoFiltro(false);
  }, [planId, fetchComisiones, fetchMateriasByPlanId]);

  // El control que tenía el foco desaparece al resumir o expandir los
  // filtros: el foco pasa al que ocupa su lugar.
  useEffect(() => {
    const destino = focoPendiente.current;
    focoPendiente.current = null;
    if (destino === "cambiar") cambiarRef.current?.focus();
    else if (destino === "chips") {
      filtrosRef.current
        ?.querySelector<HTMLElement>('[aria-pressed="true"]')
        ?.focus();
    }
  }, [editandoFiltro, filtro]);

  const elegirFiltro = (f: NonNullable<Filtro>) => {
    setFiltro(f);
    setQuery("");
    setEditandoFiltro(false);
    focoPendiente.current = "cambiar";
  };

  const comisionesOrdenadas = useMemo(
    () => sortComisiones(comisiones ?? []),
    [comisiones],
  );
  const anios = useMemo(
    () => getAniosDisponibles(comisionesOrdenadas),
    [comisionesOrdenadas],
  );

  // Arranca en el año que más se repite en el horario: es el que más
  // probablemente se esté completando.
  useEffect(() => {
    if (anio !== undefined || anios.length === 0) return;
    const predominante = getAnioPredominante(selectedMaterias);
    setAnio(
      predominante !== null && anios.includes(predominante)
        ? predominante
        : anios[0],
    );
  }, [anios, anio, selectedMaterias]);

  const comisionesDelAnio = useMemo(
    () =>
      anio === undefined
        ? []
        : comisionesOrdenadas.filter(
            (c) => getAnioComision(c.nombre) === anio,
          ),
    [comisionesOrdenadas, anio],
  );

  // Qué se está buscando: el texto manda sobre los filtros.
  const busqueda = useMemo(() => {
    const q = debouncedQuery.trim();
    if (q) {
      if (esComision(q)) {
        const comision = comisionesOrdenadas.find((c) =>
          coincideComision(q, c.nombre),
        );
        return {
          tipo: "comision" as const,
          comisionIds: comision ? [comision.id] : [],
          sinCoincidencias: !comision && (comisiones?.length ?? 0) > 0,
        };
      }
      if (q.length < 2) return { tipo: "corta" as const };
      const nq = normalizeText(q);
      const ids = materiasDelPlan
        .filter((m) => normalizeText(m.nombre).includes(nq))
        .slice(0, MAX_MATERIAS_POR_BUSQUEDA)
        .map((m) => m.id);
      return {
        tipo: "materia" as const,
        materiaIds: ids,
        sinCoincidencias: ids.length === 0 && materiasDelPlan.length > 0,
      };
    }
    if (filtro && "comisionId" in filtro) {
      return { tipo: "comision" as const, comisionIds: [filtro.comisionId] };
    }
    if (filtro && "todas" in filtro) {
      return {
        tipo: "comision" as const,
        comisionIds: comisionesDelAnio.map((c) => c.id),
      };
    }
    return { tipo: "nada" as const };
  }, [debouncedQuery, filtro, comisionesOrdenadas, comisiones, materiasDelPlan, comisionesDelAnio]);

  useEffect(() => {
    if (!planId) return;
    if (busqueda.tipo === "comision") {
      fetchCarreraMaterias({
        planId,
        semestreId,
        comisionIds: busqueda.comisionIds,
      });
    } else if (busqueda.tipo === "materia") {
      fetchCarreraMaterias({ planId, semestreId, materiaIds: busqueda.materiaIds });
    } else {
      clearCarreraMaterias();
    }
  }, [busqueda, planId, semestreId, fetchCarreraMaterias, clearCarreraMaterias]);

  const grupos: Grupo[] = useMemo(() => {
    if (busqueda.tipo === "nada" || busqueda.tipo === "corta") return [];
    const porClave = new Map<string, MateriaByComisionDTO[]>();
    const agruparPor =
      busqueda.tipo === "comision"
        ? (m: MateriaByComisionDTO) => m.comisionNombre
        : (m: MateriaByComisionDTO) => m.materiaNombre;
    for (const r of carreraMaterias) {
      const k = agruparPor(r);
      if (!porClave.has(k)) porClave.set(k, []);
      porClave.get(k)!.push(r);
    }
    const claves = [...porClave.keys()];
    if (busqueda.tipo === "comision") {
      const orden = sortComisiones(claves.map((nombre) => ({ nombre })));
      return orden.map(({ nombre }) => {
        const resultados = porClave
          .get(nombre)!
          .sort((a, b) => a.materiaNombre.localeCompare(b.materiaNombre, "es"));
        return {
          key: nombre,
          titulo: `Comisión ${nombre} · ${resultados.length} ${resultados.length === 1 ? "materia" : "materias"}`,
          filas: "materia" as const,
          resultados,
        };
      });
    }
    return claves
      .sort((a, b) => a.localeCompare(b, "es"))
      .map((nombre) => {
        const resultados = porClave.get(nombre)!.sort((a, b) =>
          a.comisionNombre.localeCompare(b.comisionNombre, "es", {
            numeric: true,
          }),
        );
        return {
          key: nombre,
          titulo: `${nombre} · ${resultados.length} ${resultados.length === 1 ? "comisión" : "comisiones"}`,
          filas: "comision" as const,
          resultados,
        };
      });
  }, [busqueda, carreraMaterias]);

  const estadoDe = useCallback(
    (m: MateriaByComisionDTO): EstadoResultado =>
      getEstadoResultado(m, selectedMaterias, marcadas),
    [selectedMaterias, marcadas],
  );

  const isMarcada = (m: MateriaByComisionDTO) =>
    marcadas.some((x) => resultKey(x) === resultKey(m));

  const toggle = (m: MateriaByComisionDTO) => {
    setMarcadas((prev) =>
      prev.some((x) => resultKey(x) === resultKey(m))
        ? prev.filter((x) => resultKey(x) !== resultKey(m))
        : [...prev, m],
    );
  };

  /** Marca, en orden, las del grupo que entran (cada una cuenta para la siguiente). */
  const marcarLasQueEntran = (grupo: Grupo) => {
    setMarcadas((prev) => {
      const next = [...prev];
      for (const r of grupo.resultados) {
        if (next.some((x) => resultKey(x) === resultKey(r))) continue;
        if (getEstadoResultado(r, selectedMaterias, next).kind === "entra") {
          next.push(r);
        }
      }
      return next;
    });
  };

  // Si algo cambió en el horario mientras el panel estaba abierto (deshacer,
  // otro perfil), lo marcado que ya no entra deja de estarlo.
  const marcadasValidas = useMemo(() => {
    const validas: MateriaByComisionDTO[] = [];
    for (const m of marcadas) {
      if (getEstadoResultado(m, selectedMaterias, validas).kind === "entra") {
        validas.push(m);
      }
    }
    return validas;
  }, [marcadas, selectedMaterias]);

  const minutosMarcados = getWeeklyMinutes(marcadasValidas);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (marcadasValidas.length === 0) return;
    onAdd(marcadasValidas);
    setMarcadas([]);
  };

  // ↑/↓ recorren las filas desde el input y entre sí.
  const handleListKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = [
      ...(listRef.current?.querySelectorAll<HTMLInputElement>(
        'input[type="checkbox"]:not(:disabled)',
      ) ?? []),
    ];
    if (items.length === 0) return;
    const current = items.indexOf(document.activeElement as HTMLInputElement);
    e.preventDefault();
    if (current === -1) {
      if (e.key === "ArrowDown") items[0].focus();
      return;
    }
    const next = current + (e.key === "ArrowDown" ? 1 : -1);
    if (next < 0) inputRef.current?.focus();
    else items[Math.min(next, items.length - 1)].focus();
  };

  if (eligiendoCarrera || !carreraPlan) {
    return (
      <ElegirCarrera
        titleId={titleId}
        showHeader={showHeader}
        inputRef={inputRef}
        mobile={mobile}
        actual={carreraPlan}
        onClose={onClose}
        onCancel={carreraPlan ? () => setEligiendoCarrera(false) : undefined}
        onElegir={(cp) => {
          setCarreraPlan(cp);
          setEligiendoCarrera(false);
        }}
      />
    );
  }

  const cargandoCatalogo = !comisiones && !materiasDelPlan.length;
  const hayTexto = query.trim() !== "";
  const mostrarChips = !hayTexto && (filtro === null || editandoFiltro);
  const resumenFiltro =
    filtro === null
      ? null
      : [
          anio === undefined ? null : anio === null ? "Otras" : `${anio}°`,
          "comisionId" in filtro
            ? `Comisión ${comisionesOrdenadas.find((c) => c.id === filtro.comisionId)?.nombre ?? ""}`
            : "Todas las comisiones",
        ]
          .filter(Boolean)
          .join(" · ");

  const renderResultados = () => (
    <>
      {loading && grupos.length === 0 ? (
        <p className="flex items-center gap-2 px-2 py-3 text-[13px] text-muted-foreground">
          <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
          Buscando…
        </p>
      ) : grupos.length === 0 &&
        mobile &&
        (busqueda.tipo === "nada" || busqueda.tipo === "corta") ? (
        <div className="flex h-full min-h-48 flex-col items-center justify-center gap-3 px-6 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Search className="size-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="text-[15px] font-semibold">¿Qué querés cursar?</p>
            <p className="text-[13px] text-muted-foreground">
              Escribí una materia o una comisión, o elegí año y comisión
              abajo.
            </p>
          </div>
        </div>
      ) : grupos.length === 0 ? (
        <p className="px-2 py-3 text-[13px] text-muted-foreground">
          {busqueda.tipo === "nada" || busqueda.tipo === "corta"
            ? "Escribí el nombre de una materia o una comisión, o elegí año y comisión."
            : "sinCoincidencias" in busqueda && busqueda.sinCoincidencias
              ? busqueda.tipo === "comision"
                ? `No hay una comisión ${debouncedQuery.trim().toUpperCase()} en el plan ${carreraPlan.planNombre}.`
                : `No encontramos “${debouncedQuery.trim()}” en el plan ${carreraPlan.planNombre}.`
              : "No hay materias de este cuatrimestre para lo que buscaste."}
        </p>
      ) : (
        grupos.map((grupo) => {
          const algunaEntra = grupo.resultados.some(
            (r) => !isMarcada(r) && estadoDe(r).kind === "entra",
          );
          return (
            <section key={grupo.key} className="mb-2" aria-label={grupo.titulo}>
              <div className="flex items-center justify-between gap-2 px-2 pb-1 pt-1.5">
                <h3 className="truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {grupo.titulo}
                </h3>
                {algunaEntra && grupo.resultados.length > 1 && (
                  <button
                    type="button"
                    onClick={() => marcarLasQueEntran(grupo)}
                    className={cn(
                      "shrink-0 rounded-sm font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      mobile ? "min-h-11 px-1 text-[13px]" : "text-[12.5px]",
                    )}
                  >
                    Marcar las que entran
                  </button>
                )}
              </div>
              <ul className="flex flex-col">
                {grupo.resultados.map((r) => (
                  <ResultadoRow
                    key={resultKey(r)}
                    resultado={r}
                    titulo={
                      grupo.filas === "materia"
                        ? r.materiaNombre
                        : `Comisión ${r.comisionNombre}`
                    }
                    estado={isMarcada(r) ? { kind: "entra" } : estadoDe(r)}
                    marcada={isMarcada(r)}
                    onToggle={() => toggle(r)}
                    mobile={mobile}
                  />
                ))}
              </ul>
            </section>
          );
        })
      )}
    </>
  );

  const textoAgregar = `Agregar ${marcadasValidas.length} ${marcadasValidas.length === 1 ? "materia" : "materias"}`;

  if (mobile) {
    return (
      <form
        onSubmit={handleSubmit}
        onKeyDown={handleListKeyDown}
        className="flex h-full min-h-0 flex-col"
      >
        <div className="shrink-0 px-4 pb-2">
          <p className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg bg-muted pl-3 pr-1 text-[13px]">
            <span className="min-w-0 flex-1 truncate">
              {carreraPlan.carreraNombre} · {carreraPlan.planNombre}
            </span>
            <Button
              type="button"
              variant="ghost"
              className="h-9 shrink-0 px-3 text-[13px]"
              onClick={() => setEligiendoCarrera(true)}
              aria-label={`Cambiar carrera (${carreraPlan.carreraNombre} · ${carreraPlan.planNombre})`}
            >
              Cambiar
            </Button>
          </p>
        </div>

        <div
          ref={listRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2"
          aria-busy={loading}
        >
          {renderResultados()}
        </div>

        <div className="flex shrink-0 flex-col gap-3 border-t border-border px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          {!escribiendo && !hayTexto && !mostrarChips && resumenFiltro && (
            <div className="flex items-center justify-between gap-2">
              <span className="flex h-10 min-w-0 items-center rounded-full bg-primary pl-4 text-[13px] font-semibold tabular-nums text-primary-foreground">
                <span className="truncate">{resumenFiltro}</span>
                <button
                  type="button"
                  aria-label="Quitar filtro"
                  onClick={() => {
                    setFiltro(null);
                    focoPendiente.current = "chips";
                  }}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full outline-none touch-manipulation focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <X className="size-4" />
                </button>
              </span>
              <Button
                ref={cambiarRef}
                type="button"
                variant="ghost"
                className="h-10 shrink-0 text-[13px]"
                onClick={() => {
                  setEditandoFiltro(true);
                  focoPendiente.current = "chips";
                }}
              >
                Cambiar filtros
              </Button>
            </div>
          )}

          {!escribiendo && mostrarChips && anios.length > 0 && (
            <div ref={filtrosRef} className="flex flex-col gap-2.5">
              <ChipGroup label="Año" scroll>
                {anios.map((a) => (
                  <Chip
                    key={String(a)}
                    large
                    pressed={anio === a}
                    onClick={() => {
                      setAnio(a);
                      setFiltro(null);
                      setQuery("");
                    }}
                  >
                    {a === null ? "Otras" : `${a}°`}
                  </Chip>
                ))}
              </ChipGroup>
              {comisionesDelAnio.length > 0 ? (
                <ChipGroup label="Comisión" scroll>
                  <Chip
                    large
                    pressed={filtro !== null && "todas" in filtro}
                    onClick={() =>
                      elegirFiltro({ anio: anio ?? null, todas: true })
                    }
                  >
                    Todas
                  </Chip>
                  {comisionesDelAnio.map((c) => (
                    <Chip
                      key={c.id}
                      large
                      pressed={
                        filtro !== null &&
                        "comisionId" in filtro &&
                        filtro.comisionId === c.id
                      }
                      onClick={() => elegirFiltro({ comisionId: c.id })}
                    >
                      {c.nombre}
                    </Chip>
                  ))}
                </ChipGroup>
              ) : (
                <p className="text-[13px] text-muted-foreground">
                  Elegí un año para ver sus comisiones
                </p>
              )}
            </div>
          )}
          {!escribiendo && cargandoCatalogo && (
            <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              Cargando comisiones…
            </p>
          )}

          <div className="flex items-center gap-2">
            <label htmlFor={inputId} className="sr-only">
              Buscar materia o comisión
            </label>
            <div className="flex h-[50px] min-w-0 flex-1 items-center gap-2 rounded-lg border border-input bg-background px-3 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
              <Search
                className="size-5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                id={inputId}
                type="search"
                autoComplete="off"
                enterKeyHint="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setEscribiendo(true)}
                onBlur={() => setEscribiendo(false)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && marcadasValidas.length === 0) {
                    e.preventDefault();
                  }
                }}
                placeholder="Materia o comisión: física, 3K1…"
                className="h-full w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground"
              />
            </div>
            {escribiendo && marcadasValidas.length > 0 && (
              <Button
                type="submit"
                className="h-[50px] shrink-0 touch-manipulation"
                // Sin esto el campo pierde el foco antes del click, el pie
                // cambia y el click cae en otro lado.
                onPointerDown={(e) => e.preventDefault()}
              >
                Agregar {marcadasValidas.length}
              </Button>
            )}
          </div>

          {!escribiendo && marcadasValidas.length > 0 && (
            <Button
              type="submit"
              className="h-12 w-full text-[15px] tabular-nums touch-manipulation"
            >
              {textoAgregar} · +{formatDuration(minutosMarcados)} por semana
            </Button>
          )}
          <span className="sr-only" aria-live="polite">
            {marcadasValidas.length === 0
              ? ""
              : `${marcadasValidas.length} ${marcadasValidas.length === 1 ? "marcada" : "marcadas"}`}
          </span>
        </div>
      </form>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={handleListKeyDown}
      className="flex h-full min-h-0 flex-col"
    >
      {showHeader && (
        <PanelHeader titleId={titleId} onClose={onClose}>
          Agregar materias
        </PanelHeader>
      )}

      <div className="flex shrink-0 flex-col gap-3 px-4 pb-3.5">
        <p className="-mt-1 flex min-w-0 items-center gap-1.5 text-[13px] text-muted-foreground">
          <span className="min-w-0 truncate">
            {carreraPlan.carreraNombre} · {carreraPlan.planNombre}
          </span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setEligiendoCarrera(true)}
            aria-label={`Cambiar carrera (${carreraPlan.carreraNombre} · ${carreraPlan.planNombre})`}
            className="shrink-0 rounded-sm font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            Cambiar
          </button>
        </p>

        <div>
          <label htmlFor={inputId} className="sr-only">
            Buscar materia o comisión
          </label>
          <div className="flex h-10 items-center gap-2 rounded-md border border-input bg-background px-3 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <input
              ref={inputRef}
              id={inputId}
              type="search"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && marcadasValidas.length === 0) {
                  e.preventDefault();
                }
              }}
              placeholder="Escribí una materia o comisión (física, 3K1)…"
              className="h-full w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
        </div>

        {/* Con texto escrito manda la búsqueda, y con un filtro elegido los
            chips se resumen: si no, ocupan el lugar de los resultados (a
            1280×720 dejaban ver tres). */}
        {!hayTexto && !mostrarChips && resumenFiltro && (
          <div className="flex h-9 items-center gap-1 rounded-lg bg-muted pl-3 pr-1">
            <span className="min-w-0 flex-1 truncate text-[13px]">
              <span className="text-muted-foreground">Filtro: </span>
              <span className="font-semibold tabular-nums">{resumenFiltro}</span>
            </span>
            <Button
              ref={cambiarRef}
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2.5 text-[13px]"
              onClick={() => {
                setEditandoFiltro(true);
                focoPendiente.current = "chips";
              }}
            >
              Cambiar
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              shape="circle"
              className="size-7"
              aria-label="Quitar filtro"
              onClick={() => {
                setFiltro(null);
                focoPendiente.current = "chips";
              }}
            >
              <X />
            </Button>
          </div>
        )}

        {mostrarChips && (anios.length > 0 || comisionesDelAnio.length > 0) && (
          <div ref={filtrosRef} className="flex flex-col gap-3">
            {anios.length > 0 && (
              <ChipGroup label="Año">
                {anios.map((a) => (
                  <Chip
                    key={String(a)}
                    pressed={anio === a}
                    onClick={() => {
                      setAnio(a);
                      setFiltro(null);
                      setQuery("");
                    }}
                  >
                    {a === null ? "Otras" : `${a}°`}
                  </Chip>
                ))}
              </ChipGroup>
            )}

            {comisionesDelAnio.length > 0 && (
              <ChipGroup label="Comisión">
                <Chip
                  pressed={filtro !== null && "todas" in filtro}
                  onClick={() => elegirFiltro({ anio: anio ?? null, todas: true })}
                >
                  Todas
                </Chip>
                {comisionesDelAnio.map((c) => (
                  <Chip
                    key={c.id}
                    pressed={
                      filtro !== null && "comisionId" in filtro && filtro.comisionId === c.id
                    }
                    onClick={() => elegirFiltro({ comisionId: c.id })}
                  >
                    {c.nombre}
                  </Chip>
                ))}
              </ChipGroup>
            )}
          </div>
        )}
        {cargandoCatalogo && (
          <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
            Cargando comisiones…
          </p>
        )}
      </div>

      <div
        ref={listRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-border px-2 py-2"
        aria-busy={loading}
      >
        {renderResultados()}
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border px-4 py-3">
        <span className="text-[13px] tabular-nums text-muted-foreground" aria-live="polite">
          {marcadasValidas.length === 0
            ? "Marcá las materias que quieras sumar"
            : `${marcadasValidas.length} ${marcadasValidas.length === 1 ? "marcada" : "marcadas"} · +${formatDuration(minutosMarcados)} por semana`}
        </span>
        <Button type="submit" disabled={marcadasValidas.length === 0}>
          {marcadasValidas.length === 0 ? "Agregar" : textoAgregar}
        </Button>
      </div>
    </form>
  );
}

function PanelHeader({
  titleId,
  onClose,
  children,
}: {
  titleId?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex shrink-0 items-center justify-between px-4 pb-2 pt-3">
      <h2
        id={titleId}
        className="text-[15px] font-semibold leading-snug tracking-[-0.011em]"
      >
        {children}
      </h2>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        shape="circle"
        aria-label="Cerrar"
        onClick={onClose}
      >
        <X />
      </Button>
    </div>
  );
}

function ChipGroup({
  label,
  children,
  scroll,
}: {
  label: string;
  children: React.ReactNode;
  /** Una sola fila que se desliza de costado (mobile). */
  scroll?: boolean;
}) {
  const id = useId();
  return (
    <div>
      <span
        id={id}
        className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground"
      >
        {label}
      </span>
      <div
        role="group"
        aria-labelledby={id}
        className={cn(
          "flex gap-1.5",
          scroll
            ? "scrollbar-hide -mx-4 overflow-x-auto overscroll-x-contain px-4"
            : "flex-wrap",
        )}
      >
        {children}
      </div>
    </div>
  );
}

function Chip({
  pressed,
  onClick,
  children,
  large,
}: {
  pressed: boolean;
  onClick: () => void;
  children: React.ReactNode;
  /** 40 px de alto, para el dedo. */
  large?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-full text-[13px] tabular-nums outline-none touch-manipulation",
        large ? "min-h-10 px-4" : "min-h-8 px-3",
        "transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none",
        pressed
          ? "bg-foreground font-semibold text-background"
          : "bg-background font-medium ring-1 ring-inset ring-border hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}

function ResultadoRow({
  resultado,
  titulo,
  estado,
  marcada,
  onToggle,
  mobile,
}: {
  resultado: MateriaByComisionDTO;
  titulo: string;
  estado: EstadoResultado;
  marcada: boolean;
  onToggle: () => void;
  mobile?: boolean;
}) {
  const disabled = estado.kind !== "entra";
  const detalle =
    estado.kind === "entra" ? formatHorarios(resultado) : describeEstado(estado);
  const detalleId = useId();

  return (
    <li>
      <label
        className={cn(
          "flex items-center gap-3 rounded-lg px-2.5 py-2 touch-manipulation",
          mobile && "min-h-[60px]",
          mobile && disabled && "opacity-70",
          "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50",
          disabled
            ? "cursor-not-allowed"
            : "cursor-pointer transition-colors hover:bg-accent motion-reduce:transition-none",
          marcada && "bg-accent",
        )}
      >
        <input
          type="checkbox"
          className="peer sr-only"
          checked={marcada}
          disabled={disabled}
          onChange={onToggle}
          aria-describedby={detalleId}
        />
        <span
          aria-hidden="true"
          className={cn(
            "flex shrink-0 items-center justify-center rounded-[5px] ring-[1.5px] ring-inset",
            mobile ? "size-[22px]" : "size-[18px]",
            marcada
              ? "bg-foreground text-background ring-foreground"
              : "bg-background ring-border",
            disabled && "bg-muted opacity-60",
          )}
        >
          {marcada && <Check className="size-3.5" strokeWidth={3} />}
        </span>
        <span
          className={cn(
            "flex min-w-0 flex-1 flex-col",
            disabled && !mobile && "opacity-65",
          )}
        >
          <span
            className={cn(
              "truncate font-medium",
              mobile ? "text-[15px]" : "text-sm",
            )}
          >
            {titulo}
          </span>
          <span
            id={detalleId}
            className={cn(
              "tabular-nums",
              mobile ? "text-[13px]" : "text-xs",
              estado.kind === "choca" ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {detalle}
          </span>
        </span>
        <EstadoBadge estado={estado} />
      </label>
    </li>
  );
}

function EstadoBadge({ estado }: { estado: EstadoResultado }) {
  const base =
    "shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-semibold";
  switch (estado.kind) {
    case "entra":
      return (
        <span className={cn(base, "bg-muted text-foreground")}>Entra</span>
      );
    case "choca":
      return (
        <span className={cn(base, "bg-destructive/10 text-destructive")}>
          Choca
        </span>
      );
    case "otra-comision":
      return (
        <span className={cn(base, "text-muted-foreground ring-1 ring-inset ring-border")}>
          En {estado.comision}
        </span>
      );
    case "agregada":
      return (
        <span className={cn(base, "text-muted-foreground ring-1 ring-inset ring-border")}>
          Agregada
        </span>
      );
  }
}

function ElegirCarrera({
  titleId,
  showHeader,
  inputRef,
  mobile,
  actual,
  onClose,
  onCancel,
  onElegir,
}: {
  titleId?: string;
  showHeader: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
  mobile?: boolean;
  actual: CarreraPlan | null;
  onClose: () => void;
  onCancel?: () => void;
  onElegir: (cp: CarreraPlan) => void;
}) {
  const { carreras, fetchCarreras, loading, error } = useCarreras();
  const { planes, fetchPlanes, loading: loadingPlanes, error: planesError } =
    usePlanes();
  const [filtro, setFiltro] = useState("");
  const [carrera, setCarrera] = useState<{ id: number; nombre: string } | null>(
    actual ? { id: actual.carreraId, nombre: actual.carreraNombre } : null,
  );
  const inputId = useId();

  useEffect(() => {
    fetchCarreras();
  }, [fetchCarreras]);

  useEffect(() => {
    if (carrera) fetchPlanes(carrera.id);
  }, [carrera, fetchPlanes]);

  useEffect(() => {
    const err = error ?? planesError;
    if (err) toast.error(err);
  }, [error, planesError]);

  const visibles = useMemo(() => {
    const q = normalizeText(filtro);
    return [...(carreras ?? [])]
      .filter((c) => !q || normalizeText(c.nombre).includes(q))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }, [carreras, filtro]);

  const planesOrdenados = useMemo(
    () =>
      [...(planes ?? [])].sort((a, b) =>
        a.nombre.localeCompare(b.nombre, "es", { numeric: true }),
      ),
    [planes],
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      {showHeader && (
        <PanelHeader titleId={titleId} onClose={onClose}>
          Agregar materias
        </PanelHeader>
      )}
      <div className="shrink-0 px-4 pb-3">
        <p className="text-[15px] font-semibold leading-snug tracking-[-0.011em]">
          Primero, ¿qué carrera cursás?
        </p>
        <p className="text-[13px] text-muted-foreground">
          Lo guardamos: no te lo vamos a volver a preguntar.
        </p>
        <label htmlFor={inputId} className="sr-only">
          Buscar carrera
        </label>
        <div
          className={cn(
            "mt-3 flex items-center gap-2 rounded-md border border-input bg-background px-3 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50",
            mobile ? "h-[50px]" : "h-10",
          )}
        >
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            ref={inputRef}
            id={inputId}
            type="search"
            autoComplete="off"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            placeholder="Buscá tu carrera…"
            className={cn(
              "h-full w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground",
              mobile ? "text-base" : "text-sm",
            )}
          />
        </div>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-border px-2 py-2">
        {loading && !carreras && (
          <li className="flex items-center gap-2 px-2 py-3 text-[13px] text-muted-foreground">
            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
            Cargando carreras…
          </li>
        )}
        {visibles.map((c) => {
          const elegida = carrera?.id === c.id;
          return (
            <li key={c.id}>
              <button
                type="button"
                aria-expanded={elegida}
                onClick={() => setCarrera({ id: c.id, nombre: c.nombre })}
                className={cn(
                  "flex w-full items-center justify-between rounded-lg px-2.5 py-2.5 text-left text-sm font-medium outline-none touch-manipulation",
                  mobile && "min-h-12 text-[15px]",
                  "transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none",
                  elegida && "bg-accent",
                )}
              >
                {c.nombre}
                {elegida && (
                  <span className="text-xs text-muted-foreground">Elegida</span>
                )}
              </button>
              {elegida && (
                <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-2.5 pt-1">
                  <span className="mr-1 text-[13px] text-muted-foreground">Plan</span>
                  {loadingPlanes && (
                    <Loader2 className="size-4 animate-spin text-muted-foreground motion-reduce:animate-none" />
                  )}
                  {!loadingPlanes &&
                    planesOrdenados.map((p) => (
                      <Chip
                        key={p.id}
                        large={mobile}
                        pressed={actual?.planId === p.id}
                        onClick={() =>
                          onElegir({
                            carreraId: c.id,
                            carreraNombre: c.nombre,
                            planId: p.id,
                            planNombre: p.nombre,
                          })
                        }
                      >
                        {p.nombre}
                      </Chip>
                    ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {onCancel && (
        <div className="flex shrink-0 justify-end border-t border-border px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          <Button
            type="button"
            variant="ghost"
            className={cn(mobile && "h-11")}
            onClick={onCancel}
          >
            Volver
          </Button>
        </div>
      )}
    </div>
  );
}
