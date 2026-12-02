import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { toast } from "sonner";
import { useTheme } from "next-themes";
import { CalendarSearch, Menu, Plus } from "lucide-react";
import logo from "./assets/logo.png";
import BuscarMateriasSidebar from "./components/BuscarMateriasSidebar";
import WeeklySchedule from "./components/WeeklySchedule";
import MobileWeeklySchedule from "./components/MobileWeeklySchedule";
import ProfileSwitcher from "./components/ProfileSwitcher";
import SemestreSwitcher from "./components/SemestreSwitcher";
import ExportMenu from "./components/ExportMenu";
import MateriaConfigPopover from "./components/MateriaConfigPopover";
import AppSidebar from "./components/sidebar/AppSidebar";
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
import { buildMateriaColorMap, parseCarreraMateriasToEvents } from "./lib/utils";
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

const materiaKey = (m: MateriaByComisionDTO) =>
  `${m.materiaNombre}|${m.comisionNombre}`;

function ScheduleEstudiante() {
  const {
    profiles,
    activeProfile,
    activeSemestreId,
    setActiveSemestreId,
    materiasSeleccionadas,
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
  const [config, setConfig] = useState<{
    materia: MateriaByComisionDTO;
    anchor: HTMLElement | null;
  } | null>(null);

  const colorMap = useMemo(
    () => buildMateriaColorMap(materiasSeleccionadas),
    [materiasSeleccionadas],
  );
  const colorOf = useCallback(
    (m: MateriaByComisionDTO) => colorMap.get(materiaKey(m)) ?? "blue",
    [colorMap],
  );

  const events = useMemo(
    () => parseCarreraMateriasToEvents(materiasSeleccionadas),
    [materiasSeleccionadas],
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

  const summary = hasSelectedMaterias
    ? `${materiasSeleccionadas.length} ${materiasSeleccionadas.length === 1 ? "materia" : "materias"} · ${formatDuration(getWeeklyMinutes(materiasSeleccionadas))} de cursado`
    : "Todavía no agregaste materias";

  const handleExportPng = async (strategy: string) => {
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
    setMobileSidebarOpen(false);
    setAgregarOpen(true);
  };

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
      activeMateria={config?.materia.materiaNombre ?? null}
      onOpenOptions={openConfig}
      onRemoveAll={removeAll}
    />
  );

  const renderExport = (iconOnly: boolean) => (
    <ExportMenu
      iconOnly={iconOnly}
      hasSelectedMaterias={hasSelectedMaterias}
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
        onAgregar={openAgregar}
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
          <img src={logo} alt="Horarios UTN" className="h-10 dark:invert" />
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
                <div className="lg:hidden">
                  <MobileWeeklySchedule
                    selectedMaterias={materiasSeleccionadas}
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

      <BuscarMateriasSidebar
        selectedMaterias={materiasSeleccionadas}
        semestreId={activeSemestreId}
        pushToMateriasSeleccionadas={pushToMateriasSeleccionadas}
        pushManyToMateriasSeleccionadas={pushManyToMateriasSeleccionadas}
        open={agregarOpen}
        onOpenChange={setAgregarOpen}
      />

      <MateriaConfigPopover
        materia={config?.materia ?? null}
        anchor={config?.anchor ?? null}
        asSheet={!isDesktop}
        onClose={() => setConfig(null)}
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
