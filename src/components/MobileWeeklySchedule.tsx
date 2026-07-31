import { CalendarSearch } from "lucide-react";
import React, { useMemo, useState } from "react";
import { WEEKDAYS } from "../constants";
import { parseCarreraMateriasToEvents } from "../lib/utils";
import { getEventAccent, getEventSurface } from "../lib/eventColors";
import { MateriaByComisionDTO } from "../types/MateriaByComisionDTO";
import { Badge } from "./ui/badge";
import { MateriaConsultasModal } from "./MateriaConsultasModal";

const DAY_LABELS: Record<string, string> = {
  lun: "LUNES",
  mar: "MARTES",
  mié: "MIÉRCOLES",
  jue: "JUEVES",
  vie: "VIERNES",
  sáb: "SÁBADO",
};

interface MobileWeeklyScheduleProps {
  selectedMaterias?: MateriaByComisionDTO[];
  containerRef?: React.Ref<HTMLDivElement>;
}

export default function MobileWeeklySchedule({
  selectedMaterias,
  containerRef,
}: MobileWeeklyScheduleProps) {
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent>();
  const [eventDialogOpen, setEventDialogOpen] = useState<boolean>(false);

  const eventsByDay = useMemo(() => {
    const calendarEvents = parseCarreraMateriasToEvents(selectedMaterias || []);
    const map = new Map<string, typeof calendarEvents>();
    for (const event of calendarEvents) {
      if (!map.has(event.day)) map.set(event.day, []);
      map.get(event.day)!.push(event);
    }
    for (const [, arr] of map) {
      arr.sort((a, b) => a.startHour.localeCompare(b.startHour));
    }
    return map;
  }, [selectedMaterias]);

  const isEmpty = !selectedMaterias?.length;

  const handleEventClick = (event: CalendarEvent) => {
    setSelectedEvent(event);
    setEventDialogOpen(true);
  };

  if (isEmpty) {
    return (
      <div
        ref={containerRef}
        className="flex h-full min-w-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/20 py-16"
      >
        <CalendarSearch className="size-12 text-muted-foreground" />
        <div className="space-y-1 text-center">
          <p className="font-medium text-foreground">
            No hay materias seleccionadas
          </p>
          <p className="text-sm text-muted-foreground">
            Busca materias en el panel lateral para añadirlas al calendario
          </p>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="flex flex-col gap-6 pb-4">
      {WEEKDAYS.map((dayKey) => {
        const dayEvents = eventsByDay.get(dayKey) ?? [];
        const dayLabel = DAY_LABELS[dayKey] ?? dayKey.toUpperCase();
        // const isToday = !hideTodayHighlight && index === todayIndex;

        if (dayEvents.length === 0) return null;

        return (
          <section key={dayKey} className="flex flex-col gap-3">
            <h2
              className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground"
            >
              {dayLabel}
            </h2>

            <div className="flex flex-col gap-2">
              {dayEvents.map((event, eventIndex) => {
                const bgClass = getEventSurface(event.color);
                const leftBorder = getEventAccent(event.color);

                const lastSpace = event.desc.lastIndexOf(" ");
                const subjectName =
                  lastSpace > 0 ? event.desc.slice(0, lastSpace) : event.desc;

                return (
                  <div
                    role="button"
                    key={`${dayKey}-${eventIndex}`}
                    className={`flex overflow-hidden rounded-lg border border-border bg-card shadow-sm cursor-pointer ${leftBorder}`}
                    onClick={() => handleEventClick(event)}
                  >
                    <div
                      className={`flex flex-1 flex-col gap-1.5 p-3 ${bgClass} rounded-r-lg`}
                    >
                      <span className="text-xs font-medium tabular-nums tracking-wide opacity-70">
                        {event.startHour} - {event.endHour}
                      </span>
                      <h3 className="text-[0.9375rem] font-semibold leading-snug tracking-[-0.011em]">
                        {subjectName}
                      </h3>
                      {event.comisionNombre && (
                        <Badge
                          variant="outline"
                          className={`${bgClass} bg-transparent`}
                        >
                          {event.comisionNombre}
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      <MateriaConsultasModal
        isOpen={eventDialogOpen}
        setIsOpen={setEventDialogOpen}
        selectedEvent={selectedEvent}
      />
    </div>
  );
}
