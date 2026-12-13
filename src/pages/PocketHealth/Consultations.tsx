import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import PageMeta from "../../components/common/PageMeta";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import Badge from "../../components/ui/badge/Badge";
import LeaveReviewModal from "../../components/PocketHealth/LeaveReviewModal";
import { useModal } from "../../hooks/useModal";
import { useAuthStore } from "../../store/authStore";
import { useActiveProfile } from "../../hooks/useActiveProfile";
import { useMyProvider } from "../../hooks/useMyProvider";
import consultationsApi from "../../api/consultationsApi";
import appointmentsApi from "../../api/appointmentsApi";
import { VideoIcon, AudioIcon, ChatIcon, CalenderIcon } from "../../icons";
import type { Appointment, Consultation, Provider } from "../../types/pocketHealth";
import { visitLabel, type VisitType } from "../../constants/visitTypes";
import { mergeVisits, personName, type Phase, type VisitEntry as Entry } from "../../utils/visits";
import ProviderQuickMenu, { providerFlowLink } from "../../components/PocketHealth/ProviderQuickMenu";
import { providerInitials, providerSpecialty } from "../../components/PocketHealth/flow/FlowParts";

/**
 * Consultations lists every encounter with a provider:
 *  - booked appointments (mirrored from /appointments, so they never drift out of sync), and
 *  - virtual consultations (video / audio / chat), which only exist here.
 */

type PhaseFilter = "all" | Phase;
type KindFilter = "all" | "appointment" | "virtual";
type VisitFilter = "all" | VisitType;

/** The four visit options, as entry points into Find Providers. */
const NEW_VISIT_OPTIONS: { label: string; hint: string; to: string }[] = [
  { label: "In-person regular", hint: "New concern, at the facility", to: "/providers?intent=book&visit=regular" },
  { label: "In-person review", hint: "Follow-up, at the facility", to: "/providers?intent=book&visit=review" },
  { label: "Virtual regular", hint: "New concern, video / audio / chat", to: "/providers?intent=consult&visit=regular" },
  { label: "Virtual review", hint: "Follow-up, video / audio / chat", to: "/providers?intent=consult&visit=review" },
];

const phaseBadge: Record<Phase, { color: "warning" | "success" | "error"; label: string }> = {
  upcoming: { color: "warning", label: "Upcoming" },
  completed: { color: "success", label: "Completed" },
  cancelled: { color: "error", label: "Cancelled" },
};

const callTypeMeta: Record<string, { label: string; icon: React.FC<{ className?: string }> }> = {
  video: { label: "Video consultation", icon: VideoIcon },
  audio: { label: "Audio consultation", icon: AudioIcon },
  chat: { label: "Chat consultation", icon: ChatIcon },
};

function formatWhen(e: Entry) {
  if (!e.when) return e.kind === "virtual" && e.phase === "upcoming" ? "On demand · join any time" : "—";
  const date = e.when.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const time = e.when.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return `${date} · ${time}`;
}

export default function Consultations() {
  const { user } = useAuthStore();
  const role = user?.userCategory ?? "patient";
  const { activeProfile: profile } = useActiveProfile();
  const { provider } = useMyProvider();
  const reviewModal = useModal();
  const [searchParams] = useSearchParams();
  const highlightId = searchParams.get("highlight");

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>("all");
  const [kindFilter, setKindFilter] = useState<KindFilter>("all");
  const [visitFilter, setVisitFilter] = useState<VisitFilter>("all");
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState<Entry | null>(null);
  const [reviewedKeys, setReviewedKeys] = useState<Set<string>>(new Set());

  const load = () => {
    let requests: [Promise<Appointment[]>, Promise<Consultation[]>] | null = null;
    if (role === "provider" && provider) {
      requests = [appointmentsApi.getByProvider(provider.providerId), consultationsApi.getByProvider(provider.providerId)];
    } else if (role === "admin") {
      requests = [appointmentsApi.getAll(), consultationsApi.getAll()];
    } else if (profile) {
      requests = [appointmentsApi.getByProfile(profile.profileId), consultationsApi.getByProfile(profile.profileId)];
    }
    if (!requests) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    // Load both independently so one failing doesn't hide the other.
    Promise.allSettled(requests)
      .then(([apts, vcs]) => {
        setAppointments(apts.status === "fulfilled" ? apts.value : []);
        setConsultations(vcs.status === "fulfilled" ? vcs.value : []);
        if (apts.status === "rejected" || vcs.status === "rejected") {
          setLoadError(
            apts.status === "rejected" && vcs.status === "rejected"
              ? "Couldn't load your consultations."
              : apts.status === "rejected"
                ? "Couldn't load booked appointments; showing virtual consultations only."
                : "Couldn't load virtual consultations; showing booked appointments only."
          );
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, profile?.profileId, provider?.providerId]);

  const entries = useMemo(
    () => mergeVisits(appointments, consultations),
    [appointments, consultations]
  );

  const counts = useMemo(() => {
    const byKind = entries.filter(
      (e) => (kindFilter === "all" || e.kind === kindFilter) && (visitFilter === "all" || e.visitType === visitFilter)
    );
    return {
      all: byKind.length,
      upcoming: byKind.filter((e) => e.phase === "upcoming").length,
      completed: byKind.filter((e) => e.phase === "completed").length,
      cancelled: byKind.filter((e) => e.phase === "cancelled").length,
      kind: {
        all: entries.length,
        appointment: entries.filter((e) => e.kind === "appointment").length,
        virtual: entries.filter((e) => e.kind === "virtual").length,
      },
    };
  }, [entries, kindFilter, visitFilter]);

  const filtered = entries.filter(
    (e) =>
      (kindFilter === "all" || e.kind === kindFilter) &&
      (visitFilter === "all" || e.visitType === visitFilter) &&
      (phaseFilter === "all" || e.phase === phaseFilter)
  );

  // ── actions ────────────────────────────────────────────────────────────────
  const run = async (key: string, action: () => Promise<unknown>, failMsg: string) => {
    setActionError(null);
    setBusyKey(key);
    try {
      await action();
      load();
    } catch {
      setActionError(failMsg);
    } finally {
      setBusyKey(null);
    }
  };

  const cancel = (e: Entry) => {
    if (!window.confirm("Cancel this " + (e.kind === "appointment" ? "appointment" : "consultation") + "?")) return;
    run(
      e.key,
      () =>
        e.appointment
          ? appointmentsApi.cancel(e.appointment.appointmentId)
          : consultationsApi.update(e.consultation!.consultationId, { status: "cancelled" }),
      "Couldn't cancel. Please try again."
    );
  };

  const markAttended = (e: Entry) =>
    run(
      e.key,
      () => appointmentsApi.update(e.appointment!.appointmentId, { status: "completed", attended: true }),
      "Couldn't update the appointment."
    );

  const startCall = (e: Entry) =>
    run(
      e.key,
      () => consultationsApi.update(e.consultation!.consultationId, { startedAt: new Date().toISOString() }),
      "Couldn't start the consultation."
    );

  const endCall = (e: Entry) =>
    run(
      e.key,
      () =>
        consultationsApi.update(e.consultation!.consultationId, {
          status: "completed",
          endedAt: new Date().toISOString(),
          amountCharged: e.provider.rates ?? undefined,
        }),
      "Couldn't end the consultation."
    );

  const canStartNew = role === "patient" || role === "admin";

  // Providers this patient sees most (non-cancelled visits), most frequent then most recent.
  const frequentProviders = useMemo(() => {
    if (role !== "patient") return [];
    const map = new Map<string, { provider: Provider; count: number; last: number }>();
    for (const e of entries) {
      if (e.phase === "cancelled") continue;
      const cur = map.get(e.provider.providerId) ?? { provider: e.provider, count: 0, last: 0 };
      cur.count += 1;
      cur.last = Math.max(cur.last, e.when?.getTime() ?? 0);
      map.set(e.provider.providerId, cur);
    }
    return [...map.values()].sort((a, b) => b.count - a.count || b.last - a.last).slice(0, 6);
  }, [entries, role]);

  // ── render ─────────────────────────────────────────────────────────────────
  const pill = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition ${
      active ? "bg-brand-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300"
    }`;
  const countChip = (n: number, active: boolean) => (
    <span className={`rounded-full px-1.5 text-xs ${active ? "bg-white/20" : "bg-gray-200 dark:bg-white/10"}`}>{n}</span>
  );

  const link = "text-sm hover:underline disabled:opacity-50";

  return (
    <>
      <PageMeta title="Consultations | PocketHealth" description="Booked appointments and virtual consultations" />
      <PageBreadcrumb pageTitle="Consultations" />

      {/* Frequent providers: one tap to see them again */}
      {!loading && frequentProviders.length > 0 && (
        <section className="mb-6">
          <h3 className="mb-3 text-sm font-semibold text-gray-700 dark:text-gray-300">Your providers</h3>
          <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
            {frequentProviders.map(({ provider: p, count, last }) => (
              <div
                key={p.providerId}
                className="flex w-64 shrink-0 flex-col rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-sm font-semibold text-white">
                    {providerInitials(p.providerName)}
                  </span>
                  <div className="min-w-0">
                    <ProviderQuickMenu provider={p} className="max-w-full truncate text-sm font-semibold text-gray-800 dark:text-white/90" />
                    <p className="truncate text-xs text-gray-500 dark:text-gray-400">{providerSpecialty(p)}</p>
                  </div>
                </div>
                <p className="mt-2 text-xs text-gray-400">
                  {count} visit{count === 1 ? "" : "s"}
                  {last ? ` · last ${new Date(last).toLocaleDateString(undefined, { day: "numeric", month: "short" })}` : ""}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Link
                    to={providerFlowLink(p.providerId, "book", "regular")}
                    aria-disabled={!p.isAvailable}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold text-white ${
                      p.isAvailable ? "bg-gradient-to-r from-brand-500 to-indigo-600 hover:opacity-90" : "pointer-events-none bg-gray-300 dark:bg-gray-700"
                    }`}
                  >
                    <CalenderIcon className="size-3.5" /> Book
                  </Link>
                  <Link
                    to={providerFlowLink(p.providerId, "consult", "regular")}
                    aria-disabled={!p.isAvailable}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold text-white ${
                      p.isAvailable ? "bg-gradient-to-r from-emerald-500 to-teal-600 hover:opacity-90" : "pointer-events-none bg-gray-300 dark:bg-gray-700"
                    }`}
                  >
                    <VideoIcon className="size-3.5" /> Consult
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Kind tabs */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1 dark:border-gray-800 dark:bg-white/[0.03]">
          {(
            [
              { key: "all", label: "All" },
              { key: "appointment", label: "In-person" },
              { key: "virtual", label: "Virtual" },
            ] as { key: KindFilter; label: string }[]
          ).map((k) => (
            <button
              key={k.key}
              onClick={() => setKindFilter(k.key)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                kindFilter === k.key
                  ? "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
                  : "text-gray-500 hover:text-gray-700 dark:text-gray-400"
              }`}
            >
              {k.label} <span className="text-xs opacity-70">({counts.kind[k.key]})</span>
            </button>
          ))}
        </div>
        {canStartNew && (
          <div className="relative">
            <button
              onClick={() => setNewMenuOpen((o) => !o)}
              aria-expanded={newMenuOpen}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
            >
              + New visit <span className={`transition ${newMenuOpen ? "rotate-180" : ""}`}>▾</span>
            </button>
            {newMenuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setNewMenuOpen(false)} aria-hidden />
                <div className="absolute right-0 z-20 mt-2 w-72 overflow-hidden rounded-2xl border border-gray-200 bg-white p-1.5 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900">
                  {NEW_VISIT_OPTIONS.map((o, i) => (
                    <Link
                      key={o.to}
                      to={o.to}
                      onClick={() => setNewMenuOpen(false)}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-gray-50 dark:hover:bg-white/5 ${
                        i === 2 ? "mt-1 border-t border-gray-100 pt-3 dark:border-gray-800" : ""
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          o.to.includes("consult")
                            ? "bg-brand-50 text-brand-500 dark:bg-brand-500/15"
                            : "bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15 dark:text-blue-light-400"
                        }`}
                      >
                        {o.to.includes("consult") ? <VideoIcon className="size-4" /> : <CalenderIcon className="size-4" />}
                      </span>
                      <span>
                        <span className="block text-sm font-medium text-gray-800 dark:text-white/90">{o.label}</span>
                        <span className="block text-xs text-gray-500 dark:text-gray-400">{o.hint}</span>
                      </span>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Status + visit-type filters */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(["all", "upcoming", "completed", "cancelled"] as PhaseFilter[]).map((s) => (
            <button key={s} onClick={() => setPhaseFilter(s)} className={`${pill(phaseFilter === s)} capitalize`}>
              {s} {countChip(counts[s], phaseFilter === s)}
            </button>
          ))}
        </div>
        <div className="inline-flex rounded-lg bg-gray-100 p-0.5 text-sm dark:bg-white/5">
          {(
            [
              { key: "all", label: "All visits" },
              { key: "regular", label: "Regular" },
              { key: "review", label: "Review" },
            ] as { key: VisitFilter; label: string }[]
          ).map((v) => (
            <button
              key={v.key}
              onClick={() => setVisitFilter(v.key)}
              className={`rounded-md px-3 py-1 transition ${
                visitFilter === v.key
                  ? "bg-white font-medium text-gray-800 shadow-theme-xs dark:bg-gray-800 dark:text-white/90"
                  : "text-gray-500 hover:text-gray-700 dark:text-gray-400"
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {loadError && (
        <p className="mb-3 rounded-lg bg-warning-50 px-4 py-2 text-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-400">
          {loadError}
        </p>
      )}
      {actionError && <p className="mb-3 text-sm text-error-500">{actionError}</p>}

      {loading && (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-white dark:bg-white/[0.03]" />
          ))}
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center dark:border-gray-700 dark:bg-white/[0.03]">
          <p className="font-medium text-gray-800 dark:text-white/90">Nothing here yet</p>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {canStartNew
              ? "Book an appointment with a provider or start a virtual consultation."
              : "Appointments and consultations with patients will appear here."}
          </p>
        </div>
      )}

      {!loading && (
        <div className="space-y-3">
          {filtered.map((e) => {
            const isVirtual = e.kind === "virtual";
            const meta = isVirtual ? callTypeMeta[e.consultation!.callType] ?? callTypeMeta.chat : null;
            const Icon = meta?.icon ?? CalenderIcon;
            const highlighted = !!highlightId && e.key.endsWith(highlightId);
            const busy = busyKey === e.key;
            const upcoming = e.phase === "upcoming";
            const started = !!e.consultation?.startedAt;

            return (
              <div
                key={e.key}
                className={`flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                  highlighted
                    ? "border-brand-400 bg-brand-50 dark:border-brand-500 dark:bg-brand-500/10"
                    : "border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]"
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${
                      isVirtual
                        ? "bg-brand-50 text-brand-500 dark:bg-brand-500/15"
                        : "bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15 dark:text-blue-light-400"
                    }`}
                  >
                    <Icon className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {role === "provider" ? (
                        <p className="truncate font-medium text-gray-800 dark:text-white/90">{personName(e.patient)}</p>
                      ) : (
                        <ProviderQuickMenu provider={e.provider} className="font-medium text-gray-800 dark:text-white/90" />
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          isVirtual
                            ? "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"
                            : "bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-300"
                        }`}
                      >
                        {visitLabel(isVirtual ? "virtual" : "in_person", e.visitType)}
                      </span>
                      {role === "admin" && (
                        <span className="text-xs text-gray-400">
                          for {personName(e.patient)}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                      {meta?.label ?? "In-person visit at the facility"}
                      {e.durationMin ? ` · ${e.durationMin} min` : ""}
                    </p>
                    <p className="text-sm text-gray-600 dark:text-gray-300">{formatWhen(e)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:justify-end">
                  {e.amount != null && (
                    <span className="text-sm text-gray-600 dark:text-gray-300">KES {Number(e.amount).toLocaleString()}</span>
                  )}
                  <Badge color={phaseBadge[e.phase].color} size="sm">
                    {isVirtual && upcoming && started ? "In progress" : phaseBadge[e.phase].label}
                  </Badge>

                  {isVirtual ? (
                    <Link
                      to={`/consultations/${e.consultation!.consultationId}`}
                      className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
                    >
                      {upcoming ? "Join" : "Open"}
                    </Link>
                  ) : (
                    <Link to="/appointments" className="text-sm text-gray-500 hover:underline dark:text-gray-400">
                      View in Appointments
                    </Link>
                  )}

                  {/* Provider / admin controls */}
                  {(role === "provider" || role === "admin") && upcoming && !isVirtual && (
                    <button disabled={busy} onClick={() => markAttended(e)} className={`${link} text-success-600 dark:text-success-400`}>
                      Mark attended
                    </button>
                  )}
                  {role === "provider" && upcoming && isVirtual && !started && (
                    <button disabled={busy} onClick={() => startCall(e)} className={`${link} text-brand-600 dark:text-brand-400`}>
                      Start
                    </button>
                  )}
                  {role === "provider" && upcoming && isVirtual && started && (
                    <button disabled={busy} onClick={() => endCall(e)} className={`${link} text-success-600 dark:text-success-400`}>
                      End
                    </button>
                  )}

                  {upcoming && (
                    <button disabled={busy} onClick={() => cancel(e)} className={`${link} text-error-500`}>
                      Cancel
                    </button>
                  )}

                  {role === "patient" && e.phase === "completed" && (
                    <Link
                      to={`/providers/${e.provider.providerId}?intent=${isVirtual ? "consult" : "book"}&visit=review`}
                      className={`${link} font-medium text-brand-600 dark:text-brand-400`}
                    >
                      Book review
                    </Link>
                  )}
                  {role === "patient" && e.phase === "completed" && !reviewedKeys.has(e.key) && (
                    <button
                      onClick={() => {
                        setReviewing(e);
                        reviewModal.openModal();
                      }}
                      className={`${link} text-brand-600 dark:text-brand-400`}
                    >
                      Rate provider
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {reviewing && profile && (
        <LeaveReviewModal
          isOpen={reviewModal.isOpen}
          onClose={reviewModal.closeModal}
          reviewerProfileId={profile.profileId}
          providerId={reviewing.provider.providerId}
          providerName={reviewing.provider.providerName}
          onSubmitted={() => setReviewedKeys((prev) => new Set(prev).add(reviewing.key))}
        />
      )}
    </>
  );
}
