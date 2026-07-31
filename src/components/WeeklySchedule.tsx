import { format } from "date-fns";
import { CalendarSearch } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { DAY_HOURS, WEEKDAYS } from "../constants";
import {
  getDifferenceInHours,
  getHours,
  parseCarreraMateriasToEvents,
  parseTime,
} from "../lib/utils";
import { getEventSurface } from "../lib/eventColors";
import { MateriaByComisionDTO } from "../types/MateriaByComisionDTO";
import { Badge } from "./ui/badge";
import { MateriaConsultasModal } from "./MateriaConsultasModal";

const todayIndex = (() => {
  const jsDay = new Date().getDay(); // 0–6, Sun–Sat
  return (jsDay + 6) % 7; // shift so Monday=0
})();

interface WeeklyScheduleProps {
  selectedMaterias?: MateriaByComisionDTO[];
  containerRef?: React.Ref<HTMLDivElement>;
  hideCurrentTimeIndicator?: boolean;
  hideTodayHighlight?: boolean;
  startHourOverride?: number;
  offsetHourOverride?: number;
  heightInRem?: number;
}
const WeeklySchedule = ({
  selectedMaterias,
  containerRef,
  hideCurrentTimeIndicator,
  hideTodayHighlight,
  startHourOverride,
  offsetHourOverride,
  heightInRem = 2.5,
}: WeeklyScheduleProps) => {
  const [currentTime, setCurrentTime] = useState(format(new Date(), "HH:mm"));
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent>();
  const [eventDialogOpen, setEventDialogOpen] = useState<boolean>(false);
  const calendarEvents = useMemo(
    () => parseCarreraMateriasToEvents(selectedMaterias || []),
    [selectedMaterias],
  );
  const eventsByDayAndHour = useMemo(() => {
    const map = new Map<string, typeof calendarEvents>();
    for (const event of calendarEvents) {
      const hourKey = format(parseTime(event.startHour), "HH");
      const key = `${event.day}-${hourKey}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(event);
    }
    return map;
  }, [calendarEvents]);

  const currentTimeDate = parseTime(currentTime);
  const currentHour = format(currentTimeDate, "HH");
  const currentMinutePercent =
    (Number(format(currentTimeDate, "mm")) / 60) * 100;

  const effectiveStartHour = startHourOverride ?? 8;
  const effectiveOffsetHour =
    offsetHourOverride ?? DAY_HOURS - effectiveStartHour + 1;
  const hours = useMemo(
    () =>
      getHours({ startHour: effectiveStartHour, offset: effectiveOffsetHour }),
    [effectiveStartHour, effectiveOffsetHour],
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(format(new Date(), "HH:mm"));
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  const isEmpty = !selectedMaterias?.length && !hideCurrentTimeIndicator;

  const handleEventClick = (event: CalendarEvent) => {
    setSelectedEvent(event);
    setEventDialogOpen(true);
  };

  if (isEmpty) {
    return (
      <div
        ref={containerRef}
        className="flex h-full min-w-full flex-col items-center justify-center gap-3 border border-dashed border-border bg-muted/20 py-16"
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
    <div
      ref={containerRef}
      className="min-w-full relative grid grid-cols-[repeat(7,minmax(120px,1fr))] border border-b-0 border-border"
    >
      {/* Table Header */}
      <div className="border-r sticky top-0 z-30 border-border p-2 text-center font-medium bg-secondary">
        Hora
      </div>
      {WEEKDAYS.map((day, index) => (
        <div
          key={day}
          className={`bg-secondary border-r sticky top-0 z-30 ${index === WEEKDAYS.length - 1 && "border-r-0"} border-border p-2 text-center font-medium transition-colors ${
            !hideTodayHighlight && index === todayIndex ? "text-red-600" : ""
          }`}
        >
          {day}
        </div>
      ))}

      {/* Table Body */}
      {hours.map((hour) => (
        <React.Fragment key={hour}>
          {/* Hour column */}
          <div className="border-r border-b border-border text-center bg-base-100 flex items-center justify-center font-semibold text-primary/80 text-base">
            {hour}
          </div>
          {/* Day columns */}
          {WEEKDAYS.map((day, index) => (
            <div
              key={day + hour}
              className={`relative border-r ${index === WEEKDAYS.length - 1 && "border-r-0"} border-b border-border ${
                !hideTodayHighlight && todayIndex === index
                  ? "bg-base-200/30"
                  : "bg-base-100"
              }`}
              style={{
                height: `${heightInRem}rem`,
              }}
            >
              {/* Render event if it starts at this hour */}
              {(() => {
                const hourKey = hour.split(":")[0];
                const cellEvents =
                  eventsByDayAndHour.get(`${day}-${hourKey}`) ?? [];
                return cellEvents.map((event) => {
                  const eventStartTime = parseTime(event.startHour);
                  const durationInHours = getDifferenceInHours(
                    event.startHour,
                    event.endHour,
                  );

                  const bgClass = getEventSurface(event.color);
                  return (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => handleEventClick(event)}
                      className={`absolute left-1/2 -translate-x-1/2 w-11/12 p-2 rounded-lg shadow-sm border-1 flex flex-col items-center justify-center z-10 cursor-pointer gap-1 touch-manipulation select-none active:scale-[0.98] ${bgClass}`}
                      style={{
                        top: `${(eventStartTime.getMinutes() / 60) * heightInRem}rem`,
                        height: `${durationInHours * heightInRem}rem`,
                      }}
                    >
                      <span className="text-center text-sm font-semibold leading-snug tracking-[-0.011em] line-clamp-2">
                        {event.title}
                      </span>
                      <span className="text-xs font-medium tabular-nums tracking-wide opacity-70">{`${event.startHour}-${event.endHour}`}</span>
                    </div>
                  );
                });
              })()}

              {/* CURRENT TIME INDICATOR */}
              {!hideCurrentTimeIndicator &&
                currentHour === hour.split(":")[0] && (
                  <div
                    className="absolute left-0 w-full h-[2px] bg-destructive/60 flex justify-start items-center z-20"
                    style={{
                      top: `${currentMinutePercent}%`,
                    }}
                  >
                    {index === 0 && (
                      <div className="flex">
                        <Badge
                          variant="destructive"
                          className="!bg-destructive/90"
                        >
                          {currentTime}
                        </Badge>
                      </div>
                    )}
                  </div>
                )}
            </div>
          ))}
        </React.Fragment>
      ))}
      <MateriaConsultasModal
        isOpen={eventDialogOpen}
        setIsOpen={setEventDialogOpen}
        selectedEvent={selectedEvent}
      />
    </div>
  );
};

export default WeeklySchedule;
