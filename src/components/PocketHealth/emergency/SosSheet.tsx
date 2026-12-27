import { useEffect, type ReactNode } from "react";
import CallEmergencyButton from "./CallEmergencyButton";
import CopyButton from "./CopyButton";
import ReachButtons from "./ReachButtons";
import { smsHref, whatsappHref } from "../../../utils/phone";
import { KIND_LABELS } from "../../../config/emergencyTabs";
import type { EmergencyAlertKind, EmergencyMessage } from "../../../utils/emergencyMessage";

export interface SosPerson {
  key: string;
  name: string;
  phone: string;
  /** "sent"/"failed" for people the SOS was emailed to; "not_emailed" for everyone else. */
  email: "sent" | "failed" | "not_emailed";
}

export interface SosResult {
  message: EmergencyMessage;
  people: SosPerson[];
  contactsFailed: boolean;
  location: string;
  locationNote?: string;
  /** Null when the alert couldn't be saved to the account. */
  alertId: string | null;
  recording: "none" | "saved" | "failed";
  /** Still being saved when the result was first shown. */
  saving: boolean;
}

export type SosStage =
  | { step: "countdown"; secondsLeft: number }
  | { step: "sending"; label: string }
  | { step: "done"; result: SosResult };

interface SosSheetProps {
  kind: EmergencyAlertKind;
  /** Set when the alert is about a dependant rather than the account holder. */
  subjectName: string | null;
  stage: SosStage;
  retrying: boolean;
  onCancel: () => void;
  onSendNow: () => void;
  onRetryEmail: () => void;
  onSafe: () => void;
  onClose: () => void;
}

const listNames = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

const secondary =
  "inline-flex min-h-12 flex-1 items-center justify-center rounded-lg border border-gray-300 px-4 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5";

function Done({
  result,
  retrying,
  onRetryEmail,
  onSafe,
  onClose,
}: { result: SosResult } & Pick<SosSheetProps, "retrying" | "onRetryEmail" | "onSafe" | "onClose">) {
  const { people, message } = result;
  const sent = people.filter((p) => p.email === "sent");
  const failed = people.filter((p) => p.email === "failed");

  return (
    <div className="space-y-5">
      <div role="status">
        {sent.length > 0 ? (
          <>
            <h2 className="text-2xl font-bold text-success-700 dark:text-success-400">
              Emailed to {listNames(sent.map((p) => p.name))}
            </h2>
            <p className="mt-1 text-gray-600 dark:text-gray-300">
              They may not see an email right away. Call them too if you can.
            </p>
          </>
        ) : (
          <>
            <h2 className="text-2xl font-bold text-error-700 dark:text-error-400">Your SOS has not been sent yet</h2>
            <p className="mt-1 text-gray-600 dark:text-gray-300">
              {people.length > 0
                ? "Call someone below, or send them the message we've written."
                : result.contactsFailed
                  ? "We couldn't load your contacts. Send the message to anyone in your phone."
                  : "You have no emergency contacts saved. Send the message to anyone in your phone."}
            </p>
          </>
        )}
        {failed.length > 0 && (
          <p className="mt-2 text-sm text-error-600 dark:text-error-400">
            We couldn't confirm the email to {listNames(failed.map((p) => p.name))}.{" "}
            <button type="button" onClick={onRetryEmail} disabled={retrying} className="font-semibold underline">
              {retrying ? "Trying again..." : "Try again"}
            </button>
          </p>
        )}
      </div>

      <CallEmergencyButton />

      {people.length > 0 && (
        <ul className="space-y-3">
          {people.map((person) => (
            <li key={person.key} className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="font-semibold text-gray-800 dark:text-white/90">{person.name}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {person.email === "sent" ? "Emailed" : person.email === "failed" ? "Email failed" : "Not messaged yet"}
                </p>
              </div>
              <ReachButtons name={person.name} phone={person.phone} smsText={message.shortText} whatsappText={message.body} />
            </li>
          ))}
        </ul>
      )}

      <div>
        <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">Send to someone else</p>
        <div className="flex gap-2">
          <a href={whatsappHref(null, message.body)!} target="_blank" rel="noreferrer" className={secondary}>
            WhatsApp
          </a>
          <a href={smsHref(null, message.shortText)} className={secondary}>
            SMS
          </a>
          <CopyButton text={message.body} className={secondary} />
        </div>
      </div>

      <ul className="space-y-1 text-sm text-gray-500 dark:text-gray-400">
        <li>
          {result.location
            ? `Location included: ${result.location}${result.locationNote ? ` (${result.locationNote})` : ""}`
            : "Your location couldn't be found. Tell people where you are."}
        </li>
        {result.saving && <li>Saving this alert to your history...</li>}
        {!result.saving && !result.alertId && <li>This alert couldn't be saved to your history.</li>}
        {result.recording === "saved" && <li>Your recording is saved to your account. It isn't in the message.</li>}
        {result.recording === "failed" && <li>Your recording couldn't be saved.</li>}
      </ul>

      <div className="flex gap-3">
        <button type="button" onClick={onClose} className={secondary}>
          Close
        </button>
        <button type="button" onClick={onSafe} className={secondary}>
          I'm safe now
        </button>
      </div>
    </div>
  );
}

/** Full-screen SOS: a short countdown that can be cancelled, then what was sent and who to reach. */
export default function SosSheet(props: SosSheetProps) {
  const { kind, subjectName, stage, onCancel, onSendNow } = props;
  const counting = stage.step === "countdown";

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    if (!counting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [counting, onCancel]);

  let content: ReactNode;
  if (stage.step === "countdown") {
    content = (
      <div className="text-center">
        <p className="text-lg text-gray-600 dark:text-gray-300">Sending your SOS in</p>
        <p aria-hidden className="my-4 text-8xl font-bold tabular-nums text-error-600 dark:text-error-400">
          {stage.secondsLeft}
        </p>
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          className="min-h-16 w-full rounded-xl border-2 border-gray-800 text-lg font-bold text-gray-800 transition hover:bg-gray-100 dark:border-white dark:text-white dark:hover:bg-white/10"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onSendNow}
          className="mt-3 min-h-16 w-full rounded-xl bg-error-600 text-lg font-bold text-white transition hover:bg-error-700"
        >
          Send now
        </button>
      </div>
    );
  } else if (stage.step === "sending") {
    content = (
      <div className="space-y-6">
        <div role="status" className="py-6 text-center">
          <div className="mx-auto mb-5 size-12 animate-spin rounded-full border-4 border-error-200 border-t-error-600 motion-reduce:animate-none" />
          <p className="text-xl font-semibold text-gray-800 dark:text-white/90">{stage.label}</p>
        </div>
        <CallEmergencyButton />
      </div>
    );
  } else {
    content = <Done {...props} result={stage.result} />;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${KIND_LABELS[kind]} SOS`}
      className="fixed inset-0 z-999999 overflow-y-auto bg-white dark:bg-gray-900"
    >
      <div className="mx-auto flex min-h-full max-w-lg flex-col justify-center p-5">
        <p className="mb-6 text-center text-sm font-semibold text-gray-500 dark:text-gray-400">
          {KIND_LABELS[kind]}
          {subjectName && ` for ${subjectName}`}
        </p>
        {content}
      </div>
    </div>
  );
}
