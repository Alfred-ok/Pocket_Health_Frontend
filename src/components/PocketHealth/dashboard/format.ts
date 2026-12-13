import { visitLabel } from "../../../constants/visitTypes";
import type { VisitEntry } from "../../../utils/visits";

export const kes = (n: number | null | undefined) => `KES ${Number(n ?? 0).toLocaleString()}`;

export const entryLabel = (e: VisitEntry) => visitLabel(e.kind === "virtual" ? "virtual" : "in_person", e.visitType);

export const fmtDate = (d: Date) => d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export const fmtDateTime = (d: Date) =>
  `${d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} · ${d.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  })}`;

export const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** The next thing on the calendar: on-demand virtual consultations first, then the soonest future visit. */
export function nextVisit(visits: VisitEntry[]) {
  const now = Date.now();
  return (
    visits.find((v) => v.phase === "upcoming" && !v.when) ??
    visits
      .filter((v) => v.phase === "upcoming" && v.when && v.when.getTime() >= now - 60 * 60_000)
      .sort((a, b) => a.when!.getTime() - b.when!.getTime())[0] ??
    null
  );
}

/** Link that opens the right place for a visit. */
export const visitHref = (e: VisitEntry) =>
  e.consultation ? `/consultations/${e.consultation.consultationId}` : `/consultations?highlight=${e.appointment!.appointmentId}`;
