import { CalendarPlus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "../ui/button";

interface MobileEmptyStateProps {
  /**
   * Nunca eligió carrera ni agregó materias. Se invita a empezar con un botón
   * en la tarjeta, y la barra inferior se esconde: un solo primary.
   */
  firstVisit: boolean;
  onAgregar: () => void;
  className?: string;
}

/** El día sin materias en el perfil: primera visita o perfil vacío. */
export default function MobileEmptyState({
  firstVisit,
  onAgregar,
  className,
}: MobileEmptyStateProps) {
  if (firstVisit) {
    return (
      <section
        aria-labelledby="armar-semana"
        className={cn(
          "mt-4 flex flex-col gap-1 rounded-xl border border-border bg-card p-5 shadow-sm",
          className,
        )}
      >
        <h2
          id="armar-semana"
          className="text-[22px] font-semibold leading-tight tracking-[-0.02em]"
        >
          Armá tu semana
        </h2>
        <p className="text-[15px] text-muted-foreground">
          Buscá tus materias por nombre o por comisión y vas a ver cada día con
          sus horarios y lo que hay entre clase y clase.
        </p>
        <Button
          className="mt-4 h-12 w-full text-[15px] touch-manipulation"
          aria-haspopup="dialog"
          onClick={onAgregar}
        >
          <Plus className="size-5" />
          Agregar materias
        </Button>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          Se guarda en este teléfono, sin cuenta.
        </p>
      </section>
    );
  }

  return (
    <div
      className={cn(
        "mt-4 flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/20 px-6 py-10 text-center",
        className,
      )}
    >
      <CalendarPlus
        className="size-10 text-muted-foreground"
        aria-hidden="true"
      />
      <div className="space-y-1">
        <p className="font-medium">Este perfil todavía no tiene materias</p>
        <p className="text-sm text-muted-foreground">
          Tocá Agregar materias, abajo, para armar tu semana.
        </p>
      </div>
    </div>
  );
}
