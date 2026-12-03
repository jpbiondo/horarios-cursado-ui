import { useId, useMemo, useState } from "react";
import {
  CalendarPlus,
  ChevronRight,
  FileDown,
  Image as ImageIcon,
  Mail,
  Printer,
  Share,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { MateriaByComisionDTO } from "@/types/MateriaByComisionDTO";
import { useLocalStorageState } from "@/hooks/useLocalStorageState";
import {
  buildIcs,
  compareFechas,
  contarClases,
  downloadIcs,
  fechaFromIso,
  fechaToIso,
  FechasCursado,
  formatFechaCorta,
  getFechasSemestre,
  icsFileName,
} from "@/lib/ics";
import { RangoHorario } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { Switcher, SwitcherItem } from "./ui/switcher";
import CalendarImportDialog, { ImportTarget } from "./CalendarImportDialog";
import BottomSheet from "./mobile/BottomSheet";

type FechasGuardadas = Record<string, { inicio: string; fin: string }>;

const isFechasGuardadas = (v: unknown): v is FechasGuardadas =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isBoolean = (v: unknown): v is boolean => typeof v === "boolean";

interface ExportMenuProps {
  /** En la barra contraída sólo entra el ícono. */
  iconOnly?: boolean;
  profileName: string;
  materias: MateriaByComisionDTO[];
  semestreId: number;
  onExportPng: (strategy: "recortado" | "completo") => void;
  onExportPdf: (rango: RangoHorario) => void;
  /**
   * Mobile: el mismo contenido en una hoja inferior, sin botón propio. Se abre
   * con `open` desde afuera.
   */
  asSheet?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const sectionTitle =
  "px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground";

function MenuRow({
  icon: Icon,
  title,
  description,
  onClick,
  sheet,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  onClick: () => void;
  /** En la hoja de mobile: filas de 60 px, con chevron. */
  sheet?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none",
        sheet && "min-h-[60px] touch-manipulation",
      )}
    >
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-md bg-muted text-foreground",
          sheet ? "size-10" : "size-8",
        )}
      >
        <Icon className={sheet ? "size-5" : "size-4"} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn("font-medium", sheet ? "text-[15px]" : "text-sm")}>
          {title}
        </span>
        <span
          className={cn(
            "text-muted-foreground",
            sheet ? "text-[13px]" : "text-xs",
          )}
        >
          {description}
        </span>
      </span>
      {sheet && (
        <ChevronRight
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground"
        />
      )}
    </button>
  );
}

export default function ExportMenu({
  iconOnly,
  profileName,
  materias,
  semestreId,
  onExportPng,
  onExportPdf,
  asSheet,
  open: openProp,
  onOpenChange,
}: ExportMenuProps) {
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const [importTarget, setImportTarget] = useState<ImportTarget | null>(null);
  const [recorte, setRecorte] = useState<RangoHorario>("mis-horas");
  const [editandoFechas, setEditandoFechas] = useState(false);
  const setOpen = (next: boolean) => {
    if (onOpenChange) onOpenChange(next);
    else setOpenState(next);
    if (!next) setEditandoFechas(false);
  };
  const [alarma, setAlarma] = useLocalStorageState(
    "horarios-aviso-15",
    true,
    isBoolean,
  );
  const [fechasGuardadas, setFechasGuardadas] =
    useLocalStorageState<FechasGuardadas>(
      "horarios-fechas-cursado",
      {},
      isFechasGuardadas,
    );
  const desdeId = useId();
  const hastaId = useId();
  const alarmaId = useId();

  const porDefecto = useMemo(() => getFechasSemestre(semestreId), [semestreId]);
  const fechas: FechasCursado = useMemo(() => {
    const guardadas = fechasGuardadas[semestreId];
    const inicio = guardadas && fechaFromIso(guardadas.inicio);
    const fin = guardadas && fechaFromIso(guardadas.fin);
    return inicio && fin && compareFechas(inicio, fin) < 0
      ? { inicio, fin }
      : porDefecto;
  }, [fechasGuardadas, semestreId, porDefecto]);
  const fechasPropias = fechas !== porDefecto;

  const [draft, setDraft] = useState({ inicio: "", fin: "" });
  const draftInicio = fechaFromIso(draft.inicio);
  const draftFin = fechaFromIso(draft.fin);
  const draftValido =
    !!draftInicio && !!draftFin && compareFechas(draftInicio, draftFin) < 0;

  const clases = contarClases(materias);
  const disabled = materias.length === 0;
  const fileName = icsFileName(profileName);

  const descargar = () => {
    const ics = buildIcs({
      materias,
      fechas,
      alarma,
      calendarName: `Horarios UTN · ${profileName}`,
    });
    downloadIcs(ics, fileName);
  };

  const exportarA = (destino: "google" | "apple" | "outlook" | "ics") => {
    descargar();
    setOpen(false);
    if (destino === "google" || destino === "outlook") {
      setImportTarget(destino);
    } else if (destino === "apple") {
      toast.success(`Descargamos ${fileName}`, {
        description: "Abrilo y Calendario te pregunta dónde sumarlo.",
      });
    } else {
      toast.success(`Descargamos ${fileName}`);
    }
  };

  const renderOptions = (sheet: boolean) => (
    <div className={sheet ? "-mx-2" : "px-2 py-1.5"}>
      <h3 className={sectionTitle}>Agregar a tu calendario</h3>
      <MenuRow
        sheet={sheet}
        icon={CalendarPlus}
        title="Google Calendar"
        description="Descarga el archivo y te lleva a Importar"
        onClick={() => exportarA("google")}
      />
      <MenuRow
        sheet={sheet}
        icon={Smartphone}
        title="Apple Calendar"
        description="Se abre directo en Calendario (Mac, iPhone)"
        onClick={() => exportarA("apple")}
      />
      <MenuRow
        sheet={sheet}
        icon={Mail}
        title="Outlook"
        description="Outlook.com o la app de escritorio"
        onClick={() => exportarA("outlook")}
      />

      <h3 className={cn(sectionTitle, "pt-3")}>Descargar</h3>
      <MenuRow
        sheet={sheet}
        icon={FileDown}
        title="Archivo .ics"
        description="Para cualquier otra app de calendario"
        onClick={() => exportarA("ics")}
      />
      <MenuRow
        sheet={sheet}
        icon={ImageIcon}
        title="Imagen PNG"
        description="Para compartir o de fondo de pantalla"
        onClick={() => {
          setOpen(false);
          onExportPng(recorte === "completo" ? "completo" : "recortado");
        }}
      />
      <MenuRow
        sheet={sheet}
        icon={Printer}
        title="PDF para imprimir"
        description="Hoja A4 con toda la semana"
        onClick={() => {
          setOpen(false);
          onExportPdf(recorte);
        }}
      />
      {/* El recorte vale para la imagen y para el PDF. */}
      <div
        className={cn(
          "flex items-center gap-2 pb-1",
          sheet ? "ml-[60px] pt-1" : "ml-[52px]",
        )}
      >
        <span
          className={cn(
            "text-muted-foreground",
            sheet ? "text-[13px]" : "text-xs",
          )}
        >
          Horas
        </span>
        <Switcher
          type="single"
          value={recorte}
          onValueChange={(v) => v && setRecorte(v as RangoHorario)}
          aria-label="Horas de la imagen y el PDF"
          className={sheet ? "h-10" : "h-8 shrink-0"}
        >
          <SwitcherItem
            value="mis-horas"
            className={sheet ? "px-3 text-[13px]" : "px-2 text-xs"}
          >
            Mis horas
          </SwitcherItem>
          <SwitcherItem
            value="completo"
            className={sheet ? "px-3 text-[13px]" : "px-2 text-xs"}
          >
            Día completo
          </SwitcherItem>
        </Switcher>
      </div>
    </div>
  );

  const renderFooter = (sheet: boolean) => (
    <>
      {editandoFechas ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draftValido) return;
            setFechasGuardadas((prev) => ({
              ...prev,
              [semestreId]: { inicio: draft.inicio, fin: draft.fin },
            }));
            setEditandoFechas(false);
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            <label htmlFor={desdeId} className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Primera clase
              <input
                id={desdeId}
                type="date"
                value={draft.inicio}
                onChange={(e) => setDraft((d) => ({ ...d, inicio: e.target.value }))}
                className={cn(
                  "rounded-md border border-input bg-background px-2 tabular-nums text-foreground outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  sheet ? "h-11 text-base" : "h-8 text-sm",
                )}
              />
            </label>
            <label htmlFor={hastaId} className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Última clase
              <input
                id={hastaId}
                type="date"
                value={draft.fin}
                onChange={(e) => setDraft((d) => ({ ...d, fin: e.target.value }))}
                className={cn(
                  "rounded-md border border-input bg-background px-2 tabular-nums text-foreground outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  sheet ? "h-11 text-base" : "h-8 text-sm",
                )}
              />
            </label>
          </div>
          {!draftValido && draft.inicio && draft.fin && (
            <p className="text-xs text-destructive">
              La última clase tiene que ser después de la primera.
            </p>
          )}
          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto px-0 text-muted-foreground"
              disabled={!fechasPropias}
              onClick={() => {
                setFechasGuardadas((prev) => {
                  const next = { ...prev };
                  delete next[semestreId];
                  return next;
                });
                setEditandoFechas(false);
              }}
            >
              Usar las del cuatrimestre
            </Button>
            <div className="flex gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setEditandoFechas(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" variant="outline" size="sm" disabled={!draftValido}>
                Guardar
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <p className="flex items-center justify-between gap-2 text-[12.5px] text-muted-foreground">
          <span>
            Se repite cada semana del{" "}
            <b className="font-semibold tabular-nums text-foreground">
              {formatFechaCorta(fechas.inicio)}
            </b>{" "}
            al{" "}
            <b className="font-semibold tabular-nums text-foreground">
              {formatFechaCorta(fechas.fin)}
            </b>
          </span>
          <button
            type="button"
            onClick={() => {
              setDraft({
                inicio: fechaToIso(fechas.inicio),
                fin: fechaToIso(fechas.fin),
              });
              setEditandoFechas(true);
            }}
            className="shrink-0 rounded-sm font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            Cambiar fechas
          </button>
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={alarmaId} className="text-[13px] font-medium">
          Aviso 15 min antes de cada clase
        </label>
        <button
          id={alarmaId}
          type="button"
          role="switch"
          aria-checked={alarma}
          onClick={() => setAlarma(!alarma)}
          className={cn(
            "relative h-5 w-8.5 shrink-0 rounded-full outline-none transition-colors motion-reduce:transition-none",
            "focus-visible:ring-[3px] focus-visible:ring-ring/50",
            alarma ? "bg-foreground" : "bg-input",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "absolute left-0.5 top-0.5 size-4 rounded-full bg-background shadow-sm transition-transform motion-reduce:transition-none",
              alarma && "translate-x-3.5",
            )}
          />
        </button>
      </div>
    </>
  );

  const resumen = `${materias.length} ${materias.length === 1 ? "materia" : "materias"} · ${clases} ${clases === 1 ? "clase" : "clases"} por semana`;

  const importDialog = (
    <CalendarImportDialog
      target={importTarget}
      fileName={fileName}
      clases={clases}
      fechas={fechas}
      onDownloadAgain={descargar}
      onBack={() => {
        setImportTarget(null);
        setOpen(true);
      }}
      onClose={() => setImportTarget(null)}
    />
  );

  if (asSheet) {
    return (
      <>
        <BottomSheet
          open={open}
          onOpenChange={setOpen}
          title={`Exportar ${profileName}`}
          description={resumen}
          footer={
            <div className="flex flex-col gap-2.5">{renderFooter(true)}</div>
          }
          footerClassName="bg-muted/40"
        >
          {renderOptions(true)}
        </BottomSheet>
        {importDialog}
      </>
    );
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          {iconOnly ? (
            <Button
              variant="ghost"
              size="icon"
              shape="circle"
              disabled={disabled}
              aria-label="Exportar horario"
            >
              <Share />
            </Button>
          ) : (
            <Button
              variant="ghost"
              className="flex-1 justify-start data-[state=open]:bg-accent"
              disabled={disabled}
            >
              <Share />
              Exportar
            </Button>
          )}
        </PopoverTrigger>
        <PopoverContent
          side="right"
          align="end"
          sideOffset={12}
          className="w-98 p-0"
          aria-label="Exportar horario"
        >
          <div className="border-b border-border px-4 pb-3 pt-3.5">
            <h2 className="text-[15px] font-semibold leading-snug tracking-[-0.011em]">
              Exportar {profileName}
            </h2>
            <p className="text-[12.5px] tabular-nums text-muted-foreground">
              {resumen}
            </p>
          </div>

          {renderOptions(false)}

          <div className="flex flex-col gap-2.5 border-t border-border bg-muted/40 px-4 py-3">
            {renderFooter(false)}
          </div>
        </PopoverContent>
      </Popover>

      {importDialog}
    </>
  );
}
