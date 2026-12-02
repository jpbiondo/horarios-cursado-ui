import { useEffect, useId, useMemo, useState } from "react";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { MateriaByComisionDTO } from "@/types/MateriaByComisionDTO";
import { MateriaOverride } from "@/types/Profile";
import { formatHorarios } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import {
  EVENT_COLOR_LABELS,
  EVENT_COLOR_PALETTE,
  EventColor,
  getEventSwatch,
  getEventRing,
} from "@/lib/eventColors";
import { NOMBRE_CORTO_MAX } from "@/lib/profilesStorage";
import { useComisionesAlternativas } from "@/hooks/useComisionesAlternativas";
import { Button } from "./ui/button";
import { Popover, PopoverAnchor, PopoverContent } from "./ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "./ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

interface MateriaConfigPopoverProps {
  materia: MateriaByComisionDTO | null;
  /** Fila de la lista o bloque de la grilla desde donde se abrió. */
  anchor: HTMLElement | null;
  /**
   * En mobile no hay lugar para un popover al costado: se abre como hoja
   * inferior, sin ancla.
   */
  asSheet?: boolean;
  /** Color con el que se está dibujando (elegido o automático). */
  color: string;
  override: MateriaOverride | undefined;
  semestreId: number;
  seleccionadas: MateriaByComisionDTO[];
  onClose: () => void;
  onChangeOverride: (patch: Partial<MateriaOverride>) => void;
  onChangeComision: (nueva: MateriaByComisionDTO) => void;
  onRemove: (materia: MateriaByComisionDTO) => void;
}

const sectionLabel =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground";

function ConfigBody({
  materia,
  color,
  override,
  semestreId,
  seleccionadas,
  onChangeOverride,
  onChangeComision,
  onRemove,
  titleAs: Title,
  descriptionAs: Description,
}: Omit<MateriaConfigPopoverProps, "anchor" | "asSheet" | "onClose" | "materia"> & {
  materia: MateriaByComisionDTO;
  titleAs: React.ElementType;
  descriptionAs: React.ElementType;
}) {
  const nombreId = useId();
  const ocultaId = useId();
  const nombreHelpId = useId();
  const [nombreCorto, setNombreCorto] = useState(override?.nombreCorto ?? "");
  // Si cambia la materia (otro bloque con el popover abierto), el input sigue.
  useEffect(() => {
    setNombreCorto(override?.nombreCorto ?? "");
  }, [materia.materiaNombre, override?.nombreCorto]);

  const { alternativas, loading, sinPlan } = useComisionesAlternativas(
    materia,
    semestreId,
    seleccionadas,
  );
  const oculta = override?.oculta ?? false;

  return (
    <>
      <div className="border-b border-border px-4 pb-3 pt-3.5 pr-10">
        <Title className="text-[15px] font-semibold leading-snug tracking-[-0.011em] text-foreground">
          {materia.materiaNombre}
        </Title>
        <Description className="text-[12.5px] tabular-nums text-muted-foreground">
          {formatHorarios(materia)}
        </Description>
      </div>

      <div className="flex flex-col gap-4 px-4 py-3.5">
        <fieldset>
          <legend className={sectionLabel}>Color</legend>
          <div className="grid grid-cols-10 justify-items-center gap-1">
            {EVENT_COLOR_PALETTE.map((c: EventColor) => {
              const selected = c === color;
              return (
                <button
                  key={c}
                  type="button"
                  aria-label={EVENT_COLOR_LABELS[c]}
                  aria-pressed={selected}
                  onClick={() => onChangeOverride({ color: c })}
                  className={cn(
                    "flex size-[26px] items-center justify-center rounded-full text-white outline-none touch-manipulation",
                    "transition-transform hover:scale-110 motion-reduce:transition-none motion-reduce:hover:scale-100",
                    "focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    getEventSwatch(c),
                    selected &&
                      cn("ring-2 ring-offset-2 ring-offset-popover", getEventRing(c)),
                  )}
                >
                  {selected && <Check className="size-3.5" strokeWidth={3} />}
                </button>
              );
            })}
          </div>
          {override?.color && (
            <button
              type="button"
              onClick={() => onChangeOverride({ color: undefined })}
              className="mt-1.5 rounded-sm text-xs text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              Usar el color automático
            </button>
          )}
        </fieldset>

        <div>
          <label htmlFor={nombreId} className={sectionLabel}>
            Nombre corto
          </label>
          <input
            id={nombreId}
            value={nombreCorto}
            maxLength={NOMBRE_CORTO_MAX}
            autoComplete="off"
            placeholder={materia.materiaNombreAbrev || materia.materiaNombre}
            aria-describedby={nombreHelpId}
            onChange={(e) => {
              setNombreCorto(e.target.value);
              onChangeOverride({ nombreCorto: e.target.value.trim() || undefined });
            }}
            className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm font-medium outline-none placeholder:font-normal placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
          <p id={nombreHelpId} className="mt-1.5 text-xs text-muted-foreground">
            Si lo completás, se usa en todos los bloques. Si no, sólo donde no
            entra el nombre completo y en la imagen exportada.
          </p>
        </div>

        <div>
          <span className={sectionLabel}>Comisión</span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                disabled={!loading && alternativas.length === 0}
                className="group flex h-9 w-full items-center justify-between rounded-md border border-input bg-background px-2.5 text-left text-sm font-medium outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-default disabled:hover:bg-background motion-reduce:transition-none"
                aria-label={`Comisión ${materia.comisionNombre}. Cambiar de comisión`}
              >
                {materia.comisionNombre}
                <span className="flex items-center gap-1.5 text-[12.5px] font-normal text-muted-foreground">
                  {loading ? (
                    <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
                  ) : sinPlan ? (
                    "Elegí tu carrera para ver otras"
                  ) : alternativas.length === 0 ? (
                    "Ninguna otra entra"
                  ) : alternativas.length === 1 ? (
                    "1 más que entra"
                  ) : (
                    `${alternativas.length} más que entran`
                  )}
                  {alternativas.length > 0 && (
                    <ChevronDown className="size-3.5 transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
                  )}
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="w-(--radix-dropdown-menu-trigger-width)"
            >
              <DropdownMenuLabel className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Entran en tu horario
              </DropdownMenuLabel>
              {alternativas.map((alt) => (
                <DropdownMenuItem
                  key={alt.comisionNombre}
                  onSelect={() => onChangeComision(alt)}
                  className="flex-col items-start gap-0"
                >
                  <span className="font-medium">{alt.comisionNombre}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {formatHorarios(alt)}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex items-center justify-between gap-3">
          <label htmlFor={ocultaId} className="text-[13.5px] font-medium">
            Ocultar del calendario
          </label>
          <button
            id={ocultaId}
            type="button"
            role="switch"
            aria-checked={oculta}
            onClick={() => onChangeOverride({ oculta: !oculta || undefined })}
            className={cn(
              "relative h-5 w-8.5 shrink-0 rounded-full outline-none transition-colors motion-reduce:transition-none",
              "focus-visible:ring-[3px] focus-visible:ring-ring/50",
              oculta ? "bg-foreground" : "bg-input",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "absolute left-0.5 top-0.5 size-4 rounded-full bg-background shadow-sm transition-transform motion-reduce:transition-none",
                oculta && "translate-x-3.5",
              )}
            />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2.5 shrink-0 text-destructive hover:text-destructive"
          onClick={() => onRemove(materia)}
        >
          Quitar del horario
        </Button>
        <span className="whitespace-nowrap text-xs text-muted-foreground">
          Los cambios se guardan solos
        </span>
      </div>
    </>
  );
}

/**
 * El foco entra al diálogo pero no al primer color: con el anillo de foco
 * encima, parecería el elegido.
 */
const focusContainer = (e: Event) => {
  e.preventDefault();
  (e.currentTarget as HTMLElement | null)?.focus();
};

export default function MateriaConfigPopover(props: MateriaConfigPopoverProps) {
  const { materia, anchor, asSheet, onClose } = props;
  const virtualRef = useMemo(() => ({ current: anchor }), [anchor]);

  if (asSheet) {
    return (
      <Sheet open={materia !== null} onOpenChange={(o) => !o && onClose()}>
        <SheetContent
          side="bottom"
          className="max-h-[88dvh] gap-0 overflow-y-auto rounded-t-xl p-0 pb-2"
          onOpenAutoFocus={focusContainer}
        >
          {materia && (
            <ConfigBody
              {...props}
              materia={materia}
              titleAs={SheetTitle}
              descriptionAs={SheetDescription}
            />
          )}
        </SheetContent>
      </Sheet>
    );
  }

  const open = materia !== null && anchor !== null;
  return (
    <Popover open={open} onOpenChange={(next) => !next && onClose()}>
      {anchor && (
        <PopoverAnchor
          virtualRef={virtualRef as React.RefObject<HTMLElement>}
        />
      )}
      {materia && (
        <PopoverContent
          side="right"
          role="dialog"
          className="w-[330px] p-0"
          aria-label={`Configurar ${materia.materiaNombre}`}
          onOpenAutoFocus={focusContainer}
          // Sin trigger propio, el foco vuelve a donde se abrió.
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            if (anchor?.isConnected) anchor.focus();
          }}
          // Click en otro bloque o fila: lo abre ese, no hace falta cerrar antes.
          onInteractOutside={(e) => {
            const target = e.target as HTMLElement | null;
            if (target?.closest("[data-materia-anchor]")) e.preventDefault();
          }}
        >
          <ConfigBody
            {...props}
            materia={materia}
            titleAs="h2"
            descriptionAs="p"
          />
        </PopoverContent>
      )}
    </Popover>
  );
}
