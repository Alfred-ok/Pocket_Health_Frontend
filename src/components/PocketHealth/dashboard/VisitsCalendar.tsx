import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { DashboardRole } from "../../../hooks/useDashboardData";
import { personName, type VisitEntry } from "../../../utils/visits";
import { BellIcon, ChevronSmallLeft, ChevronSmallRight } from "./icons";
import { entryLabel, sameDay, visitHref } from "./format";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function buildMonthGrid(year: number, month: number) {
  const leadingBlanks = (new Date(year, month, 1).getDay() + 6) % 7; // Monday-first
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = Array(leadingBlanks).fill(null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/** Month calendar marking days with visits; pick a day to see what's on it. */
export default function VisitsCalendar({ visits, role }: { visits: VisitEntry[]; role: DashboardRole }) {
  const today = useMemo(() => new Date(), []);
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selected, setSelected] = useState<Date | null>(null);

  const cells = useMemo(() => buildMonthGrid(cursor.year, cursor.month), [cursor]);
  const dated = visits.filter((v) => v.when && v.phase !== "cancelled");
  const upcoming = visits.filter((v) => v.phase === "upcoming");

  // day-of-month -> markers for the visible month
  const marks = useMemo(() => {
    const m = new Map<number, { upcoming: boolean; past: boolean }>();
    for (const v of dated) {
      const d = v.when!;
      if (d.getFullYear() !== cursor.year || d.getMonth() !== cursor.month) continue;
      const cur = m.get(d.getDate()) ?? { upcoming: false, past: false };
      if (v.phase === "upcoming") cur.upcoming = true;
      else cur.past = true;
      m.set(d.getDate(), cur);
    }
    return m;
  }, [dated, cursor]);

  const list: VisitEntry[] = selected
    ? dated.filter((v) => sameDay(v.when!, selected))
    : upcoming.filter((v) => !v.when || v.when.getTime() >= today.getTime() - 60 * 60_000).slice(0, 3);

  const shiftMonth = (delta: number) =>
    setCursor(({ year, month }) => {
      const d = new Date(year, month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Upcoming visits</h3>
        <Link
          to="/consultations"
          title={`${upcoming.length} upcoming`}
          className="relative flex size-9 items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-400"
        >
          <BellIcon className="size-4.5" />
          {upcoming.length > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-error-500 px-1 text-[10px] font-semibold text-white ring-2 ring-white dark:ring-gray-900">
              {upcoming.length}
            </span>
          )}
        </Link>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {new Date(cursor.year, cursor.month, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" })}
        </p>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Previous month" onClick={() => shiftMonth(-1)} className="flex size-7 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/5">
            <ChevronSmallLeft className="size-4" />
          </button>
          <button type="button" aria-label="Next month" onClick={() => shiftMonth(1)} className="flex size-7 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/5">
            <ChevronSmallRight className="size-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-y-1 text-center">
        {WEEKDAYS.map((d) => (
          <span key={d} className="text-xs font-medium text-gray-400 dark:text-gray-500">
            {d}
          </span>
        ))}
        {cells.map((day, i) => {
          if (!day) return <div key={i} />;
          const date = new Date(cursor.year, cursor.month, day);
          const isToday = sameDay(date, today);
          const isSelected = !!selected && sameDay(date, selected);
          const mark = marks.get(day);
          return (
            <button
              key={i}
              type="button"
              onClick={() => setSelected(isSelected ? null : date)}
              className="flex flex-col items-center py-0.5"
            >
              <span
                className={`flex size-7 items-center justify-center rounded-full text-xs transition ${
                  isSelected
                    ? "bg-gray-800 font-semibold text-white dark:bg-white dark:text-gray-900"
                    : isToday
                      ? "bg-brand-500 font-semibold text-white"
                      : mark
                        ? "font-semibold text-gray-800 hover:bg-gray-100 dark:text-white/90 dark:hover:bg-white/5"
                        : "text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
                }`}
              >
                {day}
              </span>
              <span className="mt-0.5 flex h-1 gap-0.5">
                {mark?.upcoming && <span className="size-1 rounded-full bg-warning-500" />}
                {mark?.past && <span className="size-1 rounded-full bg-success-500" />}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 border-t border-gray-100 pt-4 dark:border-gray-800">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-400">
          {selected ? selected.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" }) : "Next up"}
        </p>
        {list.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {selected ? "Nothing on this day." : "No upcoming visits."}{" "}
            {role === "patient" && (
              <Link to="/providers?intent=book" className="font-medium text-brand-500 hover:text-brand-600">
                Book one →
              </Link>
            )}
          </p>
        ) : (
          <ul className="space-y-2">
            {list.map((v) => (
              <li key={v.key}>
                <Link to={visitHref(v)} className="flex items-center gap-3 rounded-xl p-2 -mx-2 hover:bg-gray-50 dark:hover:bg-white/5">
                  <span
                    className={`w-1 self-stretch rounded-full ${v.kind === "virtual" ? "bg-success-500" : "bg-brand-500"}`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-gray-800 dark:text-white/90">
                      {role === "provider" ? personName(v.patient) : v.provider.providerName}
                    </span>
                    <span className="block truncate text-xs text-gray-500 dark:text-gray-400">
                      {entryLabel(v)} ·{" "}
                      {v.when
                        ? v.when.toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
                        : "On demand"}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
