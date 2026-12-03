import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { toPng } from "html-to-image";
import { toast } from "sonner";
import { useTheme } from "next-themes";
import { CalendarSearch, ChevronDown, List, Plus, Share } from "lucide-react";
import { LogoWordmark } from "./components/brand/Logo";
import AgregarMateriasPanel from "./components/agregar/AgregarMateriasPanel";
import WeeklySchedule from "./components/WeeklySchedule";
import MobileDaySchedule, { DayStrip } from "./components/MobileDaySchedule";
import ProfileSwitcher from "./components/ProfileSwitcher";
import SemestreSwitcher from "./components/SemestreSwitcher";
import ExportMenu from "./components/ExportMenu";
import MateriaConfigPopover from "./components/MateriaConfigPopover";
import MateriaPersonalizadaDialog from "./components/MateriaPersonalizadaDialog";
import AppSidebar from "./components/sidebar/AppSidebar";
import BottomSheet from "./components/mobile/BottomSheet";
import MobileEmptyState from "./components/mobile/MobileEmptyState";
import ProfileSheet from "./components/mobile/ProfileSheet";
import {
  SIDEBAR_COLLAPSED_WIDTH_PX,
  SIDEBAR_WIDTH_PX,
} from "./components/sidebar/constants";
import SidebarMateriasList from "./components/sidebar/SidebarMateriasList";
import { Button } from "./components/ui/button";
import { Switcher, SwitcherItem } from "./components/ui/switcher";
import { useProfiles } from "./hooks/useProfiles";
import { useLocalStorageState } from "./hooks/useLocalStorageState";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { useKeyboardInset } from "./hooks/useKeyboardInset";
import {
  SEMESTRE_FIJO_ID,
  SEMESTRES,
  SEMESTRES_SELECCIONABLES,
} from "./constants";
import {
  parseCarreraMateriasToEvents,
  resolveMateriaColors,
} from "./lib/utils";
import {
  formatDuration,
  getDefaultDayIndex,
  getHourRange,
  getTodayIndex,
  getWeeklyMinutes,
  RangoHorario,
} from "./lib/schedule";
import { MateriaByComisionDTO } from "./types/MateriaByComisionDTO";
import { EventColor } from "./lib/eventColors";
import { restaurarHorarios } from "./lib/personalizada";
import { exportSchedulePdf } from "./lib/pdf";
import { readCarreraPlan } from "./lib/carreraPlan";

/** Caracteres del nombre del perfil en la barra superior de mobile. */
const PERFIL_MAX_CHARS = 20;

const isBoolean = (v: unknown): v is boolean => typeof v === "boolean";
const isRango = (v: unknown): v is RangoHorario =>
  v === "mis-horas" || v === "completo";

function ScheduleEstudiante() {
  const {
    profiles,
    popManyFromMateriasSeleccionadas,
    activeProfile,
    activeSemestreId,
    setActiveSemestreId,
    materiasSeleccionadas,
    overrides,
    setMateriaOverride,
    pushToMateriasSeleccionadas,
    pushManyToMateriasSeleccionadas,
    popFromMateriasSeleccionadas,
    deleteAllMateriasSeleccionadas,
    replaceMateria,
    setActiveProfile,
    createProfile,
    renameProfile,
    duplicateProfile,
    deleteProfile,
    restoreProfile,
    moveProfile,
  } = useProfiles();
  const exportScheduleRefFull = useRef<HTMLDivElement | null>(null);
  const exportScheduleRefCropped = useRef<HTMLDivElement | null>(null);
  const { resolvedTheme } = useTheme();
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  const hasSelectedMaterias = materiasSeleccionadas.length > 0;
  // Primera visita: sin carrera elegida y sin materias. Se lee en cada render
  // porque la carrera la guarda el panel de agregar, no este componente.
  const firstVisit = !hasSelectedMaterias && readCarreraPlan() === null;

  // El semestre guardado en localStorage sólo se valida como número, así que
  // puede apuntar a un id que ya no sea elegible (p. ej. el anual, guardado por
  // una versión anterior). En ese caso volvemos al primero.
  //
  // Con un semestre fijado hay que forzarlo acá además de esconder el
  // switcher: si no, las búsquedas siguen usando el id guardado y traen
  // materias del semestre equivocado.
  useEffect(() => {
    if (SEMESTRE_FIJO_ID !== null) {
      setActiveSemestreId(SEMESTRE_FIJO_ID);
      return;
    }
    if (SEMESTRES_SELECCIONABLES.some((s) => s.id === activeSemestreId)) return;
    setActiveSemestreId(SEMESTRES_SELECCIONABLES[0].id);
  }, [activeSemestreId, setActiveSemestreId]);

  const [collapsed, setCollapsed] = useLocalStorageState(
    "horarios-sidebar-contraida",
    false,
    isBoolean,
  );
  const [rango, setRango] = useLocalStorageState<RangoHorario>(
    "horarios-rango-horario",
    "mis-horas",
    isRango,
  );
  // Hojas inferiores de mobile.
  const [misMateriasOpen, setMisMateriasOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [perfilOpen, setPerfilOpen] = useState(false);
  // Mobile muestra un día a la vez: al abrir, hoy (o el lunes si es domingo).
  const [selectedDay, setSelectedDay] = useState(() => getDefaultDayIndex());
  const todayIndex = getTodayIndex() < 6 ? getTodayIndex() : null;
  const [agregarOpen, setAgregarOpen] = useState(false);
  const agregarButtonRef = useRef<HTMLElement | null>(null);
  const agregarTitleId = useId();
  const keyboard = useKeyboardInset(agregarOpen && !isDesktop);
  const [config, setConfig] = useState<{
    materia: MateriaByComisionDTO;
    anchor: HTMLElement | null;
  } | null>(null);
  const [personalizada, setPersonalizada] = useState<{
    anchor: HTMLElement | null;
    /** La personalizada que se está editando; sin ella, se crea una nueva. */
    editing?: MateriaByComisionDTO;
  } | null>(null);

  const colorMap = useMemo(
    () => resolveMateriaColors(materiasSeleccionadas, overrides),
    [materiasSeleccionadas, overrides],
  );
  const colorOf = useCallback(
    (m: MateriaByComisionDTO) => colorMap.get(m.materiaNombre) ?? "blue",
    [colorMap],
  );

  const events = useMemo(
    () => parseCarreraMateriasToEvents(materiasSeleccionadas, overrides),
    [materiasSeleccionadas, overrides],
  );
  const range = useMemo(
    () => getHourRange(materiasSeleccionadas, rango),
    [materiasSeleccionadas, rango],
  );
  const exportRangeCropped = useMemo(
    () => getHourRange(materiasSeleccionadas, "mis-horas"),
    [materiasSeleccionadas],
  );
  const exportRangeFull = useMemo(
    () => getHourRange(materiasSeleccionadas, "completo"),
    [materiasSeleccionadas],
  );

  // En la barra de mobile el nombre del perfil comparte lugar con el logo:
  // hasta 20 caracteres, y el resto con puntos suspensivos.
  const nombrePerfil = activeProfile?.name ?? "Perfil";
  const nombrePerfilCorto =
    nombrePerfil.length > PERFIL_MAX_CHARS
      ? `${nombrePerfil.slice(0, PERFIL_MAX_CHARS).trimEnd()}…`
      : nombrePerfil;
  const semestreLabel = SEMESTRES.find((x) => x.id === activeSemestreId)?.label;

  const summary = hasSelectedMaterias
    ? `${materiasSeleccionadas.length} ${materiasSeleccionadas.length === 1 ? "materia" : "materias"} · ${formatDuration(getWeeklyMinutes(materiasSeleccionadas))} de cursado`
    : "Todavía no agregaste materias";

  const handleExportPng = async (strategy: "recortado" | "completo") => {
    if (!hasSelectedMaterias) return;
    const ref =
      strategy === "completo"
        ? exportScheduleRefFull
        : exportScheduleRefCropped;
    if (!ref.current) return;
    try {
      const dataUrl = await toPng(ref.current, {
        cacheBust: true,
        backgroundColor: resolvedTheme === "light" ? "#FFFFFF" : "#121212",
        pixelRatio: 2,
      });

      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = "horario-semanal.png";
      link.click();
      toast.success("Imagen exportada");
    } catch (error) {
      console.error("Error exporting PNG", error);
      toast.error("Error al exportar la imagen");
    }
  };

  const handleExportPdf = async (rango: RangoHorario) => {
    if (!hasSelectedMaterias) return;
    try {
      await exportSchedulePdf(
        {
          events,
          materias: materiasSeleccionadas,
          range: rango === "completo" ? exportRangeFull : exportRangeCropped,
          colorOf,
        },
        activeProfile?.name ?? "Perfil",
      );
      toast.success("PDF exportado");
    } catch (error) {
      console.error("Error exporting PDF", error);
      toast.error("Error al exportar el PDF");
    }
  };

  const openConfig = (materia: MateriaByComisionDTO, anchor: HTMLElement) => {
    if (!isDesktop) setMisMateriasOpen(false);
    setConfig({ materia, anchor });
  };

  const openConfigFromEvent = (event: CalendarEvent, anchor?: HTMLElement) => {
    const materia = materiasSeleccionadas.find(
      (m) =>
        m.materiaNombre === event.materiaNombre &&
        m.comisionNombre === event.comisionNombre,
    );
    if (materia) setConfig({ materia, anchor: anchor ?? null });
  };

  // Si el bloque desde el que se abrió desaparece (cambió de
  // comisión), el popover se re-ancla a la fila de la lista.
  useEffect(() => {
    if (!config?.anchor || config.anchor.isConnected) return;
    const row = document.querySelector<HTMLElement>(
      `aside [data-materia-anchor="${CSS.escape(config.materia.materiaNombre)}"]`,
    );
    setConfig(row ? { ...config, anchor: row } : null);
    // El bloque desaparece cuando cambian los eventos (cambiar de
    // comisión); recién ahí hay que mirar si el ancla sigue en el documento.
  }, [config, events]);

  const removeMateria = (materia: MateriaByComisionDTO) => {
    setConfig(null);
    popFromMateriasSeleccionadas(materia);
    toast(`Quitaste ${materia.materiaNombre}`, {
      action: {
        label: "Deshacer",
        onClick: () => pushToMateriasSeleccionadas(materia),
      },
    });
  };

  const removeAll = () => {
    const snapshot = materiasSeleccionadas;
    deleteAllMateriasSeleccionadas();
    toast(`Quitaste ${snapshot.length} materias`, {
      action: {
        label: "Deshacer",
        onClick: () => pushManyToMateriasSeleccionadas(snapshot),
      },
    });
  };

  const openPersonalizada = (anchor: HTMLElement) => {
    setConfig(null);
    setAgregarOpen(false);
    if (!isDesktop) setMisMateriasOpen(false);
    setPersonalizada({ anchor: isDesktop ? anchor : null });
  };

  const openEditPersonalizada = (materia: MateriaByComisionDTO) => {
    const anchor = config?.anchor?.isConnected ? config.anchor : null;
    setConfig(null);
    setPersonalizada({ anchor: isDesktop ? anchor : null, editing: materia });
  };

  const sameAs = (a: MateriaByComisionDTO, b: MateriaByComisionDTO) =>
    a.materiaNombre === b.materiaNombre &&
    a.comisionNombre === b.comisionNombre;

  /** Cambia una materia de la base por otra con los horarios corregidos. */
  const saveHorarios = (
    prev: MateriaByComisionDTO,
    materia: MateriaByComisionDTO,
    mensaje: string,
  ) => {
    replaceMateria(prev, materia);
    setPersonalizada(null);
    toast(mensaje, {
      action: {
        label: "Deshacer",
        onClick: () => replaceMateria(materia, prev),
      },
    });
  };

  const savePersonalizada = (
    materia: MateriaByComisionDTO,
    color: EventColor,
  ) => {
    const prev = personalizada?.editing;
    if (!prev) return addPersonalizada(materia, color);
    if (!prev.personalizada)
      return saveHorarios(
        prev,
        materia,
        `Guardaste los horarios de ${materia.materiaNombre}`,
      );
    const resto = materiasSeleccionadas.filter((m) => !sameAs(m, prev));
    const auto = resolveMateriaColors([...resto, materia], {}).get(
      materia.materiaNombre,
    );
    const prevColor = overrides[prev.materiaNombre]?.color;
    replaceMateria(prev, materia);
    // El nombre corto de una personalizada vive en la materia, no en el
    // override: si quedó uno de antes, se descarta.
    setMateriaOverride(materia.materiaNombre, {
      color: color === auto ? undefined : color,
      nombreCorto: undefined,
    });
    setPersonalizada(null);
    toast(`Guardaste ${materia.materiaNombre}`, {
      action: {
        label: "Deshacer",
        onClick: () => {
          replaceMateria(materia, prev);
          setMateriaOverride(prev.materiaNombre, { color: prevColor });
        },
      },
    });
  };

  const addPersonalizada = (
    materia: MateriaByComisionDTO,
    color: EventColor,
  ) => {
    const auto = resolveMateriaColors(
      [...materiasSeleccionadas, materia],
      {},
    ).get(materia.materiaNombre);
    pushToMateriasSeleccionadas(materia);
    // El nombre es nuevo en el perfil: cualquier override con ese nombre es de
    // una materia que ya se quitó, y no tiene que heredarse.
    setMateriaOverride(materia.materiaNombre, {
      color: color === auto ? undefined : color,
      nombreCorto: undefined,
    });
    setPersonalizada(null);
    toast(`Agregaste ${materia.materiaNombre}`, {
      action: {
        label: "Deshacer",
        onClick: () => popFromMateriasSeleccionadas(materia),
      },
    });
  };

  const openAgregar = () => {
    if (document.activeElement instanceof HTMLElement) {
      agregarButtonRef.current = document.activeElement;
    }
    setMisMateriasOpen(false);
    setPersonalizada(null);
    setAgregarOpen(true);
  };

  const closeAgregar = useCallback(() => {
    setAgregarOpen(false);
    // Devolver el foco a donde estaba (el botón que lo abrió).
    requestAnimationFrame(() => agregarButtonRef.current?.focus());
  }, []);

  const openAgregarRef = useRef(openAgregar);
  useEffect(() => {
    openAgregarRef.current = openAgregar;
  });

  const toggleAgregar = () => (agregarOpen ? closeAgregar() : openAgregar());

  const addMaterias = (nuevas: MateriaByComisionDTO[]) => {
    pushManyToMateriasSeleccionadas(nuevas);
    closeAgregar();
    toast(
      nuevas.length === 1
        ? `Agregaste ${nuevas[0].materiaNombre}`
        : `Agregaste ${nuevas.length} materias`,
      {
        action: {
          label: "Deshacer",
          onClick: () => popManyFromMateriasSeleccionadas(nuevas),
        },
      },
    );
  };

  // ⌘K / Ctrl+K abre el panel desde cualquier lado; si ya está abierto, vuelve
  // al buscador. Esc lo cierra.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!agregarOpen) {
          openAgregarRef.current();
        } else {
          document
            .querySelector<HTMLInputElement>("[data-agregar-panel] input")
            ?.focus();
        }
        return;
      }
      if (
        e.key === "Escape" &&
        agregarOpen &&
        isDesktop &&
        !e.defaultPrevented
      ) {
        // Un popover o menú abierto encima se cierra primero.
        if (document.querySelector("[data-radix-popper-content-wrapper]"))
          return;
        e.preventDefault();
        closeAgregar();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [agregarOpen, isDesktop, closeAgregar]);

  const profileSlot = (
    <div className="flex flex-col gap-2">
      <ProfileSwitcher
        profiles={profiles}
        activeProfile={activeProfile}
        activeSemestreId={activeSemestreId}
        onSelectProfile={setActiveProfile}
        onCreateProfile={createProfile}
        onRenameProfile={renameProfile}
        onDuplicateProfile={duplicateProfile}
        onDeleteProfile={deleteProfile}
        onRestoreProfile={restoreProfile}
        onMoveProfile={moveProfile}
      />
      {/* Mientras haya un único semestre cargado no hay nada que elegir. */}
      {SEMESTRE_FIJO_ID === null && (
        <SemestreSwitcher
          activeSemestreId={activeSemestreId}
          onSelectSemestre={setActiveSemestreId}
          className="w-full"
        />
      )}
    </div>
  );

  const materiasList = (
    <SidebarMateriasList
      materias={materiasSeleccionadas}
      colorOf={colorOf}
      activeMateria={config?.materia.materiaNombre ?? null}
      onOpenOptions={openConfig}
      onRemoveAll={removeAll}
      onAgregarPersonalizada={openPersonalizada}
      personalizadaOpen={personalizada !== null}
    />
  );

  const renderExport = (iconOnly: boolean) => (
    <ExportMenu
      iconOnly={iconOnly}
      profileName={activeProfile?.name ?? "Perfil"}
      materias={materiasSeleccionadas}
      semestreId={activeSemestreId}
      onExportPng={handleExportPng}
      onExportPdf={handleExportPdf}
    />
  );

  return (
    <div className="app-root relative flex min-h-0 overflow-hidden bg-background">
      {/* Desktop: barra lateral fija. */}
      <AppSidebar
        className="hidden lg:flex"
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((c) => !c)}
        profileSlot={profileSlot}
        onAgregar={toggleAgregar}
        agregarExpanded={agregarOpen}
        renderExport={renderExport}
      >
        {materiasList}
      </AppSidebar>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile: logo y perfil, nada más. */}
        <div className="flex h-[60px] shrink-0 items-center gap-2 pl-4 pr-2 lg:hidden">
          <LogoWordmark className="h-5 text-foreground" />
          <Button
            variant="ghost"
            className="ml-auto h-11 min-w-0 shrink gap-1.5 px-2.5 touch-manipulation"
            aria-haspopup="dialog"
            aria-expanded={perfilOpen}
            aria-label={`Perfil ${activeProfile?.name ?? ""}${semestreLabel ? `, ${semestreLabel}` : ""}. Cambiar perfil`}
            onClick={() => setPerfilOpen(true)}
          >
            <span className="flex min-w-0 flex-col items-start">
              <span className="max-w-full truncate text-sm font-semibold leading-tight tracking-[-0.011em]">
                {nombrePerfilCorto}
              </span>
              <span className="max-w-full truncate text-xs font-normal leading-tight text-muted-foreground">
                {semestreLabel}
              </span>
            </span>
            <ChevronDown className="text-muted-foreground" />
          </Button>
        </div>
        <DayStrip
          events={events}
          selectedDay={selectedDay}
          todayIndex={todayIndex}
          onSelectDay={setSelectedDay}
          className="lg:hidden"
        />

        <main className="flex min-h-0 flex-1 flex-col px-4 pb-4 lg:px-6">
          <header className="hidden min-h-[72px] shrink-0 flex-wrap items-center gap-x-4 gap-y-2 py-3 lg:flex">
            <div className="flex min-w-0 flex-col">
              <h1 className="text-[22px] font-semibold leading-tight tracking-[-0.02em]">
                Mi semana
              </h1>
              <p className="text-[13px] tabular-nums text-muted-foreground">
                {summary}
              </p>
            </div>
            {hasSelectedMaterias && (
              <Switcher
                type="single"
                value={rango}
                onValueChange={(v) => v && setRango(v as RangoHorario)}
                aria-label="Rango horario"
                className="ml-auto hidden lg:inline-flex"
              >
                <SwitcherItem value="mis-horas">Mis horas</SwitcherItem>
                <SwitcherItem value="completo">Día completo</SwitcherItem>
              </Switcher>
            )}
          </header>

          <div className="schedule-scroll relative min-h-0 flex-1 overflow-auto touch-pan-y">
            {hasSelectedMaterias ? (
              <>
                <div className="hidden h-full lg:block">
                  <WeeklySchedule
                    events={events}
                    range={range}
                    highlightedMateria={config?.materia.materiaNombre ?? null}
                    onEventClick={openConfigFromEvent}
                  />
                </div>
                {/* px-1: que el anillo de la clase en curso no se corte. */}
                <div className="px-1 lg:hidden">
                  <MobileDaySchedule
                    events={events}
                    dayIndex={selectedDay}
                    isToday={selectedDay === todayIndex}
                    highlightedMateria={config?.materia.materiaNombre ?? null}
                    onEventClick={(event) => openConfigFromEvent(event)}
                    onSwipe={(delta) =>
                      setSelectedDay((d) => Math.min(5, Math.max(0, d + delta)))
                    }
                    className="pb-[110px]"
                  />
                </div>
              </>
            ) : (
              <>
                <MobileEmptyState
                  firstVisit={firstVisit}
                  onAgregar={openAgregar}
                  className="lg:hidden"
                />
                <div className="hidden h-full min-h-80 flex-col items-center justify-center gap-4 rounded-lg border border-dashed border-border bg-muted/20 px-6 py-16 text-center lg:flex">
                  <CalendarSearch className="size-12 text-muted-foreground" />
                  <div className="space-y-1">
                    <p className="font-medium">Tu semana está vacía</p>
                    <p className="max-w-sm text-sm text-muted-foreground">
                      Buscá tus materias por nombre o por comisión y van a
                      aparecer acá.
                    </p>
                  </div>
                  <Button variant="outline" onClick={openAgregar}>
                    <Plus />
                    Agregar materias
                  </Button>
                </div>
              </>
            )}
          </div>
        </main>
      </div>

      {/* Desktop: panel flotante a la derecha de la barra. No es modal ni
          achica el calendario. */}
      {agregarOpen && isDesktop && (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby={agregarTitleId}
          data-agregar-panel
          className="absolute bottom-3 top-3 z-40 flex w-[468px] max-w-[calc(100vw-var(--panel-left)-12px)] flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl animate-pop-in motion-reduce:animate-none"
          style={
            {
              left:
                (collapsed ? SIDEBAR_COLLAPSED_WIDTH_PX : SIDEBAR_WIDTH_PX) +
                12,
              "--panel-left": `${(collapsed ? SIDEBAR_COLLAPSED_WIDTH_PX : SIDEBAR_WIDTH_PX) + 12}px`,
            } as React.CSSProperties
          }
        >
          <AgregarMateriasPanel
            titleId={agregarTitleId}
            semestreId={activeSemestreId}
            selectedMaterias={materiasSeleccionadas}
            onAdd={addMaterias}
            onClose={closeAgregar}
          />
        </div>
      )}

      {/* Mobile: hojas inferiores con lo que en desktop está en la barra. */}
      <BottomSheet
        open={misMateriasOpen && !isDesktop}
        onOpenChange={setMisMateriasOpen}
        title="Mis materias"
        description={summary}
      >
        <SidebarMateriasList
          variant="sheet"
          materias={materiasSeleccionadas}
          colorOf={colorOf}
          onOpenOptions={openConfig}
          onRemoveAll={() => {
            setMisMateriasOpen(false);
            removeAll();
          }}
          onAgregarPersonalizada={openPersonalizada}
          personalizadaOpen={personalizada !== null}
        />
      </BottomSheet>
      <ExportMenu
        asSheet
        open={exportOpen && !isDesktop}
        onOpenChange={setExportOpen}
        profileName={activeProfile?.name ?? "Perfil"}
        materias={materiasSeleccionadas}
        semestreId={activeSemestreId}
        onExportPng={handleExportPng}
        onExportPdf={handleExportPdf}
      />
      <ProfileSheet
        open={perfilOpen && !isDesktop}
        onOpenChange={setPerfilOpen}
        profiles={profiles}
        activeProfile={activeProfile}
        activeSemestreId={activeSemestreId}
        onSelectSemestre={setActiveSemestreId}
        onSelectProfile={setActiveProfile}
        onCreateProfile={createProfile}
        onRenameProfile={renameProfile}
        onDuplicateProfile={duplicateProfile}
        onDeleteProfile={deleteProfile}
        onRestoreProfile={restoreProfile}
        onExportProfile={(id) => {
          setActiveProfile(id);
          setPerfilOpen(false);
          setExportOpen(true);
        }}
      />

      {/* Mobile: el mismo panel, reordenado para una mano. El pie sigue al
          teclado: con él abierto, la hoja se achica y sube. */}
      <BottomSheet
        open={agregarOpen && !isDesktop}
        onOpenChange={(open) => (open ? openAgregar() : closeAgregar())}
        title="Agregar materias"
        srDescription="Buscá por materia o comisión, o filtrá por año"
        className="h-[88dvh]"
        bodyClassName="flex flex-col overflow-hidden p-0 pb-0"
        style={
          keyboard.height !== null
            ? { bottom: keyboard.inset, maxHeight: keyboard.height - 8 }
            : undefined
        }
        contentProps={{ "data-agregar-panel": true }}
      >
        <AgregarMateriasPanel
          layout="mobile"
          showHeader={false}
          semestreId={activeSemestreId}
          selectedMaterias={materiasSeleccionadas}
          onAdd={addMaterias}
          onClose={closeAgregar}
        />
      </BottomSheet>

      {/* Mobile: las tres acciones, en la zona del pulgar. En la primera
          visita no: la tarjeta de bienvenida ya tiene el único primary. */}
      {!firstVisit && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-background from-60% to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6 lg:hidden">
          <div className="pointer-events-auto flex items-center gap-3">
            <Button
              variant="outline"
              shape="circle"
              className="relative size-[52px] touch-manipulation"
              disabled={!hasSelectedMaterias}
              aria-haspopup="dialog"
              aria-label={`Mis materias (${materiasSeleccionadas.length})`}
              onClick={() => setMisMateriasOpen(true)}
            >
              <List className="size-5" />
              {hasSelectedMaterias && (
                <span
                  aria-hidden="true"
                  className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-foreground px-1 text-[11px] font-semibold tabular-nums text-background"
                >
                  {materiasSeleccionadas.length}
                </span>
              )}
            </Button>
            <Button
              className="h-[52px] flex-1 rounded-full text-[15px] touch-manipulation"
              aria-haspopup="dialog"
              onClick={openAgregar}
            >
              <Plus className="size-5" />
              Agregar materias
            </Button>
            <Button
              variant="outline"
              shape="circle"
              className="size-[52px] touch-manipulation"
              disabled={!hasSelectedMaterias}
              aria-haspopup="dialog"
              aria-label="Exportar horario"
              onClick={() => setExportOpen(true)}
            >
              <Share className="size-5" />
            </Button>
          </div>
        </div>
      )}

      <MateriaPersonalizadaDialog
        open={personalizada !== null}
        anchor={personalizada?.anchor ?? null}
        asSheet={!isDesktop}
        materias={
          personalizada?.editing
            ? materiasSeleccionadas.filter(
                (m) => !sameAs(m, personalizada.editing!),
              )
            : materiasSeleccionadas
        }
        editing={
          personalizada?.editing
            ? {
                materia: personalizada.editing,
                color: colorOf(personalizada.editing) as EventColor,
              }
            : null
        }
        usedColors={[...colorMap.values()]}
        onClose={() => setPersonalizada(null)}
        onAdd={savePersonalizada}
        onRestore={(materia) =>
          saveHorarios(
            materia,
            restaurarHorarios(materia),
            `${materia.materiaNombre} volvió a sus horarios originales`,
          )
        }
      />

      <MateriaConfigPopover
        materia={config?.materia ?? null}
        anchor={config?.anchor ?? null}
        asSheet={!isDesktop}
        color={config ? colorOf(config.materia) : "blue"}
        override={config ? overrides[config.materia.materiaNombre] : undefined}
        onClose={() => setConfig(null)}
        onChangeOverride={(patch) =>
          config && setMateriaOverride(config.materia.materiaNombre, patch)
        }
        onRemove={removeMateria}
        onEdit={openEditPersonalizada}
      />

      {/* Grillas fuera de pantalla para el export a PNG: tamaño fijo, sin
          "hoy" ni "ahora", con nombres cortos. */}
      {hasSelectedMaterias && (
        <div
          className="absolute -left-[99999px] top-0 w-[1320px]"
          aria-hidden="true"
          inert
        >
          <WeeklySchedule
            events={events}
            range={exportRangeCropped}
            containerRef={exportScheduleRefCropped}
            hideCurrentTimeIndicator
            hideTodayHighlight
            preferShortNames
            hourHeightRem={4}
            className="bg-background p-4"
          />
          <WeeklySchedule
            events={events}
            range={exportRangeFull}
            containerRef={exportScheduleRefFull}
            hideCurrentTimeIndicator
            hideTodayHighlight
            preferShortNames
            hourHeightRem={4}
            className="bg-background p-4"
          />
        </div>
      )}
    </div>
  );
}

export default ScheduleEstudiante;
