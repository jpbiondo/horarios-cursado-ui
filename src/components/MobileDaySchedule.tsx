import { useEffect, useMemo, useRef, useState } from "react";
import { WEEKDAYS } from "@/constants";
import { getEventRing, getEventSurface } from "@/lib/eventColors";
import {
  buildDayAgenda,
  capitalize,
  DAY_NAMES,
  formatDuration,
  formatHorasDia,
  formatMinutes,
  getDayMinutes,
} from "@/lib/schedule";
import { cn } from "@/lib/utils";

/** Minutos desde las 00:00, actualizados cada minuto. */
function useNowMinutes(enabled: boolean) {
  const read = () => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  };
  const [now, setNow] = useState(read);
  useEffect(() => {
    if (!enabled) return;
    setNow(read());
    const id = window.setInterval(() => setNow(read()), 30_000);
    return () => window.clearInterval(id);
  }, [enabled]);
  return now;
}

interface DayStripProps {
  events: CalendarEvent[];
  selectedDay: number;
  /** Índice de hoy (lunes = 0), o null si hoy es domingo. */
  todayIndex: number | null;
  onSelectDay: (index: number) => void;
  className?: string;
}

/** La tira Lun–Sáb con las horas de clase de cada día. */
export function DayStrip({
  events,
  selectedDay,
  todayIndex,
  onSelectDay,
  className,
}: DayStripProps) {
  return (
    <div
      role="group"
      aria-label="Día"
      className={cn(
        "grid shrink-0 grid-cols-6 gap-1 border-b border-border px-2 pb-2",
        className,
      )}
    >
      {WEEKDAYS.map((day, index) => {
        const selected = index === selectedDay;
        const isToday = index === todayIndex;
        const horas = formatHorasDia(getDayMinutes(events, day));
        return (
          <button
            key={day}
            type="button"
            aria-pressed={selected}
            aria-label={`${DAY_NAMES[index]}${isToday ? " (hoy)" : ""}, ${horas === "—" ? "sin clases" : horas.replace(" h", " horas")}`}
            onClick={() => onSelectDay(index)}
            className={cn(
              "relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-lg outline-none touch-manipulation",
              "transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none",
              selected
                ? "bg-primary text-primary-foreground"
                : "text-foreground hover:bg-accent",
            )}
          >
            <span className="text-[13px] font-semibold">
              {capitalize(day)}
            </span>
            <span
              className={cn(
                "text-[11.5px] tabular-nums",
                selected ? "opacity-75" : "text-muted-foreground",
              )}
            >
              {horas}
            </span>
            {isToday && (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute right-1.5 top-1.5 size-1.5 rounded-full",
                  selected ? "bg-primary-foreground" : "bg-foreground",
                )}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

interface MobileDayScheduleProps {
  events: CalendarEvent[];
  dayIndex: number;
  isToday: boolean;
  /** Materia con la configuración abierta: las demás se atenúan. */
  highlightedMateria?: string | null;
  onEventClick?: (event: CalendarEvent, anchor: HTMLElement) => void;
  /** Deslizar sobre la lista: -1 el día anterior, +1 el siguiente. */
  onSwipe?: (delta: -1 | 1) => void;
  className?: string;
}

/** Distancia horizontal mínima para tomar un gesto como cambio de día. */
const SWIPE_MIN_PX = 56;

/** La lista de clases de un día, con lo que hay entre una y otra. */
export default function MobileDaySchedule({
  events,
  dayIndex,
  isToday,
  highlightedMateria,
  onEventClick,
  onSwipe,
  className,
}: MobileDayScheduleProps) {
  const now = useNowMinutes(isToday);
  const day = WEEKDAYS[dayIndex];
  const agenda = useMemo(
    () => buildDayAgenda(events, day, isToday ? now : null),
    [events, day, isToday, now],
  );
  const touch = useRef<{ x: number; y: number } | null>(null);

  return (
    <div
      className={cn("flex flex-col", className)}
      onTouchStart={(e) => {
        const t = e.touches[0];
        touch.current = { x: t.clientX, y: t.clientY };
      }}
      onTouchEnd={(e) => {
        const start = touch.current;
        touch.current = null;
        if (!start || !onSwipe) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - start.x;
        const dy = t.clientY - start.y;
        if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.5)
          return;
        onSwipe(dx < 0 ? 1 : -1);
      }}
    >
      <header className="flex items-baseline justify-between gap-3 pb-3 pt-4">
        <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.02em]">
          {DAY_NAMES[dayIndex]}
          {isToday && " · hoy"}
        </h2>
        {agenda.clases > 0 && (
          <p className="shrink-0 text-[13px] tabular-nums text-muted-foreground">
            {agenda.clases} {agenda.clases === 1 ? "clase" : "clases"} ·{" "}
            {formatDuration(agenda.minutos)}
          </p>
        )}
      </header>

      {agenda.clases === 0 ? (
        <div className="flex min-h-32 items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 px-6 text-sm text-muted-foreground">
          Sin clases este día
        </div>
      ) : (
        <ol className="flex flex-col gap-2">
          {agenda.items.map((item, index) => {
            if (item.type === "sin-clase") {
              return (
                <li
                  key={`gap-${index}`}
                  className="ml-[58px] flex items-center gap-2 py-0.5 text-xs tabular-nums text-muted-foreground"
                >
                  <span
                    aria-hidden="true"
                    className="flex-1 border-t border-dashed border-border"
                  />
                  Sin clase · {formatDuration(item.minutos)}
                  <span
                    aria-hidden="true"
                    className="flex-1 border-t border-dashed border-border"
                  />
                </li>
              );
            }

            const { event, start, end, ahora } = item;
            const highlighted = highlightedMateria === event.materiaNombre;
            const dimmed = !!highlightedMateria && !highlighted;
            const detalle = [
              event.comisionNombre || "Personal",
              formatDuration(end - start),
            ].join(" · ");
            return (
              <li
                key={`${event.materiaNombre}-${event.startHour}-${index}`}
                className="flex gap-3"
              >
                <div className="flex w-[46px] shrink-0 flex-col items-end pt-2.5 text-[13px] leading-tight tabular-nums">
                  <span className="font-medium text-foreground">
                    {formatMinutes(start)}
                  </span>
                  <span className="text-muted-foreground">
                    {formatMinutes(end)}
                  </span>
                </div>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={highlighted}
                  aria-label={`${event.materiaNombre}, ${formatMinutes(start)} a ${formatMinutes(end)}${ahora ? ", ahora" : ""}. Configurar`}
                  onClick={(e) => onEventClick?.(event, e.currentTarget)}
                  className={cn(
                    "flex min-h-14 min-w-0 flex-1 flex-col items-start gap-0.5 rounded-lg border px-3 py-2.5 text-left outline-none touch-manipulation",
                    "transition-opacity focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none",
                    getEventSurface(event.color),
                    (ahora || highlighted) &&
                      cn(
                        "ring-2 ring-offset-2 ring-offset-background",
                        getEventRing(event.color),
                      ),
                    dimmed && "opacity-40",
                  )}
                >
                  {ahora && (
                    <span className="mb-1 rounded-sm bg-foreground px-1.5 py-px text-[10.5px] font-semibold uppercase tracking-[0.08em] text-background">
                      Ahora
                    </span>
                  )}
                  <span className="text-[15px] font-semibold leading-snug tracking-[-0.011em]">
                    {event.materiaNombre}
                  </span>
                  <span className="text-[13px] tabular-nums opacity-75">
                    {detalle}
                  </span>
                </button>
              </li>
            );
          })}
          {agenda.fin !== null && (
            <li className="pt-2 text-center text-[13px] tabular-nums text-muted-foreground">
              Terminás a las {formatMinutes(agenda.fin)}
            </li>
          )}
        </ol>
      )}
    </div>
  );
}
