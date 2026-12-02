import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { toast } from "sonner";
import { useTheme } from "next-themes";
import { CalendarSearch, Menu, Plus } from "lucide-react";
import { LogoLockup } from "./components/brand/Logo";
import AgregarMateriasPanel from "./components/agregar/AgregarMateriasPanel";
import WeeklySchedule from "./components/WeeklySchedule";
import MobileWeeklySchedule from "./components/MobileWeeklySchedule";
import ProfileSwitcher from "./components/ProfileSwitcher";
import SemestreSwitcher from "./components/SemestreSwitcher";
import ExportMenu from "./components/ExportMenu";
import MateriaConfigPopover from "./components/MateriaConfigPopover";
import AppSidebar from "./components/sidebar/AppSidebar";
import {
  SIDEBAR_COLLAPSED_WIDTH_PX,
  SIDEBAR_WIDTH_PX,
} from "./components/sidebar/constants";
import SidebarMateriasList from "./components/sidebar/SidebarMateriasList";
import { Button } from "./components/ui/button";
import { Switcher, SwitcherItem } from "./components/ui/switcher";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "./components/ui/sheet";
import { useProfiles } from "./hooks/useProfiles";
import { useLocalStorageState } from "./hooks/useLocalStorageState";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { SEMESTRE_FIJO_ID, SEMESTRES_SELECCIONABLES } from "./constants";
import { parseCarreraMateriasToEvents, resolveMateriaColors } from "./lib/utils";
import {
  formatDuration,
  getHourRange,
  getWeeklyMinutes,
  RangoHorario,
} from "./lib/schedule";
import { MateriaByComisionDTO } from "./types/MateriaByComisionDTO";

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
    cambiarComision,
    pushToMateriasSeleccionadas,
    pushManyToMateriasSeleccionadas,
    popFromMateriasSeleccionadas,
    deleteAllMateriasSeleccionadas,
    setActiveProfile,
    createProfile,
    renameProfile,
    duplicateProfile,
    deleteProfile,
  } = useProfiles();
  const exportScheduleRefFull = useRef<HTMLDivElement | null>(null);
  const exportScheduleRefCropped = useRef<HTMLDivElement | null>(null);
  const { resolvedTheme } = useTheme();
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  const hasSelectedMaterias = materiasSeleccionadas.length > 0;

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
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [agregarOpen, setAgregarOpen] = useState(false);
  const [preview, setPreview] = useState<MateriaByComisionDTO[]>([]);
  const agregarButtonRef = useRef<HTMLElement | null>(null);
  const agregarTitleId = useId();
  const [config, setConfig] = useState<{
    materia: MateriaByComisionDTO;
    anchor: HTMLElement | null;
  } | null>(null);

  const colorMap = useMemo(
    () => resolveMateriaColors(materiasSeleccionadas, overrides),
    [materiasSeleccionadas, overrides],
  );
  const colorOf = useCallback(
    (m: MateriaByComisionDTO) => colorMap.get(m.materiaNombre) ?? "blue",
    [colorMap],
  );
  const isHidden = useCallback(
    (m: MateriaByComisionDTO) => overrides[m.materiaNombre]?.oculta ?? false,
    [overrides],
  );
  // Las ocultas siguen en el horario pero no se dibujan ni cuentan para el rango.
  const materiasVisibles = useMemo(
    () => materiasSeleccionadas.filter((m) => !isHidden(m)),
    [materiasSeleccionadas, isHidden],
  );

  const events = useMemo(
    () => parseCarreraMateriasToEvents(materiasSeleccionadas, overrides),
    [materiasSeleccionadas, overrides],
  );
  const previewEvents = useMemo(
    () => parseCarreraMateriasToEvents(preview, overrides),
    [preview, overrides],
  );
  // La vista previa también estira la grilla: si la materia nueva termina a
  // las 16, hay que poder verla antes de agregarla.
  const range = useMemo(
    () => getHourRange([...materiasVisibles, ...preview], rango),
    [materiasVisibles, preview, rango],
  );
  const exportRangeCropped = useMemo(
    () => getHourRange(materiasVisibles, "mis-horas"),
    [materiasVisibles],
  );
  const exportRangeFull = useMemo(
    () => getHourRange(materiasVisibles, "completo"),
    [materiasVisibles],
  );

  const summary = hasSelectedMaterias
    ? `${materiasSeleccionadas.length} ${materiasSeleccionadas.length === 1 ? "materia" : "materias"} · ${formatDuration(getWeeklyMinutes(materiasVisibles))} de cursado`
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

  const openConfig = (materia: MateriaByComisionDTO, anchor: HTMLElement) => {
    if (!isDesktop) setMobileSidebarOpen(false);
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

  // Si el bloque desde el que se abrió desaparece (se ocultó, cambió de
  // comisión), el popover se re-ancla a la fila de la lista.
  useEffect(() => {
    if (!config?.anchor || config.anchor.isConnected) return;
    const row = document.querySelector<HTMLElement>(
      `aside [data-materia-anchor="${CSS.escape(config.materia.materiaNombre)}"]`,
    );
    setConfig(row ? { ...config, anchor: row } : null);
    // El bloque desaparece cuando cambian los eventos (ocultar, cambiar de
    // comisión); recién ahí hay que mirar si el ancla sigue en el documento.
  }, [config, events]);

  const changeComision = (
    actual: MateriaByComisionDTO,
    nueva: MateriaByComisionDTO,
  ) => {
    setConfig(null);
    cambiarComision(actual, nueva);
    toast(`${actual.materiaNombre}: pasaste a ${nueva.comisionNombre}`, {
      action: {
        label: "Deshacer",
        onClick: () => cambiarComision(nueva, actual),
      },
    });
  };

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

  const openAgregar = () => {
    if (document.activeElement instanceof HTMLElement) {
      agregarButtonRef.current = document.activeElement;
    }
    setMobileSidebarOpen(false);
    setAgregarOpen(true);
  };

  const closeAgregar = useCallback(() => {
    setAgregarOpen(false);
    setPreview([]);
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
      if (e.key === "Escape" && agregarOpen && isDesktop && !e.defaultPrevented) {
        // Un popover o menú abierto encima se cierra primero.
        if (document.querySelector("[data-radix-popper-content-wrapper]")) return;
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
      isHidden={isHidden}
      activeMateria={config?.materia.materiaNombre ?? null}
      onOpenOptions={openConfig}
      onRemoveAll={removeAll}
    />
  );

  const renderExport = (iconOnly: boolean) => (
    <ExportMenu
      iconOnly={iconOnly}
      profileName={activeProfile?.name ?? "Perfil"}
      materias={materiasVisibles}
      semestreId={activeSemestreId}
      onExportPng={handleExportPng}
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

      {/* Mobile: la misma barra, en un Sheet. */}
      <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
        <SheetContent side="left" className="w-[300px] gap-0 p-0 lg:hidden">
          <SheetTitle className="sr-only">Menú</SheetTitle>
          <SheetDescription className="sr-only">
            Perfil, materias del horario y exportación
          </SheetDescription>
          <AppSidebar
            variant="sheet"
            profileSlot={profileSlot}
            onAgregar={openAgregar}
            renderExport={renderExport}
          >
            {materiasList}
          </AppSidebar>
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-14 shrink-0 items-center gap-1 border-b border-border px-2 lg:hidden">
          <Button
            variant="ghost"
            size="icon"
            shape="circle"
            aria-label="Abrir menú"
            onClick={() => setMobileSidebarOpen(true)}
          >
            <Menu />
          </Button>
          <LogoLockup className="[--logo-paper:var(--background)]" />
        </div>

        <main className="flex min-h-0 flex-1 flex-col px-4 pb-4 lg:px-6">
          <header className="flex min-h-[72px] shrink-0 flex-wrap items-center gap-x-4 gap-y-2 py-3">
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
            {hasSelectedMaterias || (preview.length > 0 && isDesktop) ? (
              <>
                <div className="hidden h-full lg:block">
                  <WeeklySchedule
                    events={events}
                    previewEvents={previewEvents}
                    range={range}
                    highlightedMateria={config?.materia.materiaNombre ?? null}
                    onEventClick={openConfigFromEvent}
                  />
                </div>
                <div className="lg:hidden">
                  <MobileWeeklySchedule
                    selectedMaterias={materiasSeleccionadas}
                    overrides={overrides}
                    onEventClick={(event) => openConfigFromEvent(event)}
                  />
                </div>
              </>
            ) : (
              <div className="flex h-full min-h-80 flex-col items-center justify-center gap-4 rounded-lg border border-dashed border-border bg-muted/20 px-6 py-16 text-center">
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
            )}
          </div>
        </main>
      </div>

      {/* Desktop: panel flotante a la derecha de la barra. No es modal ni
          achica el calendario: la grilla sigue a la vista para previsualizar. */}
      {agregarOpen && isDesktop && (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby={agregarTitleId}
          data-agregar-panel
          className="absolute bottom-3 top-3 z-40 flex w-[468px] max-w-[calc(100vw-var(--panel-left)-12px)] flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl animate-pop-in motion-reduce:animate-none"
          style={
            {
              left: (collapsed ? SIDEBAR_COLLAPSED_WIDTH_PX : SIDEBAR_WIDTH_PX) + 12,
              "--panel-left": `${(collapsed ? SIDEBAR_COLLAPSED_WIDTH_PX : SIDEBAR_WIDTH_PX) + 12}px`,
            } as React.CSSProperties
          }
        >
          <AgregarMateriasPanel
            titleId={agregarTitleId}
            semestreId={activeSemestreId}
            selectedMaterias={materiasSeleccionadas}
            onAdd={addMaterias}
            onPreviewChange={setPreview}
            onClose={closeAgregar}
          />
        </div>
      )}

      {/* Mobile: el mismo contenido en una hoja inferior. */}
      <Sheet
        open={agregarOpen && !isDesktop}
        onOpenChange={(open) => (open ? openAgregar() : closeAgregar())}
      >
        <SheetContent
          side="bottom"
          className="h-[88dvh] gap-0 rounded-t-xl p-0 [&>button:last-child]:hidden"
          data-agregar-panel
        >
          <SheetTitle className="sr-only">Agregar materias</SheetTitle>
          <SheetDescription className="sr-only">
            Buscá por materia o comisión, o filtrá por año
          </SheetDescription>
          <AgregarMateriasPanel
            semestreId={activeSemestreId}
            selectedMaterias={materiasSeleccionadas}
            onAdd={addMaterias}
            onClose={closeAgregar}
          />
        </SheetContent>
      </Sheet>

      <Button
        size="icon-lg"
        shape="circle"
        className="fixed bottom-4 right-4 z-20 size-14 shadow-lg transition-shadow hover:shadow-xl motion-reduce:transition-none lg:hidden"
        aria-label="Agregar materias"
        onClick={openAgregar}
      >
        <Plus className="size-5" />
      </Button>

      <MateriaConfigPopover
        materia={config?.materia ?? null}
        anchor={config?.anchor ?? null}
        asSheet={!isDesktop}
        color={config ? colorOf(config.materia) : "blue"}
        override={config ? overrides[config.materia.materiaNombre] : undefined}
        semestreId={activeSemestreId}
        seleccionadas={materiasSeleccionadas}
        onClose={() => setConfig(null)}
        onChangeOverride={(patch) =>
          config && setMateriaOverride(config.materia.materiaNombre, patch)
        }
        onChangeComision={(nueva) =>
          config && changeComision(config.materia, nueva)
        }
        onRemove={removeMateria}
      />

      {/* Grillas fuera de pantalla para el export a PNG: tamaño fijo, sin
          "hoy" ni "ahora", con nombres cortos. */}
      {hasSelectedMaterias && (
        <div className="absolute -left-[99999px] top-0 w-[1100px]" aria-hidden="true" inert>
          <WeeklySchedule
            events={events}
            range={exportRangeCropped}
            containerRef={exportScheduleRefCropped}
            hideCurrentTimeIndicator
            hideTodayHighlight
            preferShortNames
            hourHeightRem={3}
            className="bg-background p-4"
          />
          <WeeklySchedule
            events={events}
            range={exportRangeFull}
            containerRef={exportScheduleRefFull}
            hideCurrentTimeIndicator
            hideTodayHighlight
            preferShortNames
            hourHeightRem={3}
            className="bg-background p-4"
          />
        </div>
      )}
    </div>
  );
}

export default ScheduleEstudiante;
