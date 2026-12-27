import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Modal } from "../ui/modal";
import Button from "../ui/button/Button";
import consultationsApi from "../../api/consultationsApi";
import walletApi from "../../api/walletApi";
import { useAuthStore } from "../../store/authStore";
import { useProfilesStore } from "../../store/profilesStore";
import { feeLabel } from "../../constants/providerCategories";
import { VideoIcon, AudioIcon, ChatIcon } from "../../icons";
import type { Consultation, Provider } from "../../types/pocketHealth";
import { feeFor } from "../../utils/rates";
import { visitLabel, type VisitType } from "../../constants/visitTypes";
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
} from "./flow/FlowParts";

type Step = "type" | "review" | "done";
type CallType = "video" | "audio" | "chat";

interface ConsultationModalProps {
  isOpen: boolean;
  onClose: () => void;
  provider: Provider;
  /** Profile consulted for by default (the active profile); the patient can switch to a dependant. */
  patientProfileId: string | null;
  /** Pre-selects a call type, e.g. when opened from a "Video call" shortcut. */
  initialCallType?: CallType;
  /** Pre-selects Virtual regular or review. */
  initialVisitType?: VisitType;
  onCreated?: (c: Consultation) => void;
}

const CALL_TYPES: {
  value: CallType;
  label: string;
  icon: React.FC<{ className?: string }>;
  blurb: string;
  needs: string;
}[] = [
  {
    value: "video",
    label: "Video call",
    icon: VideoIcon,
    blurb: "Face-to-face with the provider. Best for visible symptoms, skin, eyes or injuries.",
    needs: "Camera, microphone and a stable connection",
  },
  {
    value: "audio",
    label: "Audio call",
    icon: AudioIcon,
    blurb: "Talk it through by voice. Uses less data than video.",
    needs: "Microphone or phone headset",
  },
  {
    value: "chat",
    label: "Chat",
    icon: ChatIcon,
    blurb: "Message back and forth at your own pace. Good for follow-ups and quick questions.",
    needs: "Works on any connection",
  },
];

const STEPS: { key: Step; label: string }[] = [
  { key: "type", label: "Consultation type" },
  { key: "review", label: "Review" },
  { key: "done", label: "Ready" },
];

const ConsultationModal: React.FC<ConsultationModalProps> = ({
  isOpen,
  onClose,
  provider,
  patientProfileId,
  initialCallType,
  initialVisitType = "regular",
  onCreated,
}) => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const profiles = useProfilesStore((s) => s.profiles);

  const [step, setStep] = useState<Step>("type");
  const [callType, setCallType] = useState<CallType | null>(initialCallType ?? null);
  const [profileId, setProfileId] = useState<string | null>(patientProfileId);
  const [visitType, setVisitType] = useState<VisitType>(initialVisitType);
  const [balance, setBalance] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Consultation | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStep("type");
    setCallType(initialCallType ?? null);
    setProfileId(patientProfileId);
    setVisitType(initialVisitType);
    setError(null);
    setCreated(null);
    setBalance(null);
    if (user?.userId) {
      walletApi
        .getByUser(user.userId)
        .then((w) => setBalance(Number(w.balanceKes)))
        .catch(() => setBalance(null));
    }
  }, [isOpen, initialCallType, initialVisitType, patientProfileId, user?.userId]);

  const chosen = CALL_TYPES.find((c) => c.value === callType) ?? null;
  const feeKes = feeFor(provider, "virtual", visitType);
  const fee = formatKes(feeKes);
  const forProfile = profiles.find((p) => p.profileId === profileId) ?? null;
  const lowBalance = balance != null && feeKes != null && balance < feeKes;

  const handleCreate = async () => {
    if (!profileId || !callType) return;
    setSubmitting(true);
    setError(null);
    try {
      const c = await consultationsApi.create({ patientProfileId: profileId, providerId: provider.providerId, callType, visitType });
      setCreated(c);
      setStep("done");
      onCreated?.(c);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(msg ?? "Couldn't start the consultation. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // ── steps ─────────────────────────────────────────────────────────────────
  const typeStep = (
    <>
      <ProfilePicker profiles={profiles} value={profileId} onChange={setProfileId} question="Who is this consultation for?" />
      <VisitTypePicker provider={provider} mode="virtual" value={visitType} onChange={setVisitType} />

      <p className="mb-3 text-sm font-medium text-gray-700 dark:text-gray-300">How would you like to consult?</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {CALL_TYPES.map((t) => {
          const active = callType === t.value;
          const Icon = t.icon;
          return (
            <button
              key={t.value}
              type="button"
              onClick={() => setCallType(t.value)}
              aria-pressed={active}
              className={`flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                active
                  ? "border-brand-500 bg-brand-50 ring-2 ring-brand-500/20 dark:bg-brand-500/10"
                  : "border-gray-200 hover:border-brand-300 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-white/[0.03]"
              }`}
            >
              <span
                className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${
                  active ? "bg-brand-500 text-white" : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                }`}
              >
                <Icon className="size-5" />
              </span>
              <span className="font-semibold text-gray-800 dark:text-white/90">{t.label}</span>
              <span className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">{t.blurb}</span>
            </button>
          );
        })}
      </div>

      {chosen && (
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-600 dark:bg-white/[0.03] dark:text-gray-300">
          <span aria-hidden>🔌</span>
          <span>
            <strong className="font-medium">You'll need:</strong> {chosen.needs}
          </span>
        </div>
      )}
    </>
  );

  const reviewStep = chosen && (
    <div className="space-y-4">
      <div className="rounded-2xl border border-gray-200 p-5 dark:border-gray-700">
        <p className="text-xs uppercase tracking-wide text-gray-400">Your consultation · {visitLabel("virtual", visitType)}</p>
        <p className="mt-1 flex items-center gap-2 text-xl font-semibold text-gray-800 dark:text-white/90">
          <chosen.icon className="size-5 text-brand-500" /> {chosen.label}
        </p>
        <p className="text-sm text-gray-500 dark:text-gray-400">Starts now · the provider is alerted when you join the room</p>
        <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-gray-100 pt-4 text-sm dark:border-gray-800 sm:grid-cols-2">
          <div>
            <dt className="text-gray-400">With</dt>
            <dd className="font-medium text-gray-800 dark:text-white/90">{provider.providerName}</dd>
          </div>
          <div>
            <dt className="text-gray-400">For</dt>
            <dd className="font-medium text-gray-800 dark:text-white/90">{forProfile ? profileName(forProfile) : "Your profile"}</dd>
          </div>
          {fee && (
            <div>
              <dt className="text-gray-400">{feeLabel(provider.category)}</dt>
              <dd className="font-medium text-gray-800 dark:text-white/90">
                <FeeAmount provider={provider} mode="virtual" type={visitType} />
              </dd>
            </div>
          )}
          {balance != null && (
            <div>
              <dt className="text-gray-400">Wallet balance</dt>
              <dd className={`font-medium ${lowBalance ? "text-warning-600 dark:text-warning-400" : "text-gray-800 dark:text-white/90"}`}>
                {formatKes(balance)}
              </dd>
            </div>
          )}
        </dl>
      </div>

      {lowBalance ? (
        <div className="flex gap-3 rounded-xl bg-warning-50 p-4 text-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-400">
          <span aria-hidden>⚠️</span>
          <p>
            Your wallet balance is below the consultation fee.{" "}
            <Link to="/wallet" onClick={onClose} className="font-medium underline">
              Top up your wallet
            </Link>{" "}
            so the consultation can be paid when it ends.
          </p>
        </div>
      ) : (
        <div className="flex gap-3 rounded-xl bg-blue-light-50 p-4 text-sm text-blue-light-700 dark:bg-blue-light-500/10 dark:text-blue-light-300">
          <span aria-hidden>ℹ️</span>
          <p>
            {fee ? <>The fee of <strong>{fee}</strong> is charged when the consultation ends. </> : null}
            Find a quiet, private spot before you join.
          </p>
        </div>
      )}
    </div>
  );

  const doneStep = created && chosen && (
    <div className="flex flex-col items-center py-6 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-success-100 text-success-600 dark:bg-success-500/15">
        <chosen.icon className="size-7" />
      </div>
      <h4 className="text-xl font-semibold text-gray-800 dark:text-white/90">Your {visitLabel("virtual", visitType).toLowerCase()} is ready</h4>
      <p className="mt-1 max-w-sm text-sm text-gray-500 dark:text-gray-400">
        Join the {chosen.label.toLowerCase()} room now. {provider.providerName} is alerted in the app while you wait.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button
          onClick={() => {
            onClose();
            navigate(`/consultations/${created.consultationId}`);
          }}
        >
          Join now
        </Button>
        <Link
          to={`/consultations?highlight=${created.consultationId}`}
          onClick={onClose}
          className="inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white px-5 py-3.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
        >
          View my consultations
        </Link>
      </div>
    </div>
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="m-4 max-w-[960px]">
      <div className="grid max-h-[90dvh] grid-cols-1 overflow-y-auto overscroll-contain md:grid-cols-[280px_1fr] md:overflow-hidden">
        <ProviderAside provider={provider} footnote="Virtual consultations start right away; there's no time slot to pick.">
          {fee && (
            <SummaryRow icon="💳" label={feeLabel(provider.category)}>
              <FeeAmount provider={provider} mode="virtual" type={visitType} />
            </SummaryRow>
          )}
          <SummaryRow icon="🏥" label="Visit">
            {visitLabel("virtual", visitType)}
          </SummaryRow>
          <SummaryRow icon="💬" label="Type">
            {chosen ? chosen.label : <span className="text-gray-400">Choose a type</span>}
          </SummaryRow>
          <SummaryRow icon="🟢" label="Status">
            {provider.isAvailable ? "Available now" : <span className="text-gray-400">Not available</span>}
          </SummaryRow>
        </ProviderAside>

        <section className="flex min-h-0 flex-col md:max-h-[90dvh]">
          <header className="border-b border-gray-100 px-5 pb-4 pt-5 pr-16 dark:border-gray-800 md:px-8 md:pt-7">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              {step === "review" ? "Review & confirm" : step === "done" ? "Consultation ready" : "Start a virtual consultation"}
            </h3>
            <div className="mt-3">
              <FlowStepper steps={STEPS} current={step} />
            </div>
          </header>

          <div className="min-h-0 flex-1 px-5 py-5 md:overflow-y-auto md:overscroll-contain md:px-8">
            {!profileId ? (
              <EmptyState
                icon="🧾"
                title="Complete your profile first"
                text="We need a patient profile before you can consult."
                action={
                  <Link to="/profile" onClick={onClose} className="text-sm font-medium text-brand-600 hover:underline">
                    Go to Profile →
                  </Link>
                }
              />
            ) : !provider.isAvailable && step !== "done" ? (
              <EmptyState
                icon="🌙"
                title="Not available right now"
                text="This provider isn't taking virtual consultations at the moment. Try booking an appointment instead."
              />
            ) : step === "type" ? (
              typeStep
            ) : step === "review" ? (
              reviewStep
            ) : (
              doneStep
            )}
            {error && <ErrorNote>{error}</ErrorNote>}
          </div>

          {profileId && provider.isAvailable && step !== "done" && (
            <footer className="sticky bottom-0 z-10 flex flex-col-reverse gap-3 rounded-b-3xl border-t border-gray-100 bg-white px-5 py-4 shadow-[0_-8px_16px_-12px_rgba(0,0,0,0.15)] dark:border-gray-800 dark:bg-gray-900 sm:flex-row sm:items-center sm:justify-between md:static md:rounded-bl-none md:shadow-none md:px-8">
              <p className="text-center text-sm text-gray-500 dark:text-gray-400 sm:text-left">
                {chosen ? (
                  <>
                    <span className="font-medium text-gray-800 dark:text-white/90">{chosen.label}</span>
                    {fee && <span> · {fee}</span>}
                  </>
                ) : (
                  "Choose how you'd like to consult"
                )}
              </p>
              <div className="flex gap-3">
                {step === "review" ? (
                  <>
                    <Button variant="outline" onClick={() => setStep("type")} disabled={submitting}>
                      Back
                    </Button>
                    <Button onClick={handleCreate} disabled={submitting}>
                      {submitting ? "Starting…" : "Start consultation"}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button variant="outline" onClick={onClose}>
                      Cancel
                    </Button>
                    <Button onClick={() => setStep("review")} disabled={!callType}>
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

export default ConsultationModal;
