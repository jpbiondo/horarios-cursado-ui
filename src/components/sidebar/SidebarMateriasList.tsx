import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronRight,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { MateriaByComisionDTO } from "@/types/MateriaByComisionDTO";
import { getEventSwatch } from "@/lib/eventColors";
import { getDiasResumen } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

/** Desde acá las filas pasan a una línea y aparece el filtro. */
export const COMPACT_LIST_THRESHOLD = 8;

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

interface SidebarMateriasListProps {
  materias: MateriaByComisionDTO[];
  colorOf: (materia: MateriaByComisionDTO) => string;
  /** Materia con la configuración abierta: su fila queda marcada. */
  activeMateria?: string | null;
  onOpenOptions: (materia: MateriaByComisionDTO, anchor: HTMLElement) => void;
  onRemoveAll: () => void;
  /** Abre el formulario de materia personalizada, anclado al botón. */
  onAgregarPersonalizada: (anchor: HTMLElement) => void;
  personalizadaOpen?: boolean;
  /**
   * `sheet`: dentro de la hoja Mis materias de mobile. Filas de 60 px, sin
   * encabezado propio (lo da la hoja) y sin scroll propio.
   */
  variant?: "sidebar" | "sheet";
}

/** Marca de las materias que cargó el usuario, en lugar de la comisión. */
function PersonalBadge() {
  return (
    <span className="shrink-0 rounded-sm bg-muted px-1.5 text-[10.5px] font-semibold leading-4 text-foreground/80">
      Personal
    </span>
  );
}

export default function SidebarMateriasList({
  materias,
  colorOf,
  activeMateria,
  onOpenOptions,
  onRemoveAll,
  onAgregarPersonalizada,
  personalizadaOpen,
  variant = "sidebar",
}: SidebarMateriasListProps) {
  const [filter, setFilter] = useState("");
  const compact = materias.length >= COMPACT_LIST_THRESHOLD;
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showFade, setShowFade] = useState(false);

  const visible = useMemo(() => {
    if (!compact || !filter.trim()) return materias;
    const q = normalize(filter.trim());
    return materias.filter(
      (m) =>
        normalize(m.materiaNombre).includes(q) ||
        normalize(m.comisionNombre).includes(q) ||
        normalize(m.materiaNombreAbrev ?? "").includes(q),
    );
  }, [materias, filter, compact]);

  // El degradado sólo tiene sentido si queda algo abajo por ver.
  const updateFade = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setShowFade(el.scrollTop + el.clientHeight < el.scrollHeight - 2);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateFade();
    const ro = new ResizeObserver(updateFade);
    ro.observe(el);
    return () => ro.disconnect();
  }, [updateFade, visible]);

  if (variant === "sheet") {
    return (
      <div className="flex flex-col gap-2">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={personalizadaOpen ?? false}
          onClick={(e) => onAgregarPersonalizada(e.currentTarget)}
          className={cn(
            "flex h-12 shrink-0 items-center justify-center gap-2 rounded-lg border border-dashed border-border text-[15px] font-medium text-muted-foreground outline-none touch-manipulation",
            "transition-colors hover:border-foreground/30 hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none",
          )}
        >
          <Plus className="size-4" aria-hidden="true" />
          Agregar personalizada
        </button>

        {compact && (
          <label className="flex h-11 shrink-0 items-center gap-2 rounded-md border border-border bg-background px-3 text-muted-foreground focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
            <Search className="size-4 shrink-0" aria-hidden="true" />
            <span className="sr-only">Filtrar mis materias</span>
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filtrar mis materias"
              className="h-full w-full min-w-0 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
            />
          </label>
        )}

        {materias.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">
            Todavía no agregaste materias.
          </p>
        ) : visible.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">
            Ninguna coincide con “{filter.trim()}”.
          </p>
        ) : (
          <ul className="-mx-2 flex flex-col">
            {visible.map((materia) => {
              const dias = getDiasResumen(materia);
              return (
                <li key={`${materia.materiaNombre}|${materia.comisionNombre}`}>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={
                      materia.personalizada
                        ? `Configurar ${materia.materiaNombre} (personal)`
                        : `Configurar ${materia.materiaNombre} (${materia.comisionNombre})`
                    }
                    onClick={(e) => onOpenOptions(materia, e.currentTarget)}
                    className={cn(
                      "flex min-h-[60px] w-full items-center gap-3 rounded-lg px-2 text-left outline-none touch-manipulation",
                      "transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-3 shrink-0 rounded-[3px]",
                        getEventSwatch(colorOf(materia)),
                      )}
                    />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-[15px] font-medium">
                        {materia.materiaNombre}
                      </span>
                      {materia.personalizada ? (
                        <span className="flex min-w-0 items-center gap-1.5 text-[13px] tabular-nums text-muted-foreground">
                          <PersonalBadge />
                          <span className="truncate">{dias}</span>
                        </span>
                      ) : (
                        <span className="truncate text-[13px] tabular-nums text-muted-foreground">
                          {materia.comisionNombre}
                          {dias && ` · ${dias}`}
                        </span>
                      )}
                    </span>
                    <ChevronRight
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {materias.length > 0 && (
          <Button
            variant="ghost"
            className="h-11 self-start text-destructive hover:text-destructive touch-manipulation"
            onClick={onRemoveAll}
          >
            <Trash2 />
            Quitar todas
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-1.5 mt-4 flex items-center justify-between pl-1">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground tabular-nums">
          Materias · {materias.length}
        </h2>
        {materias.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                shape="circle"
                className="size-7 text-muted-foreground"
                aria-label="Opciones de la lista"
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem variant="destructive" onSelect={onRemoveAll}>
                <Trash2 />
                Quitar todas
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={personalizadaOpen ?? false}
        onClick={(e) => onAgregarPersonalizada(e.currentTarget)}
        className={cn(
          "mb-1.5 flex h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-md border border-dashed border-border text-[13px] font-medium text-muted-foreground outline-none touch-manipulation",
          "transition-colors hover:border-foreground/30 hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none",
          personalizadaOpen && "border-foreground/30 bg-accent text-foreground",
        )}
      >
        <Plus className="size-4" aria-hidden="true" />
        Agregar personalizada
      </button>

      {compact && (
        <label className="mb-1.5 flex h-8 shrink-0 items-center gap-2 rounded-md border border-border bg-background px-2.5 text-muted-foreground focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
          <Search className="size-4 shrink-0" aria-hidden="true" />
          <span className="sr-only">Filtrar mis materias</span>
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filtrar mis materias"
            className="h-full w-full min-w-0 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
      )}

      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={updateFade}
          className="h-full overflow-y-auto overscroll-contain pr-1 scrollbar-thin"
        >
          {materias.length === 0 ? (
            <p className="px-1 py-2 text-[13px] text-muted-foreground">
              Todavía no agregaste materias.
            </p>
          ) : visible.length === 0 ? (
            <p className="px-1 py-2 text-[13px] text-muted-foreground">
              Ninguna coincide con “{filter.trim()}”.
            </p>
          ) : (
            <ul className="flex flex-col">
              {visible.map((materia) => {
                const active = activeMateria === materia.materiaNombre;
                const dias = getDiasResumen(materia);
                return (
                  <li key={`${materia.materiaNombre}|${materia.comisionNombre}`}>
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      aria-expanded={active}
                      data-materia-anchor={materia.materiaNombre}
                      aria-label={
                        materia.personalizada
                          ? `Configurar ${materia.materiaNombre} (personal)`
                          : `Configurar ${materia.materiaNombre} (${materia.comisionNombre})`
                      }
                      onClick={(e) => onOpenOptions(materia, e.currentTarget)}
                      className={cn(
                        "group flex w-full items-center gap-2.5 rounded-md px-1.5 text-left outline-none touch-manipulation",
                        "transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none",
                        compact ? "min-h-8" : "min-h-11 py-1",
                        active && "bg-accent",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "size-2.5 shrink-0 rounded-[3px]",
                          getEventSwatch(colorOf(materia)),
                        )}
                      />
                      {compact ? (
                        <>
                          <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
                            {materia.materiaNombre}
                          </span>
                          <span className="shrink-0 text-[11.5px] tabular-nums text-muted-foreground group-hover:hidden group-focus-visible:hidden group-aria-expanded:hidden">
                            {dias}
                          </span>
                        </>
                      ) : (
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-[13px] font-medium">
                            {materia.materiaNombre}
                          </span>
                          {materia.personalizada ? (
                            <span className="flex min-w-0 items-center gap-1.5 text-[11.5px] text-muted-foreground">
                              <PersonalBadge />
                              <span className="truncate">{dias}</span>
                            </span>
                          ) : (
                            <span className="truncate text-[11.5px] text-muted-foreground">
                              {materia.comisionNombre}
                              {dias && ` · ${dias}`}
                            </span>
                          )}
                        </span>
                      )}
                      <span
                        aria-hidden="true"
                        className={cn(
                          "flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground",
                          "opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none",
                          active && "bg-background text-foreground opacity-100",
                          compact && "hidden group-hover:flex group-focus-visible:flex group-aria-expanded:flex",
                        )}
                      >
                        <MoreHorizontal className="size-4" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-b from-transparent to-sidebar transition-opacity duration-200 motion-reduce:transition-none",
            showFade ? "opacity-100" : "opacity-0",
          )}
        />
      </div>
    </div>
  );
}
