import { useEffect, useId, useMemo, useState } from "react";
import { Check, Pencil } from "lucide-react";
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
import { Button } from "./ui/button";
import { Popover, PopoverAnchor, PopoverContent } from "./ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "./ui/sheet";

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
  onClose: () => void;
  onChangeOverride: (patch: Partial<MateriaOverride>) => void;
  onRemove: (materia: MateriaByComisionDTO) => void;
  /**
   * Abre el formulario de edición: nombre y horarios en las personalizadas,
   * sólo los horarios en las de la base (por si la base los tiene mal).
   */
  onEdit?: (materia: MateriaByComisionDTO) => void;
}

const sectionLabel =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground";

function ConfigBody({
  materia,
  color,
  override,
  onChangeOverride,
  onRemove,
  onEdit,
  titleAs: Title,
  descriptionAs: Description,
}: Omit<
  MateriaConfigPopoverProps,
  "anchor" | "asSheet" | "onClose" | "materia"
> & {
  materia: MateriaByComisionDTO;
  titleAs: React.ElementType;
  descriptionAs: React.ElementType;
}) {
  const nombreId = useId();
  const nombreHelpId = useId();
  const [nombreCorto, setNombreCorto] = useState(override?.nombreCorto ?? "");
  // Si cambia la materia (otro bloque con el popover abierto), el input sigue.
  useEffect(() => {
    setNombreCorto(override?.nombreCorto ?? "");
  }, [materia.materiaNombre, override?.nombreCorto]);

  return (
    <>
      <div className="border-b border-border px-4 pb-3 pt-3.5 pr-10">
        <Title className="text-[15px] font-semibold leading-snug tracking-[-0.011em] text-foreground">
          {materia.materiaNombre}
        </Title>
        <Description className="text-[12.5px] tabular-nums text-muted-foreground">
          {formatHorarios(materia)}
          {materia.nota && (
            <span className="block truncate">{materia.nota}</span>
          )}
          {materia.horariosOriginales && (
            <span className="block">Horario corregido por vos</span>
          )}
        </Description>
        {onEdit && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2.5"
            onClick={() => onEdit(materia)}
          >
            <Pencil />
            {materia.personalizada
              ? "Editar nombre y horarios"
              : "Corregir horarios"}
          </Button>
        )}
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
                      cn(
                        "ring-2 ring-offset-2 ring-offset-popover",
                        getEventRing(c),
                      ),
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

        {/* Las personalizadas tienen su nombre corto en el formulario de
            edición: uno solo, no dos que se pisen. */}
        {!materia.personalizada && (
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
                onChangeOverride({
                  nombreCorto: e.target.value.trim() || undefined,
                });
              }}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm font-medium outline-none placeholder:font-normal placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
            <p
              id={nombreHelpId}
              className="mt-1.5 text-xs text-muted-foreground"
            >
              Si lo completás, se usa en todos los bloques. Si no, sólo donde no
              entra el nombre completo y en la imagen exportada.
            </p>
          </div>
        )}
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
        <span className="text-xs text-muted-foreground">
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
