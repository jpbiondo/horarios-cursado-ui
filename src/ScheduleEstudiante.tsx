import { useEffect, useMemo, useRef, useState } from "react";
import Navbar from "./components/Navbar";
import ScheduleToolbar from "./components/ScheduleToolbar";
import { ThemeToggle } from "./components/ui/ThemeToggle";
import BuscarMateriasSidebar from "./components/BuscarMateriasSidebar";
import BuscarMaterias from "./components/BuscarMaterias";
import WeeklySchedule from "./components/WeeklySchedule";
import MobileWeeklySchedule from "./components/MobileWeeklySchedule";
import SelectedMateriasList from "./components/SelectedMateriasList";
import { toPng } from "html-to-image";
import { toast } from "sonner";
import { useProfiles } from "./hooks/useProfiles";
import { SEMESTRE_FIJO_ID, SEMESTRES_SELECCIONABLES } from "./constants";
import { useTheme } from "next-themes";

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

  const hasSelectedMaterias = materiasSeleccionadas.length > 0;

  // El semestre guardado en localStorage sólo se valida como número, así que
  // puede apuntar a un id que ya no sea elegible (p. ej. el anual, guardado por
  // una versión anterior). En ese caso volvemos al primero.
  //
  // Con un semestre fijado hay que forzarlo acá además de deshabilitar el
  // switcher: si no, el control muestra el fijado pero las búsquedas siguen
  // usando el id guardado y traen materias del semestre equivocado.
  useEffect(() => {
    if (SEMESTRE_FIJO_ID !== null) {
      setActiveSemestreId(SEMESTRE_FIJO_ID);
      return;
    }
    if (SEMESTRES_SELECCIONABLES.some((s) => s.id === activeSemestreId)) return;
    setActiveSemestreId(SEMESTRES_SELECCIONABLES[0].id);
  }, [activeSemestreId, setActiveSemestreId]);

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const exportStartHour = useMemo(() => {
    if (!materiasSeleccionadas.length) return undefined;
    const hours: number[] = [];
    materiasSeleccionadas.forEach((materia) => {
      materia.horarios.forEach((horario) => {
        const hour = Number(horario.horaDesde.substring(0, 2));
        if (!Number.isNaN(hour)) {
          hours.push(hour);
        }
      });
    });
    if (!hours.length) return undefined;
    return Math.min(...hours);
  }, [materiasSeleccionadas]);

  const exportOffsetHour = useMemo(() => {
    if (!materiasSeleccionadas.length) return undefined;
    const hours: number[] = [];
    materiasSeleccionadas.forEach((materia) => {
      materia.horarios.forEach((horario) => {
        const hour = Number(horario.horaHasta.substring(0, 2));
        if (!Number.isNaN(hour)) {
          hours.push(hour);
        }
      });
    });
    if (!hours.length) return undefined;
    return Math.max(...hours) + 1 - (exportStartHour ?? 8);
  }, [materiasSeleccionadas, exportStartHour]);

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

  return (
    <div className="app-root bg-background min-h-0 h-full flex flex-col overflow-hidden relative">
      <Navbar rightContent={<ThemeToggle />} />

      <BuscarMateriasSidebar
        selectedMaterias={materiasSeleccionadas}
        semestreId={activeSemestreId}
        pushToMateriasSeleccionadas={pushToMateriasSeleccionadas}
        pushManyToMateriasSeleccionadas={pushManyToMateriasSeleccionadas}
        open={sidebarOpen}
        onOpenChange={setSidebarOpen}
      />

      <main className="w-full max-w-full mx-auto flex-1 min-h-0 flex flex-col relative">
        <ScheduleToolbar
          activeSemestreId={activeSemestreId}
          onSelectSemestre={setActiveSemestreId}
          profiles={profiles}
          activeProfile={activeProfile}
          onSelectProfile={setActiveProfile}
          onCreateProfile={createProfile}
          onRenameProfile={renameProfile}
          onDuplicateProfile={duplicateProfile}
          onDeleteProfile={deleteProfile}
          hasSelectedMaterias={hasSelectedMaterias}
          onExportPng={handleExportPng}
        />
        <div className="flex-1 min-h-0 flex flex-row gap-0 overflow-hidden w-full">
          {/* Columna del calendario. La lista de materias elegidas es contenido
              del calendario, no cromo global: vive acá adentro y no arriba de
              todo. Así el panel de búsqueda arranca justo debajo de la toolbar
              y gana la altura que antes le comía esa fila. */}
          <div className="flex-1 min-w-0 min-h-0 flex flex-col">
            <SelectedMateriasList
              selectedMaterias={materiasSeleccionadas}
              popFromMateriasSeleccionadas={popFromMateriasSeleccionadas}
              deleteAllMateriasSeleccionadas={deleteAllMateriasSeleccionadas}
            />
            <div className="schedule-scroll flex-1 flex flex-col relative min-h-0 overflow-y-auto overflow-x-auto touch-pan-y">
              <div className="hidden md:block flex-1">
                <WeeklySchedule
                  selectedMaterias={materiasSeleccionadas}
                  heightInRem={3}
                />
              </div>
              <div className="md:hidden px-4 pt-4 flex-1">
                <MobileWeeklySchedule
                  selectedMaterias={materiasSeleccionadas}
                />
              </div>
            </div>
          </div>
          <aside className="w-80 min-w-80 flex-shrink-0 flex-col border-l border-border bg-card overflow-hidden hidden lg:flex">
            <div className="px-4 py-3 border-b border-border">
              <h2 className="text-sm font-semibold leading-snug tracking-[-0.011em]">
                Buscar materias
              </h2>
              <p className="text-xs text-muted-foreground">
                Busca materias para añadir al calendario
              </p>
            </div>
            <BuscarMaterias
              variant="inline"
              selectedMaterias={materiasSeleccionadas}
              semestreId={activeSemestreId}
              pushManyToMateriasSeleccionadas={pushManyToMateriasSeleccionadas}
              pushToMateriasSeleccionadas={pushToMateriasSeleccionadas}
            />
          </aside>
        </div>
        {/* Off-screen WeeklySchedule for PNG export (print-friendly) */}
        {hasSelectedMaterias && (
          <div className="absolute -left-[99999px] top-0">
            <WeeklySchedule
              selectedMaterias={materiasSeleccionadas}
              containerRef={exportScheduleRefCropped}
              hideCurrentTimeIndicator
              hideTodayHighlight
              startHourOverride={exportStartHour}
              offsetHourOverride={exportOffsetHour}
              heightInRem={3}
            />
          </div>
        )}
        {hasSelectedMaterias && (
          <div className="absolute -left-[99999px] top-0">
            <WeeklySchedule
              selectedMaterias={materiasSeleccionadas}
              containerRef={exportScheduleRefFull}
              hideCurrentTimeIndicator
              hideTodayHighlight
              heightInRem={3}
            />
          </div>
        )}
      </main>
    </div>
  );
}

export default ScheduleEstudiante;
