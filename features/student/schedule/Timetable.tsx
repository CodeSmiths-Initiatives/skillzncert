import { DAY_LABELS, type DaySchedule, type DayOfWeek } from "@/lib/types/schedule.types";
import { formatTimeSlot } from "@/lib/utils/schedule.utils";
import { cn } from "@/lib/utils";

const ORDER: DayOfWeek[] = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

export function todayKey(): DayOfWeek {
  return new Date().toLocaleDateString("en-US", { weekday: "long" }).toLowerCase() as DayOfWeek;
}

/** Weekly timetable list; today is highlighted. */
export function Timetable({ schedule, compact, modes }: { schedule: DaySchedule[]; compact?: boolean; modes?: Partial<Record<DayOfWeek, string>> }) {
  const today = todayKey();
  const days = ORDER.map((d) => schedule.find((s) => s.day === d)).filter((d): d is DaySchedule => !!d);
  const shown = compact ? days.filter((d) => !d.isHoliday) : days;

  return (
    <ul className="divide-y divide-line-2">
      {shown.map((d) => {
        const isToday = d.day === today;
        return (
          <li key={d.day} className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3", isToday && "bg-brand-soft/60")}>
            <span className={cn("min-w-24 shrink-0 whitespace-nowrap text-sm font-semibold", isToday ? "text-brand-ink" : "text-ink")}>
              {DAY_LABELS[d.day]}
              {isToday && <span className="ml-1.5 text-[10.5px] font-extrabold uppercase text-accent-red">Today</span>}
            </span>
            {d.isHoliday || !d.startTime || !d.endTime ? (
              <span className="text-sm text-ink-3">No class</span>
            ) : (
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-2">
                <span className="whitespace-nowrap">{formatTimeSlot(d.startTime)} – {formatTimeSlot(d.endTime)}</span>
                {modes?.[d.day] && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-ink-2">{modes[d.day]}</span>}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
