import { useMemo } from "react";
import { MateriaByComisionDTO } from "@/types/MateriaByComisionDTO";
import { formatHorarios } from "@/lib/schedule";
import { Button } from "./ui/button";
import { Popover, PopoverAnchor, PopoverContent } from "./ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "./ui/sheet";

interface MateriaConfigPopoverProps {
  materia: MateriaByComisionDTO | null;
  /** Fila de la lista o bloque de la grilla desde donde se abrió. */
  anchor: HTMLElement | null;
  /**
   * En mobile no hay lugar para un popover al costado: se abre como hoja
   * inferior, sin ancla.
   */
  asSheet?: boolean;
  onClose: () => void;
  onRemove: (materia: MateriaByComisionDTO) => void;
}

function ConfigBody({
  materia,
  onRemove,
  titleAs: Title,
  descriptionAs: Description,
}: {
  materia: MateriaByComisionDTO;
  onRemove: (materia: MateriaByComisionDTO) => void;
  titleAs: React.ElementType;
  descriptionAs: React.ElementType;
}) {
  return (
    <>
      <div className="border-b border-border px-4 pb-3 pt-3.5 pr-10">
        <Title className="text-[15px] font-semibold leading-snug tracking-[-0.011em] text-foreground">
          {materia.materiaNombre}
        </Title>
        <Description className="text-[12.5px] tabular-nums text-muted-foreground">
          {materia.comisionNombre} · {formatHorarios(materia)}
        </Description>
      </div>
      <div className="flex items-center justify-between px-4 py-2.5">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2.5 text-destructive hover:text-destructive"
          onClick={() => onRemove(materia)}
        >
          Quitar del horario
        </Button>
      </div>
    </>
  );
}

export default function MateriaConfigPopover({
  materia,
  anchor,
  asSheet,
  onClose,
  onRemove,
}: MateriaConfigPopoverProps) {
  const virtualRef = useMemo(() => ({ current: anchor }), [anchor]);

  if (asSheet) {
    return (
      <Sheet open={materia !== null} onOpenChange={(o) => !o && onClose()}>
        <SheetContent side="bottom" className="gap-0 rounded-t-xl p-0 pb-2">
          {materia && (
            <ConfigBody
              materia={materia}
              onRemove={onRemove}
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
          // Sin trigger propio, el foco vuelve a donde se abrió.
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            anchor?.focus();
          }}
        >
          <ConfigBody
            materia={materia}
            onRemove={onRemove}
            titleAs="h2"
            descriptionAs="p"
          />
        </PopoverContent>
      )}
    </Popover>
  );
}
