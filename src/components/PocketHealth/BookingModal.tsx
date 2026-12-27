import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Modal } from "../ui/modal";
import Button from "../ui/button/Button";
import availabilityApi from "../../api/availabilityApi";
import appointmentsApi from "../../api/appointmentsApi";
import { useProfilesStore } from "../../store/profilesStore";
import { feeLabel } from "../../constants/providerCategories";
import {
  EmptyState,
  ErrorNote,
  FeeAmount,
  FlowStepper,
  ProfilePicker,
  VisitTypePicker,
  ProviderAside,
  SummaryRow,
  formatKes,
  profileName,
  providerPlace,
} from "./flow/FlowParts";
import type { AvailableSlot, Provider } from "../../types/pocketHealth";
import { feeFor } from "../../utils/rates";
import { visitLabel, type VisitType } from "../../constants/visitTypes";

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  provider: Provider;
  /** Profile booked for by default (the active profile); the patient can switch to a dependant. */
  patientProfileId: string | null;
  /** Pre-selects In-person regular or review. */
  initialVisitType?: VisitType;
  onBooked?: () => void;
}

type Step = "time" | "review" | "done";

const WEEKS_AHEAD = 8;
const TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

// ── date helpers (local time) ────────────────────────────────────────────────
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const toIsoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromIsoDate = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const fmtLongDate = (d: Date) => d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
const fmtRange = (a: Date, b: Date) =>
  `${a.toLocaleDateString(undefined, { day: "numeric", month: "short" })} – ${b.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  })}`;


/** Builds an .ics file so the patient can add the appointment to any calendar app. */
function downloadIcs(provider: Provider, slot: AvailableSlot, title: string) {
  const start = new Date(slot.startTime);
  const end = new Date(start.getTime() + slot.durationMinutes * 60_000);
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const where = [provider.location, provider.region].filter(Boolean).join(", ");
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PocketHealth//Booking//EN",
    "BEGIN:VEVENT",
    `UID:${stamp(start)}-${provider.providerId}@pockethealth`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${title} with ${provider.providerName}`,
    where ? `LOCATION:${where}` : "",
    "DESCRIPTION:Booked via PocketHealth",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "pockethealth-appointment.ics";
  a.click();
  URL.revokeObjectURL(url);
}

const SLOT_GROUPS = [
  { key: "morning", label: "Morning", icon: "🌅", test: (h: number) => h < 12 },
  { key: "afternoon", label: "Afternoon", icon: "☀️", test: (h: number) => h >= 12 && h < 17 },
  { key: "evening", label: "Evening", icon: "🌙", test: (h: number) => h >= 17 },
];

// ── component ────────────────────────────────────────────────────────────────
const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  provider,
  patientProfileId,
  initialVisitType = "regular",
  onBooked,
}) => {
  const profiles = useProfilesStore((s) => s.profiles);

  const today = useMemo(() => startOfDay(new Date()), []);
  const lastDay = addDays(today, WEEKS_AHEAD * 7 - 1);

  const [step, setStep] = useState<Step>("time");
  const [profileId, setProfileId] = useState<string | null>(patientProfileId);
  const [visitType, setVisitType] = useState<VisitType>(initialVisitType);
  const [workingDays, setWorkingDays] = useState<Set<number> | null>(null); // null = loading
  const [weekOffset, setWeekOffset] = useState(0);
  const [date, setDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isWorkingDay = useCallback(
    (d: Date) => d >= today && d <= lastDay && !!workingDays?.has(d.getDay()),
    [today, lastDay, workingDays]
  );

  const selectDate = useCallback(
    async (iso: string) => {
      setDate(iso);
      setSelectedSlot(null);
      setError(null);
      setLoadingSlots(true);
      try {
        const result = await availabilityApi.getSlots(provider.providerId, iso);
        // Hide times that have already passed today.
        const now = Date.now();
        setSlots(result.filter((s) => new Date(s.startTime).getTime() > now));
      } catch {
        setError("Couldn't load times for this day. Please try another date.");
        setSlots([]);
      } finally {
        setLoadingSlots(false);
      }
    },
    [provider.providerId]
  );

  // On open: reset, load the provider's weekly hours, and jump to the first day they work.
  useEffect(() => {
    if (!isOpen) return;
    setStep("time");
    setProfileId(patientProfileId);
    setVisitType(initialVisitType);
    setWeekOffset(0);
    setDate(null);
    setSlots([]);
    setSelectedSlot(null);
    setError(null);
    setWorkingDays(null);

    let cancelled = false;
    availabilityApi
      .getByProvider(provider.providerId)
      .then((windows) => {
        if (cancelled) return;
        const days = new Set(windows.filter((w) => w.isActive).map((w) => Number(w.dayOfWeek)));
        setWorkingDays(days);
        for (let i = 0; i < WEEKS_AHEAD * 7; i++) {
          const d = addDays(today, i);
          if (days.has(d.getDay())) {
            setWeekOffset(Math.floor(i / 7));
            selectDate(toIsoDate(d));
            break;
          }
        }
      })
      .catch(() => !cancelled && setWorkingDays(new Set([0, 1, 2, 3, 4, 5, 6]))); // fall back to asking per day
    return () => {
      cancelled = true;
    };
  }, [isOpen, provider.providerId, patientProfileId, initialVisitType, today, selectDate]);

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(today, weekOffset * 7 + i));
  const selectedDate = date ? fromIsoDate(date) : null;
  const bookingFor = profiles.find((p) => p.profileId === profileId) ?? null;
  const bookingForName = bookingFor ? profileName(bookingFor) : "";
  const place = providerPlace(provider);
  const feeKes = feeFor(provider, "in_person", visitType);
  const fee = formatKes(feeKes);
  const noHours = workingDays !== null && workingDays.size === 0;

  const handleConfirm = async () => {
    if (!profileId || !selectedSlot) return;
    setBooking(true);
    setError(null);
    try {
      await appointmentsApi.book({
        patientProfileId: profileId,
        providerId: provider.providerId,
        scheduledAt: selectedSlot.startTime,
        durationSlot: selectedSlot.durationMinutes,
        visitType,
      });
      setStep("done");
      onBooked?.();
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        "This time may have just been taken. Please pick another.";
      setError(message);
      setStep("time");
      if (date) selectDate(date); // refresh the times so the taken one disappears
    } finally {
      setBooking(false);
    }
  };

  // ── pieces ────────────────────────────────────────────────────────────────
  const sidebar = (
    <ProviderAside provider={provider} footnote={`Times shown in ${TIMEZONE.replace(/_/g, " ")}`}>
      {place && (
        <SummaryRow icon="📍" label="Location">
          {place}
        </SummaryRow>
      )}
      <SummaryRow icon="🏥" label="Visit">
        {visitLabel("in_person", visitType)}
      </SummaryRow>
      {fee && (
        <SummaryRow icon="💳" label={feeLabel(provider.category)}>
          <FeeAmount provider={provider} mode="in_person" type={visitType} />
        </SummaryRow>
      )}
      <SummaryRow icon="⏱️" label="Duration">
        {selectedSlot ? `${selectedSlot.durationMinutes} min` : <span className="text-gray-400">Pick a time</span>}
      </SummaryRow>
      {selectedDate && (
        <SummaryRow icon="📅" label="When">
          {fmtLongDate(selectedDate)}
          {selectedSlot && <span className="block text-brand-600 dark:text-brand-400">{fmtTime(selectedSlot.startTime)}</span>}
        </SummaryRow>
      )}
    </ProviderAside>
  );

  // ── steps ─────────────────────────────────────────────────────────────────
  const timeStep = (
    <>
      <ProfilePicker profiles={profiles} value={profileId} onChange={setProfileId} question="Who is this appointment for?" />
      <VisitTypePicker provider={provider} mode="in_person" value={visitType} onChange={setVisitType} />

      {/* Week strip */}
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{fmtRange(weekDays[0], weekDays[6])}</p>
        <div className="flex gap-1">
          {[
            { dir: -1, label: "Previous week", path: "M12.5 15L7.5 10L12.5 5" },
            { dir: 1, label: "Next week", path: "M7.5 15L12.5 10L7.5 5" },
          ].map(({ dir, label, path }) => {
            const disabled = dir < 0 ? weekOffset === 0 : weekOffset >= WEEKS_AHEAD - 1;
            return (
              <button
                key={dir}
                type="button"
                aria-label={label}
                disabled={disabled}
                onClick={() => setWeekOffset((w) => w + dir)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
              >
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                  <path d={path} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {weekDays.map((d) => {
          const iso = toIsoDate(d);
          const enabled = isWorkingDay(d);
          const active = iso === date;
          const isToday = iso === toIsoDate(today);
          return (
            <button
              key={iso}
              type="button"
              disabled={!enabled}
              onClick={() => selectDate(iso)}
              className={`flex flex-col items-center rounded-xl border py-2 transition sm:py-3 ${
                active
                  ? "border-brand-500 bg-brand-500 text-white shadow-theme-sm"
                  : enabled
                    ? "border-gray-200 text-gray-700 hover:border-brand-300 hover:bg-brand-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-brand-500/10"
                    : "cursor-not-allowed border-transparent text-gray-300 dark:text-gray-600"
              }`}
            >
              <span className={`text-[10px] font-medium uppercase sm:text-xs ${active ? "text-white/80" : ""}`}>
                {d.toLocaleDateString(undefined, { weekday: "short" })}
              </span>
              <span className="text-base font-semibold sm:text-lg">{d.getDate()}</span>
              <span className={`h-1 w-1 rounded-full ${isToday ? (active ? "bg-white" : "bg-brand-500") : "bg-transparent"}`} />
            </button>
          );
        })}
      </div>

      {/* Slots */}
      <div className="mt-6 min-h-[180px]">
        {workingDays === null ? (
          <SlotSkeleton />
        ) : noHours ? (
          <EmptyState icon="🗓️" title="No opening hours yet" text="This provider hasn't published their availability. Try a consultation instead, or check back later." />
        ) : !date ? (
          <EmptyState icon="👆" title="Pick a day" text="Days you can book are highlighted above." />
        ) : loadingSlots ? (
          <SlotSkeleton />
        ) : slots.length === 0 ? (
          <EmptyState icon="😕" title="Fully booked" text="No open times on this day. Try another date." />
        ) : (
          <div className="space-y-5">
            {SLOT_GROUPS.map((g) => {
              const group = slots.filter((s) => g.test(new Date(s.startTime).getHours()));
              if (group.length === 0) return null;
              return (
                <div key={g.key}>
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    <span aria-hidden>{g.icon}</span> {g.label}
                    <span className="font-normal normal-case text-gray-400">· {group.length} available</span>
                  </p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {group.map((slot) => {
                      const active = selectedSlot?.startTime === slot.startTime;
                      return (
                        <button
                          key={slot.startTime}
                          type="button"
                          onClick={() => setSelectedSlot(slot)}
                          className={`rounded-lg border px-2 py-2.5 text-sm font-medium transition ${
                            active
                              ? "border-brand-500 bg-brand-500 text-white shadow-theme-sm"
                              : "border-gray-200 text-gray-700 hover:border-brand-400 hover:text-brand-600 dark:border-gray-700 dark:text-gray-200 dark:hover:border-brand-400"
                          }`}
                        >
                          {fmtTime(slot.startTime)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );

  const reviewStep = selectedSlot && selectedDate && (
    <div className="space-y-4">
      <div className="rounded-2xl border border-gray-200 p-5 dark:border-gray-700">
        <p className="text-xs uppercase tracking-wide text-gray-400">Your appointment · {visitLabel("in_person", visitType)}</p>
        <p className="mt-1 text-xl font-semibold text-gray-800 dark:text-white/90">{fmtLongDate(selectedDate)}</p>
        <p className="text-brand-600 dark:text-brand-400">
          {fmtTime(selectedSlot.startTime)} ·{" "}
          {fmtTime(new Date(new Date(selectedSlot.startTime).getTime() + selectedSlot.durationMinutes * 60_000).toISOString())} (
          {selectedSlot.durationMinutes} min)
        </p>
        <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-gray-100 pt-4 text-sm dark:border-gray-800 sm:grid-cols-2">
          <div>
            <dt className="text-gray-400">With</dt>
            <dd className="font-medium text-gray-800 dark:text-white/90">{provider.providerName}</dd>
          </div>
          <div>
            <dt className="text-gray-400">For</dt>
            <dd className="font-medium text-gray-800 dark:text-white/90">{bookingForName || "Your profile"}</dd>
          </div>
          {place && (
            <div>
              <dt className="text-gray-400">Where</dt>
              <dd className="font-medium text-gray-800 dark:text-white/90">{place}</dd>
            </div>
          )}
          {fee && (
            <div>
              <dt className="text-gray-400">{feeLabel(provider.category)}</dt>
              <dd className="font-medium text-gray-800 dark:text-white/90">
                <FeeAmount provider={provider} mode="in_person" type={visitType} />
              </dd>
            </div>
          )}
        </dl>
      </div>
      <div className="flex gap-3 rounded-xl bg-blue-light-50 p-4 text-sm text-blue-light-700 dark:bg-blue-light-500/10 dark:text-blue-light-300">
        <span aria-hidden>ℹ️</span>
        <p>Please arrive 10 minutes early. You can cancel from <strong>Appointments</strong> if your plans change.</p>
      </div>
    </div>
  );

  const doneStep = selectedSlot && selectedDate && (
    <div className="flex flex-col items-center py-6 text-center">
      <div className="mb-4 flex h-16 w-16 animate-[bounce_1s_ease-out_1] items-center justify-center rounded-full bg-success-100 text-3xl text-success-600 dark:bg-success-500/15">
        ✓
      </div>
      <h4 className="text-xl font-semibold text-gray-800 dark:text-white/90">You're booked!</h4>
      <p className="mt-1 max-w-sm text-sm text-gray-500 dark:text-gray-400">
        {visitLabel("in_person", visitType)} on {fmtLongDate(selectedDate)} at {fmtTime(selectedSlot.startTime)} with{" "}
        {provider.providerName}. The request is pending
        until the provider confirms.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button variant="outline" onClick={() => downloadIcs(provider, selectedSlot, visitLabel("in_person", visitType))}>
          📅 Add to calendar
        </Button>
        <Link
          to="/appointments"
          onClick={onClose}
          className="inline-flex items-center justify-center rounded-lg bg-brand-500 px-5 py-3.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
        >
          View my appointments
        </Link>
      </div>
    </div>
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="m-4 max-w-[960px]">
      <div className="grid max-h-[90dvh] grid-cols-1 overflow-y-auto overscroll-contain md:grid-cols-[280px_1fr] md:overflow-hidden">
        {sidebar}

        <section className="flex min-h-0 flex-col md:max-h-[90dvh]">
          <header className="border-b border-gray-100 px-5 pb-4 pt-5 pr-16 dark:border-gray-800 md:px-8 md:pt-7">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              {step === "review" ? "Review & confirm" : step === "done" ? "Booking confirmed" : "Book an appointment"}
            </h3>
            <div className="mt-3">
              <FlowStepper
                steps={[
                  { key: "time", label: "Date & time" },
                  { key: "review", label: "Review" },
                  { key: "done", label: "Confirmed" },
                ]}
                current={step}
              />
            </div>
          </header>

          <div className="min-h-0 flex-1 px-5 py-5 md:overflow-y-auto md:overscroll-contain md:px-8">
            {!profileId ? (
              <EmptyState
                icon="🧾"
                title="Complete your profile first"
                text="We need a patient profile before you can book."
                action={
                  <Link to="/profile" onClick={onClose} className="text-sm font-medium text-brand-600 hover:underline">
                    Go to Profile →
                  </Link>
                }
              />
            ) : step === "time" ? (
              timeStep
            ) : step === "review" ? (
              reviewStep
            ) : (
              doneStep
            )}
            {error && <ErrorNote>{error}</ErrorNote>}
          </div>

          {profileId && step !== "done" && (
            <footer className="sticky bottom-0 z-10 flex flex-col-reverse gap-3 rounded-b-3xl border-t border-gray-100 bg-white px-5 py-4 shadow-[0_-8px_16px_-12px_rgba(0,0,0,0.15)] dark:border-gray-800 dark:bg-gray-900 sm:flex-row sm:items-center sm:justify-between md:static md:rounded-bl-none md:shadow-none md:px-8">
              <p className="text-center text-sm text-gray-500 dark:text-gray-400 sm:text-left">
                {selectedSlot && selectedDate ? (
                  <>
                    <span className="font-medium text-gray-800 dark:text-white/90">
                      {selectedDate.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} ·{" "}
                      {fmtTime(selectedSlot.startTime)}
                    </span>
                    {fee && <span> · {fee}</span>}
                  </>
                ) : (
                  "Select a date and time"
                )}
              </p>
              <div className="flex gap-3">
                {step === "review" ? (
                  <>
                    <Button variant="outline" onClick={() => setStep("time")} disabled={booking}>
                      Back
                    </Button>
                    <Button onClick={handleConfirm} disabled={booking}>
                      {booking ? "Booking…" : "Confirm booking"}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button variant="outline" onClick={onClose}>
                      Cancel
                    </Button>
                    <Button onClick={() => setStep("review")} disabled={!selectedSlot}>
                      Continue
                    </Button>
                  </>
                )}
              </div>
            </footer>
          )}
        </section>
      </div>
    </Modal>
  );
};

function SlotSkeleton() {
  return (
    <div className="grid animate-pulse grid-cols-3 gap-2 sm:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-10 rounded-lg bg-gray-100 dark:bg-gray-800" />
      ))}
    </div>
  );
}

export default BookingModal;
