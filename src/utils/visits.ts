import { normalizeVisitType, type VisitType } from "../constants/visitTypes";
import { rateFor } from "./rates";
import type { Appointment, Consultation, Profile, Provider } from "../types/pocketHealth";

/**
 * One list of every encounter with a provider: booked (in-person) appointments plus virtual
 * consultations. Used by the Consultations page and the dashboard so both count the same way.
 */
export type Phase = "upcoming" | "completed" | "cancelled";

export interface VisitEntry {
  key: string;
  kind: "appointment" | "virtual";
  phase: Phase;
  rawStatus: string;
  visitType: VisitType;
  provider: Provider;
  patient: Profile;
  /** When it happens / happened; null for on-demand virtual consultations not started yet. */
  when: Date | null;
  durationMin: number | null;
  amount: number | null;
  appointment?: Appointment;
  consultation?: Consultation;
}

export const phaseOf = (status: string): Phase =>
  status === "completed" ? "completed" : status === "cancelled" ? "cancelled" : "upcoming";

export function fromAppointment(a: Appointment): VisitEntry {
  return {
    key: `apt-${a.appointmentId}`,
    kind: "appointment",
    phase: phaseOf(a.status),
    rawStatus: a.status,
    visitType: normalizeVisitType(a.visitType),
    provider: a.provider,
    patient: a.patientProfile,
    when: new Date(a.scheduledAt),
    durationMin: a.durationSlot ?? null,
    // Older bookings have no agreed fee, so show the plain rate: today's discount was not part of the deal.
    amount: a.agreedFee ?? rateFor(a.provider, "in_person", normalizeVisitType(a.visitType)),
    appointment: a,
  };
}

export function fromConsultation(c: Consultation): VisitEntry {
  const start = c.startedAt ? new Date(c.startedAt) : null;
  const end = c.endedAt ? new Date(c.endedAt) : null;
  return {
    key: `vc-${c.consultationId}`,
    kind: "virtual",
    phase: phaseOf(c.status),
    rawStatus: c.status,
    visitType: normalizeVisitType(c.visitType),
    provider: c.provider,
    patient: c.patientProfile,
    when: start ?? end,
    durationMin: start && end ? Math.max(1, Math.round((end.getTime() - start.getTime()) / 60_000)) : null,
    amount: c.amountCharged,
    consultation: c,
  };
}

/** Upcoming first (soonest first, on-demand at the top), then history (most recent first). */
export function compareEntries(a: VisitEntry, b: VisitEntry) {
  const rank = (e: VisitEntry) => (e.phase === "upcoming" ? 0 : 1);
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  const t = (e: VisitEntry) => e.when?.getTime() ?? (e.phase === "upcoming" ? -Infinity : 0);
  return a.phase === "upcoming" ? t(a) - t(b) : t(b) - t(a);
}

export const mergeVisits = (appointments: Appointment[], consultations: Consultation[]) =>
  [...appointments.map(fromAppointment), ...consultations.map(fromConsultation)].sort(compareEntries);

export const personName = (p: Profile) => [p.otherNames, p.surname].filter(Boolean).join(" ") || p.surname;
