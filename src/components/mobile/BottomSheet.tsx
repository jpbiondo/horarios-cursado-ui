import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "../ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "../ui/sheet";

interface BottomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  /** Línea de apoyo debajo del título. Si falta, se describe sólo para lectores. */
  description?: React.ReactNode;
  srDescription?: string;
  children: React.ReactNode;
  /** Acciones al pie, cerca del pulgar. */
  footer?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  footerClassName?: string;
  style?: React.CSSProperties;
  /** Lo pasa a SheetContent (p. ej. `data-agregar-panel`). */
  contentProps?: React.HTMLAttributes<HTMLDivElement> &
    Record<`data-${string}`, unknown>;
}

/**
 * Hoja inferior de mobile: barrita de arrastre, título visible y cerrar de
 * 44 px. Todo lo que no es el día se abre así.
 */
export default function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  srDescription,
  children,
  footer,
  className,
  bodyClassName,
  footerClassName,
  style,
  contentProps,
}: BottomSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        {...contentProps}
        style={style}
        side="bottom"
        className={cn(
          "max-h-[92dvh] gap-0 rounded-t-xl p-0 lg:hidden",
          "data-[state=closed]:duration-200 data-[state=open]:duration-300 motion-reduce:animate-none",
          // La X por defecto de SheetContent: usamos la nuestra, de 44 px.
          "[&>button:last-child]:hidden",
          className,
        )}
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border"
        />
        <div className="flex shrink-0 items-start gap-3 py-2 pl-4 pr-2">
          <div className="flex min-w-0 flex-1 flex-col pt-1.5">
            <SheetTitle className="text-lg leading-snug tracking-[-0.011em]">
              {title}
            </SheetTitle>
            {description ? (
              <SheetDescription className="text-[13px] tabular-nums">
                {description}
              </SheetDescription>
            ) : (
              <SheetDescription className="sr-only">
                {srDescription}
              </SheetDescription>
            )}
          </div>
          <SheetClose asChild>
            <Button
              variant="ghost"
              shape="circle"
              className="size-11 shrink-0 touch-manipulation"
              aria-label="Cerrar"
            >
              <X className="size-5" />
            </Button>
          </SheetClose>
        </div>
        <div
          className={cn(
            "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4",
            bodyClassName,
          )}
        >
          {children}
        </div>
        {footer && (
          <div
            className={cn(
              "shrink-0 border-t border-border px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3",
              footerClassName,
            )}
          >
            {footer}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
