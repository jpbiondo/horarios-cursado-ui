import { Check, ExternalLink } from "lucide-react";
import { FechasCursado, formatFechaCorta } from "@/lib/ics";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

export type ImportTarget = "google" | "outlook";

/**
 * Ni Google ni Outlook aceptan un .ics por URL sin un servidor que lo
 * publique, así que se descarga y se lleva al usuario a la página de importar.
 */
const DESTINOS: Record<
  ImportTarget,
  { nombre: string; url: string; abrir: string; paso2: string; paso3: string }
> = {
  google: {
    nombre: "Google Calendar",
    url: "https://calendar.google.com/calendar/r/settings/export",
    abrir: "Abrir Google Calendar",
    paso2: "Abrí la importación de Google Calendar",
    paso3: "Elegí el archivo y en qué calendario guardarlo",
  },
  outlook: {
    nombre: "Outlook",
    url: "https://outlook.live.com/calendar/0/addcalendar",
    abrir: "Abrir Outlook",
    paso2: "Abrí “Agregar calendario” en Outlook",
    paso3: "Elegí “Cargar desde archivo”, el archivo y el calendario",
  },
};

interface CalendarImportDialogProps {
  target: ImportTarget | null;
  fileName: string;
  clases: number;
  fechas: FechasCursado;
  onDownloadAgain: () => void;
  onBack: () => void;
  onClose: () => void;
}

const stepNumber =
  "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums";

export default function CalendarImportDialog({
  target,
  fileName,
  clases,
  fechas,
  onDownloadAgain,
  onBack,
  onClose,
}: CalendarImportDialogProps) {
  const destino = target ? DESTINOS[target] : null;

  return (
    <Dialog open={target !== null} onOpenChange={(o) => !o && onClose()}>
      {destino && (
        <DialogContent className="max-w-md gap-5 rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-[17px] tracking-[-0.011em]">
              Agregar a {destino.nombre}
            </DialogTitle>
            <DialogDescription className="tabular-nums">
              {clases} {clases === 1 ? "clase semanal" : "clases semanales"},
              del {formatFechaCorta(fechas.inicio)} al{" "}
              {formatFechaCorta(fechas.fin)}.
            </DialogDescription>
          </DialogHeader>

          <ol className="flex flex-col gap-4">
            <li className="flex gap-3">
              <span className={`${stepNumber} bg-foreground text-background`}>
                <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                <span className="sr-only">Paso 1, hecho</span>
              </span>
              <div className="flex flex-col">
                <span className="text-sm font-medium">Descargamos tu horario</span>
                <span className="text-[13px] text-muted-foreground">
                  {fileName} ·{" "}
                  <button
                    type="button"
                    onClick={onDownloadAgain}
                    className="rounded-sm font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    Descargar de nuevo
                  </button>
                </span>
              </div>
            </li>
            <li className="flex gap-3">
              <span className={`${stepNumber} ring-1 ring-inset ring-border`}>2</span>
              <div className="flex flex-col items-start gap-2">
                <span className="text-sm font-medium">{destino.paso2}</span>
                <Button asChild variant="outline" size="sm">
                  <a href={destino.url} target="_blank" rel="noopener noreferrer">
                    {destino.abrir}
                    <ExternalLink />
                    <span className="sr-only">(se abre en otra pestaña)</span>
                  </a>
                </Button>
              </div>
            </li>
            <li className="flex gap-3">
              <span className={`${stepNumber} ring-1 ring-inset ring-border`}>3</span>
              <div className="flex flex-col">
                <span className="text-sm font-medium">{destino.paso3}</span>
                <span className="text-[13px] text-muted-foreground">
                  Conviene crear antes un calendario aparte, por ejemplo
                  “Cursada”. Si después cambiás de comisión, lo borrás entero
                  sin tocar tus otros eventos.
                </span>
              </div>
            </li>
          </ol>

          <DialogFooter>
            <Button variant="ghost" onClick={onBack}>
              Volver
            </Button>
            <Button onClick={onClose}>Listo</Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
