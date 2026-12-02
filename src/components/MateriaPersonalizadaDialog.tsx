import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ChevronDown,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import { MateriaByComisionDTO } from "@/types/MateriaByComisionDTO";
import {
  EVENT_COLOR_LABELS,
  EVENT_COLOR_PALETTE,
  EventColor,
  getEventRing,
  getEventSwatch,
} from "@/lib/eventColors";
import { NOMBRE_CORTO_MAX } from "@/lib/profilesStorage";
import {
  borradorFromMateria,
  buildPersonalizada,
  corregirHorarios,
  DIAS_SEMANA,
  ERROR_HORAS_INCOMPLETAS,
  getChoquePersonalizada,
  HORA_MINIMA,
  horaMinimaCorreccion,
  HorarioBorrador,
  nextHorario,
  NOMBRE_PERSONALIZADA_MAX,
  NOTA_MAX,
  ordenarHorarios,
  PersonalizadaBorrador,
  validarCorreccion,
  validarHorarios,
  validarNombre,
  validarPersonalizada,
} from "@/lib/personalizada";
import { formatDuration } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Popover, PopoverAnchor, PopoverContent } from "./ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "./ui/sheet";

interface MateriaPersonalizadaDialogProps {
  open: boolean;
  /** El botón que lo abrió; el popover se ubica a su derecha. */
  anchor: HTMLElement | null;
  /** En mobile se abre como hoja inferior. */
  asSheet?: boolean;
  /**
   * Las materias del perfil: para el aviso de superposición y nombres
   * repetidos. Al editar, sin la que se edita.
   */
  materias: MateriaByComisionDTO[];
  /**
   * Con una materia, el formulario la edita en lugar de crear una nueva. Si
   * es de la base, sólo se corrigen sus horarios: el nombre, la comisión y el
   * color son de la base o del popover de configuración.
   */
  editing?: { materia: MateriaByComisionDTO; color: EventColor } | null;
  /** Colores ya usados: el selector arranca en uno libre. */
  usedColors: string[];
  onClose: () => void;
  onAdd: (materia: MateriaByComisionDTO, color: EventColor) => void;
  /** Vuelve una materia de la base a los horarios que trae la base. */
  onRestore?: (materia: MateriaByComisionDTO) => void;
}

/** El título del formulario según lo que se está haciendo. */
const tituloDe = (editing: MateriaPersonalizadaDialogProps["editing"]) =>
  !editing
    ? "Materia personalizada"
    : editing.materia.personalizada
      ? "Editar materia personalizada"
      : "Corregir horarios";

const sectionLabel =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground";

const fieldClass =
  "h-9 rounded-md border border-input bg-background px-2.5 text-sm font-medium tabular-nums outline-none placeholder:font-normal placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30";

/** Texto de error debajo de un campo. */
function FieldError({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  return (
    <p
      id={id}
      className="mt-1 flex items-center gap-1 text-[12px] font-medium text-destructive"
    >
      <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}

function FormBody({
  materias,
  usedColors,
  editing,
  onClose,
  onAdd,
  onRestore,
  titleAs: Title,
  descriptionAs: Description,
}: Omit<MateriaPersonalizadaDialogProps, "open" | "anchor" | "asSheet"> & {
  titleAs: React.ElementType;
  descriptionAs: React.ElementType;
}) {
  const baseId = useId();
  // Una materia de la base: sólo se corrigen los horarios.
  const corrigiendo =
    editing && !editing.materia.personalizada ? editing.materia : null;
  const horaMinima = corrigiendo
    ? horaMinimaCorreccion(corrigiendo)
    : HORA_MINIMA;
  const ids = {
    nombre: `${baseId}-nombre`,
    nombreError: `${baseId}-nombre-error`,
    corto: `${baseId}-corto`,
    nota: `${baseId}-nota`,
    choque: `${baseId}-choque`,
    horarioError: (id: string) => `${baseId}-${id}-error`,
  };
  const [borrador, setBorrador] = useState<PersonalizadaBorrador>(() =>
    editing
      ? borradorFromMateria(editing.materia)
      : { nombre: "", corto: "", horarios: [nextHorario()], nota: "" },
  );
  const [color, setColor] = useState<EventColor>(
    () =>
      editing?.color ??
      EVENT_COLOR_PALETTE.find((c) => !usedColors.includes(c)) ??
      EVENT_COLOR_PALETTE[0],
  );
  // "Falta completar" sólo se marca en lo que ya se tocó: un formulario
  // recién abierto no arranca lleno de errores. Lo que está mal (un horario
  // fuera de rango, un nombre repetido) se marca apenas se escribe.
  const [nombreTocado, setNombreTocado] = useState(false);
  const [horariosTocados, setHorariosTocados] = useState<Set<string>>(
    () => new Set(),
  );

  // Al editar, el popover de configuración que se cierra devuelve el foco a
  // su ancla después de que este abre; lo traemos de vuelta al primer campo:
  // el nombre o, al corregir horarios, el primer día.
  const nombreRef = useRef<HTMLInputElement>(null);
  const rowsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = setTimeout(
      () =>
        (
          nombreRef.current ?? rowsRef.current?.querySelector("select")
        )?.focus(),
      0,
    );
    return () => clearTimeout(t);
  }, []);

  const [focusRow, setFocusRow] = useState<string | null>(null);
  useEffect(() => {
    if (!focusRow) return;
    rowsRef.current
      ?.querySelector<HTMLSelectElement>(`[data-horario="${focusRow}"] select`)
      ?.focus();
    setFocusRow(null);
  }, [focusRow]);

  const nombreError = corrigiendo
    ? null
    : validarNombre(borrador.nombre, materias);
  const mostrarNombreError =
    nombreError !== null && (nombreTocado || borrador.nombre.trim() !== "");
  const erroresHorarios = useMemo(
    () => validarHorarios(borrador.horarios, horaMinima),
    [borrador.horarios, horaMinima],
  );
  const errorDe = (h: HorarioBorrador) => {
    const error = erroresHorarios.get(h.id);
    if (!error) return null;
    if (error === ERROR_HORAS_INCOMPLETAS && !horariosTocados.has(h.id))
      return null;
    return error;
  };
  const puedeGuardar =
    (corrigiendo
      ? validarCorreccion(borrador.horarios, horaMinima)
      : validarPersonalizada(borrador, materias)) === null;
  const choque = useMemo(
    () => getChoquePersonalizada(borrador.horarios, materias),
    [borrador.horarios, materias],
  );

  const set = (patch: Partial<PersonalizadaBorrador>) =>
    setBorrador((b) => ({ ...b, ...patch }));

  const setHorario = (id: string, patch: Partial<HorarioBorrador>) =>
    setBorrador((b) => ({
      ...b,
      horarios: b.horarios.map((h) => (h.id === id ? { ...h, ...patch } : h)),
    }));

  const tocarHorario = (id: string) =>
    setHorariosTocados((s) => (s.has(id) ? s : new Set(s).add(id)));

  // Las filas se ordenan por día cuando el foco sale de la lista, no mientras
  // se escribe: una fila que salta de lugar bajo el cursor desorienta.
  const ordenar = () =>
    setBorrador((b) => ({ ...b, horarios: ordenarHorarios(b.horarios) }));

  const agregarHorario = () => {
    const nuevo = nextHorario(borrador.horarios[borrador.horarios.length - 1]);
    setBorrador((b) => ({
      ...b,
      horarios: ordenarHorarios([...b.horarios, nuevo]),
    }));
    setFocusRow(nuevo.id);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!puedeGuardar) {
      setNombreTocado(true);
      setHorariosTocados(new Set(borrador.horarios.map((h) => h.id)));
      return;
    }
    onAdd(
      corrigiendo
        ? corregirHorarios(corrigiendo, borrador.horarios)
        : buildPersonalizada(borrador),
      color,
    );
  };

  const timeClass = cn(
    fieldClass,
    "w-[78px] min-w-0 px-2 [&::-webkit-calendar-picker-indicator]:hidden",
  );

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
      <div className="flex items-center justify-between pb-1 pl-4 pr-2.5 pt-3">
        <Title className="text-[15px] font-semibold leading-snug tracking-[-0.011em] text-foreground">
          {tituloDe(editing)}
        </Title>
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
      <Description className="mx-4 mb-3 text-[12.5px] leading-snug text-muted-foreground">
        {corrigiendo ? (
          <>
            <span className="font-medium text-foreground">
              {corrigiendo.materiaNombre} · {corrigiendo.comisionNombre}
            </span>
            . Si el horario que cursás no es el que figura, cambialo acá: sólo
            cambia en tu horario.
          </>
        ) : (
          "Para lo que no está en la base: una electiva de otra facultad, un idioma, el trabajo."
        )}
      </Description>

      <div className="flex flex-col gap-3.5 px-4 pb-4">
        {!corrigiendo && (
          <div className="grid grid-cols-[minmax(0,1fr)_84px] gap-2">
            <div>
              <label htmlFor={ids.nombre} className={sectionLabel}>
                Nombre
              </label>
              <input
                id={ids.nombre}
                ref={nombreRef}
                value={borrador.nombre}
                maxLength={NOMBRE_PERSONALIZADA_MAX}
                autoComplete="off"
                autoFocus
                placeholder="Alemán I"
                aria-invalid={mostrarNombreError || undefined}
                aria-describedby={
                  mostrarNombreError ? ids.nombreError : undefined
                }
                onChange={(e) => set({ nombre: e.target.value })}
                onBlur={() => setNombreTocado(true)}
                className={cn(fieldClass, "w-full")}
              />
            </div>
            <div>
              <label htmlFor={ids.corto} className={sectionLabel}>
                Corto
              </label>
              <input
                id={ids.corto}
                value={borrador.corto}
                maxLength={NOMBRE_CORTO_MAX}
                autoComplete="off"
                placeholder="ALE"
                onChange={(e) => set({ corto: e.target.value })}
                className={cn(fieldClass, "w-full")}
              />
            </div>
            {mostrarNombreError && (
              <div className="col-span-2 -mt-1">
                <FieldError id={ids.nombreError}>{nombreError}</FieldError>
              </div>
            )}
          </div>
        )}

        <fieldset>
          <legend className={sectionLabel}>
            Horarios
            <span className="ml-1.5 font-medium normal-case tracking-normal">
              · de {horaMinima} a 00:00
            </span>
          </legend>
          <div
            ref={rowsRef}
            className="flex flex-col gap-1.5"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null))
                ordenar();
            }}
          >
            {borrador.horarios.map((h, i) => {
              const error = errorDe(h);
              const errorId = ids.horarioError(h.id);
              const n = i + 1;
              const describedBy = error ? errorId : undefined;
              return (
                <div key={h.id} data-horario={h.id}>
                  <div className="flex items-center gap-1.5">
                    <div className="relative w-[112px] shrink-0">
                      <select
                        aria-label={`Día del horario ${n}`}
                        value={h.dia}
                        onChange={(e) =>
                          setHorario(h.id, { dia: e.target.value })
                        }
                        className={cn(
                          fieldClass,
                          "w-full appearance-none pr-7 font-medium",
                        )}
                      >
                        {DIAS_SEMANA.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        aria-hidden="true"
                        className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                      />
                    </div>
                    <input
                      type="time"
                      aria-label={`Desde, horario ${n}`}
                      value={h.desde}
                      step={300}
                      required
                      aria-invalid={error ? true : undefined}
                      aria-describedby={describedBy}
                      onChange={(e) =>
                        setHorario(h.id, { desde: e.target.value })
                      }
                      onBlur={() => tocarHorario(h.id)}
                      className={timeClass}
                    />
                    <span aria-hidden="true" className="text-muted-foreground">
                      –
                    </span>
                    <input
                      type="time"
                      aria-label={`Hasta, horario ${n}`}
                      value={h.hasta}
                      step={300}
                      required
                      aria-invalid={error ? true : undefined}
                      aria-describedby={describedBy}
                      onChange={(e) =>
                        setHorario(h.id, { hasta: e.target.value })
                      }
                      onBlur={() => tocarHorario(h.id)}
                      className={timeClass}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      shape="circle"
                      className="ml-auto text-muted-foreground"
                      aria-label={`Quitar horario ${n}`}
                      disabled={borrador.horarios.length === 1}
                      onClick={() =>
                        set({
                          horarios: borrador.horarios.filter(
                            (x) => x.id !== h.id,
                          ),
                        })
                      }
                    >
                      <X />
                    </Button>
                  </div>
                  {error && <FieldError id={errorId}>{error}</FieldError>}
                </div>
              );
            })}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ml-1 mt-1.5 px-1 font-semibold has-[>svg]:px-1"
            onClick={agregarHorario}
          >
            <Plus />
            Otro día
          </Button>
          <p
            id={ids.choque}
            aria-live="polite"
            className={cn(
              "mt-1 flex items-center gap-1.5 text-[12.5px] font-medium",
              choque
                ? "text-amber-700 dark:text-amber-400"
                : "text-green-700 dark:text-green-400",
            )}
          >
            {choque ? (
              <>
                <AlertTriangle
                  className="size-3.5 shrink-0"
                  aria-hidden="true"
                />
                Se superpone {formatDuration(choque.minutos)} con{" "}
                {choque.materia}
              </>
            ) : (
              <>
                <Check
                  className="size-3.5 shrink-0"
                  strokeWidth={3}
                  aria-hidden="true"
                />
                No se superpone con otras materias
              </>
            )}
          </p>
        </fieldset>

        {!corrigiendo && (
          <fieldset>
            <legend className={sectionLabel}>Color</legend>
            <div className="grid grid-cols-10 justify-items-center gap-1">
              {EVENT_COLOR_PALETTE.map((c) => {
                const selected = c === color;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-label={EVENT_COLOR_LABELS[c]}
                    aria-pressed={selected}
                    onClick={() => setColor(c)}
                    className={cn(
                      "flex size-6 items-center justify-center rounded-full text-white outline-none touch-manipulation",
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
          </fieldset>
        )}

        {!corrigiendo && (
          <div>
            <label htmlFor={ids.nota} className={sectionLabel}>
              Aula o nota (opcional)
            </label>
            <input
              id={ids.nota}
              value={borrador.nota}
              maxLength={NOTA_MAX}
              autoComplete="off"
              placeholder="Laboratorio de idiomas"
              onChange={(e) => set({ nota: e.target.value })}
              className={cn(fieldClass, "w-full")}
            />
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-border bg-muted/40 px-4 py-3">
        {corrigiendo?.horariosOriginales && onRestore && (
          <Button
            type="button"
            variant="ghost"
            className="mr-auto -ml-2 px-2 has-[>svg]:px-2"
            onClick={() => onRestore(corrigiendo)}
          >
            <RotateCcw />
            Restaurar
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!puedeGuardar}>
          {editing ? "Guardar cambios" : "Agregar al horario"}
        </Button>
      </div>
    </form>
  );
}

export default function MateriaPersonalizadaDialog(
  props: MateriaPersonalizadaDialogProps,
) {
  const { open, anchor, asSheet, editing, onClose } = props;
  const label = tituloDe(editing);
  // Cambiar de materia con el formulario abierto lo vuelve a armar desde cero.
  const formKey = editing
    ? `${editing.materia.materiaNombre}|${editing.materia.comisionNombre}`
    : "nueva";
  const virtualRef = useMemo(() => ({ current: anchor }), [anchor]);

  if (asSheet) {
    return (
      <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
        <SheetContent
          side="bottom"
          // Campos de 16 px: con menos, iOS hace zoom al enfocarlos.
          className="max-h-[92dvh] gap-0 overflow-y-auto rounded-t-xl p-0 [&>button:last-child]:hidden [&_input]:text-base [&_select]:text-base"
        >
          {open && (
            <FormBody
              key={formKey}
              {...props}
              titleAs={SheetTitle}
              descriptionAs={SheetDescription}
            />
          )}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Popover
      open={open && anchor !== null}
      onOpenChange={(o) => !o && onClose()}
    >
      {anchor && (
        <PopoverAnchor
          virtualRef={virtualRef as React.RefObject<HTMLElement>}
        />
      )}
      <PopoverContent
        side="right"
        align="start"
        sideOffset={12}
        role="dialog"
        aria-label={label}
        className="w-[384px] p-0"
        // Sin trigger propio, el foco vuelve al botón que lo abrió.
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          if (anchor?.isConnected) anchor.focus();
        }}
        // Al editar se abre desde el popover de configuración, que al cerrarse
        // devuelve el foco a su ancla (la fila o el bloque). Ese foco no
        // cuenta como "afuera": si no, el formulario se cierra apenas abre.
        onFocusOutside={(e) => {
          if (anchor?.contains(e.target as Node)) e.preventDefault();
        }}
      >
        {open && (
          <FormBody key={formKey} {...props} titleAs="h2" descriptionAs="p" />
        )}
      </PopoverContent>
    </Popover>
  );
}
