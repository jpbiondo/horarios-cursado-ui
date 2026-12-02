import React, { useEffect, useMemo, useState } from "react";
import { WEEKDAYS } from "../constants";
import { cn } from "../lib/utils";
import { getEventRing, getEventSurface } from "../lib/eventColors";
import {
  assignLanes,
  capitalize,
  formatHour,
  getTodayIndex,
  HourRange,
  toMinutes,
} from "../lib/schedule";

/** Por debajo de esta duración el bloque no tiene alto para dos líneas. */
const COMPACT_BLOCK_MINUTES = 75;

const nowInMinutes = () => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
};

interface WeeklyScheduleProps {
  events: CalendarEvent[];
  /** Materias que se están por agregar: se dibujan punteadas encima. */
  previewEvents?: CalendarEvent[];
  range: HourRange;
  containerRef?: React.Ref<HTMLDivElement>;
  hideCurrentTimeIndicator?: boolean;
  hideTodayHighlight?: boolean;
  /**
   * Alto fijo por hora. Sin él la grilla ocupa el alto disponible (con un
   * mínimo de 3rem por hora); el export lo fija para que la imagen no dependa
   * del tamaño de la ventana.
   */
  hourHeightRem?: number;
  /** Usar el nombre corto en todos los bloques (la imagen exportada). */
  preferShortNames?: boolean;
  /** Materia cuya configuración está abierta: su bloque lleva un anillo. */
  highlightedMateria?: string | null;
  onEventClick?: (event: CalendarEvent, element: HTMLElement) => void;
  className?: string;
}

const WeeklySchedule = ({
  events,
  previewEvents = [],
  range,
  containerRef,
  hideCurrentTimeIndicator,
  hideTodayHighlight,
  hourHeightRem,
  preferShortNames,
  highlightedMateria,
  onEventClick,
  className,
}: WeeklyScheduleProps) => {
  const [now, setNow] = useState(nowInMinutes);
  const todayIndex = hideTodayHighlight ? -1 : getTodayIndex();

  useEffect(() => {
    if (hideCurrentTimeIndicator) return;
    const interval = setInterval(() => setNow(nowInMinutes()), 60_000);
    return () => clearInterval(interval);
  }, [hideCurrentTimeIndicator]);

  const rangeStart = range.start * 60;
  const totalMinutes = Math.max(60, (range.end - range.start) * 60);
  const hours = useMemo(
    () =>
      Array.from(
        { length: range.end - range.start },
        (_, i) => range.start + i,
      ),
    [range.start, range.end],
  );

  const toPercent = (minutes: number) =>
    ((minutes - rangeStart) / totalMinutes) * 100;

  const eventsByDay = useMemo(() => {
    const map = new Map<string, { event: CalendarEvent; preview: boolean }[]>();
    for (const event of events) {
      if (!map.has(event.day)) map.set(event.day, []);
      map.get(event.day)!.push({ event, preview: false });
    }
    for (const event of previewEvents) {
      if (!map.has(event.day)) map.set(event.day, []);
      map.get(event.day)!.push({ event, preview: true });
    }
    return map;
  }, [events, previewEvents]);

  const columns = `3.25rem repeat(${WEEKDAYS.length}, minmax(0, 1fr))`;
  const bodyStyle: React.CSSProperties = hourHeightRem
    ? { height: `${hours.length * hourHeightRem}rem` }
    : { minHeight: `${hours.length * 3}rem` };
  const showNow =
    !hideCurrentTimeIndicator &&
    todayIndex >= 0 &&
    todayIndex < WEEKDAYS.length &&
    now >= rangeStart &&
    now <= rangeStart + totalMinutes;

  return (
    <div
      ref={containerRef}
      className={cn("flex min-w-0 flex-col", !hourHeightRem && "h-full", className)}
    >
      {/* Encabezados de día: orientan, no son contenido, así que retroceden. */}
      <div
        className="grid shrink-0 gap-x-2 pb-2"
        style={{ gridTemplateColumns: columns }}
      >
        <span />
        {WEEKDAYS.map((day, index) => {
          const isToday = index === todayIndex;
          return (
            <span
              key={day}
              className={cn(
                "w-fit rounded-md px-2.5 py-1 text-[13px] font-semibold",
                isToday
                  ? "bg-foreground text-background"
                  : "text-muted-foreground",
              )}
            >
              {capitalize(day)}
              {isToday && <span className="font-medium"> · hoy</span>}
            </span>
          );
        })}
      </div>

      <div
        // Con alto fijo (export) no puede ser flex-1: la base 0 del flex le
        // gana a la altura y la grilla colapsa.
        className={cn(
          "relative grid gap-x-2 py-2",
          hourHeightRem ? "shrink-0" : "flex-1",
        )}
        style={{ gridTemplateColumns: columns, ...bodyStyle }}
      >
        {/* Columna de horas */}
        <div className="relative" aria-hidden="true">
          {[...hours, range.end].map((hour) => (
            <span
              key={hour}
              className="absolute right-0 -translate-y-1/2 text-xs font-medium tabular-nums text-muted-foreground"
              style={{ top: `${toPercent(hour * 60)}%` }}
            >
              {formatHour(hour)}
            </span>
          ))}
        </div>

        {WEEKDAYS.map((day, index) => {
          const dayEvents = eventsByDay.get(day) ?? [];
          const lanes = assignLanes(
            dayEvents.map(({ event }) => ({
              start: toMinutes(event.startHour),
              end: toMinutes(event.endHour),
            })),
          );
          const isToday = index === todayIndex;

          return (
            <div
              key={day}
              role="group"
              aria-label={capitalize(day)}
              className={cn("relative rounded-lg", isToday && "bg-muted/70")}
              style={{
                // Una línea por hora, sin un div por celda.
                backgroundImage:
                  "linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
                backgroundSize: `100% ${100 / hours.length}%`,
              }}
            >
              {dayEvents.map(({ event, preview }, i) => {
                const start = toMinutes(event.startHour);
                const end = toMinutes(event.endHour);
                const { lane, lanes: laneCount } = lanes[i];
                const compact = end - start < COMPACT_BLOCK_MINUTES;
                // Dos clases que se pisan comparten la columna: no entra el
                // nombre completo ni la hora al lado.
                const narrow = laneCount > 1;
                const name =
                  event.customShortTitle || preferShortNames || compact || narrow
                    ? event.shortTitle || event.materiaNombre
                    : event.materiaNombre;
                const style: React.CSSProperties = {
                  top: `calc(${toPercent(start)}% + 2px)`,
                  height: `calc(${((end - start) / totalMinutes) * 100}% - 4px)`,
                  left: `calc(${(lane / laneCount) * 100}% + 3px)`,
                  width: `calc(${100 / laneCount}% - 6px)`,
                };
                // Cada parte sin cortar: si no entra, baja la comisión entera.
                const time = (
                  <span
                    className={cn(
                      "text-xs font-medium tabular-nums opacity-75",
                      narrow && "w-full truncate",
                    )}
                  >
                    <span className="whitespace-nowrap">
                      {event.startHour} – {event.endHour}
                    </span>
                    {event.comisionNombre && !narrow && (
                      <>
                        {" · "}
                        <span className="whitespace-nowrap">
                          {event.comisionNombre}
                        </span>
                      </>
                    )}
                  </span>
                );

                if (preview) {
                  return (
                    <div
                      key={`preview-${event.materiaNombre}-${event.comisionNombre}-${i}`}
                      aria-hidden="true"
                      className="absolute z-20 flex flex-col items-start gap-1 overflow-hidden rounded-lg border-2 border-dashed border-foreground bg-background px-3 py-2 text-left text-foreground shadow-lg animate-pop-in motion-reduce:animate-none"
                      style={style}
                    >
                      <span className="text-[13px] font-semibold leading-snug tracking-[-0.011em] line-clamp-2">
                        {name}
                      </span>
                      {!compact && time}
                    </div>
                  );
                }

                const highlighted =
                  highlightedMateria != null &&
                  highlightedMateria === event.materiaNombre;

                return (
                  <button
                    type="button"
                    key={`${event.materiaNombre}-${event.comisionNombre}-${event.startHour}-${i}`}
                    data-materia-anchor={event.materiaNombre}
                    aria-haspopup="dialog"
                    onClick={(e) => onEventClick?.(event, e.currentTarget)}
                    aria-label={`${event.materiaNombre}, ${event.comisionNombre ?? ""}, ${capitalize(day)} de ${event.startHour} a ${event.endHour}`}
                    className={cn(
                      "absolute z-10 flex select-none flex-col items-start overflow-hidden rounded-lg border text-left touch-manipulation outline-none",
                      "transition-[box-shadow,transform] duration-150 hover:shadow-md active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100",
                      "focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      compact ? "justify-center px-2.5 py-1" : "gap-1 px-3 py-2",
                      getEventSurface(event.color),
                      highlighted &&
                        cn(
                          "ring-2 ring-offset-2 ring-offset-background",
                          getEventRing(event.color),
                        ),
                    )}
                    style={style}
                  >
                    {compact ? (
                      <span className="flex w-full min-w-0 items-baseline gap-1.5">
                        <span className="truncate text-[13px] font-semibold leading-snug tracking-[-0.011em]">
                          {name}
                        </span>
                        {!narrow && (
                          <span className="shrink-0 text-xs font-medium tabular-nums opacity-75">
                            {event.startHour}
                          </span>
                        )}
                      </span>
                    ) : (
                      <>
                        <span className="text-sm font-semibold leading-snug tracking-[-0.011em] line-clamp-3">
                          {name}
                        </span>
                        {time}
                      </>
                    )}
                  </button>
                );
              })}

              {showNow && isToday && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 z-30 border-t-2 border-destructive"
                  style={{ top: `${toPercent(now)}%` }}
                >
                  <span className="absolute -left-1 -top-[5px] size-2 rounded-full bg-destructive" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default WeeklySchedule;
