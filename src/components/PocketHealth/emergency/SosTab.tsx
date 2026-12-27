import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Button from "../../ui/button/Button";
import { Modal } from "../../ui/modal";
import TextArea from "../../form/input/TextArea";
import AlertHistory from "./AlertHistory";
import CallEmergencyButton from "./CallEmergencyButton";
import ReadinessCard from "./ReadinessCard";
import SafeModal from "./SafeModal";
import SosSheet, { type SosPerson, type SosStage } from "./SosSheet";
import { KIND_LABELS } from "../../../config/emergencyTabs";
import { useActiveProfile } from "../../../hooks/useActiveProfile";
import { useAudioRecorder } from "../../../hooks/useAudioRecorder";
import { usePermissionStatus } from "../../../hooks/usePermissionStatus";
import emergencyAlertsApi from "../../../api/emergencyAlertsApi";
import emergencyContactsApi from "../../../api/emergencyContactsApi";
import nextOfKinApi from "../../../api/nextOfKinApi";
import documentsApi from "../../../api/documentsApi";
import healthInfoApi, { isHealthInfoMissingError } from "../../../api/healthInfoApi";
import insuranceApi from "../../../api/insuranceApi";
import { buildEmergencyMessage, type EmergencyAlertKind } from "../../../utils/emergencyMessage";
import { getEmailTargets, sortByPriority } from "../../../utils/emergencyContacts";
import { isEmailJsConfigured, sendEmergencyEmails } from "../../../utils/emailjs";
import { samePhone } from "../../../utils/phone";
import {
  describeFixAge,
  getCurrentLocation,
  getLastKnownFix,
  watchLocation,
  type LocationFix,
} from "../../../utils/geolocation";
import type { EmergencyAlert, EmergencyContact, HealthInfo, Insurance, NextOfKin, Profile } from "../../../types/pocketHealth";

const COUNTDOWN_SECONDS = 5;
/** A background reading younger than this is sent as-is instead of waiting for a new one. */
const FRESH_FIX_MS = 2 * 60_000;
/** Longest a send is held up for a location, and for contacts that hadn't loaded yet. */
const MAX_WAIT_MS = 5_000;

interface ResolvedLocation {
  coords: string;
  /** Set when the coordinates are a stored reading rather than a live one. */
  note?: string;
}

interface SosData {
  contacts: EmergencyContact[];
  contactsFailed: boolean;
  kin: NextOfKin[];
  healthInfo: HealthInfo | null;
  healthInfoFailed: boolean;
  policies: Insurance[];
}

const EMPTY_DATA: SosData = {
  contacts: [],
  contactsFailed: false,
  kin: [],
  healthInfo: null,
  healthInfoFailed: false,
  policies: [],
};

const fullNameOf = (p: Profile) => [p.otherNames, p.surname].filter(Boolean).join(" ");

const within = <T,>(promise: Promise<T>, fallback: T): Promise<T> =>
  Promise.race([promise, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), MAX_WAIT_MS))]);

function fileToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Could not read recording"));
    reader.readAsDataURL(blob);
  });
}

/** Everything the message needs, each part on its own so one failure doesn't lose the rest. */
async function fetchSosData(profileId: string): Promise<SosData> {
  const [contacts, kin, health, policies] = await Promise.allSettled([
    emergencyContactsApi.getByProfile(profileId),
    nextOfKinApi.getByProfile(profileId),
    healthInfoApi.getByProfile(profileId),
    insuranceApi.getByProfile(profileId),
  ]);
  return {
    contacts: contacts.status === "fulfilled" ? sortByPriority(contacts.value) : [],
    contactsFailed: contacts.status === "rejected",
    kin: kin.status === "fulfilled" ? kin.value : [],
    healthInfo: health.status === "fulfilled" ? health.value : null,
    healthInfoFailed: health.status === "rejected" && !isHealthInfoMissingError(health.reason),
    policies: policies.status === "fulfilled" ? policies.value : [],
  };
}

export default function SosTab() {
  const { activeProfile: profile, profiles, loading: profileLoading } = useActiveProfile();
  const recorder = useAudioRecorder();
  const microphoneStatus = usePermissionStatus("microphone");
  const locationStatus = usePermissionStatus("geolocation");
  const liveFix = useRef<LocationFix | null>(null);
  const locationRequest = useRef<Promise<ResolvedLocation> | null>(null);
  const dataRequest = useRef<Promise<SosData> | null>(null);

  const profileId = profile?.profileId;
  const holder = profiles.find((p) => p.isPrimary) ?? null;
  const isDependant = Boolean(profile && holder && profile.profileId !== holder.profileId);

  const [data, setData] = useState<SosData | null>(null);
  const [history, setHistory] = useState<EmergencyAlert[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyFailed, setHistoryFailed] = useState(false);

  const [composeKind, setComposeKind] = useState<EmergencyAlertKind | null>(null);
  const [notes, setNotes] = useState("");
  const [active, setActive] = useState<{ kind: EmergencyAlertKind; stage: SosStage } | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [safeTargets, setSafeTargets] = useState<EmergencyContact[] | null>(null);
  const [closeError, setCloseError] = useState(false);

  const loadData = useCallback(() => {
    if (!profileId) return;
    const request = fetchSosData(profileId);
    dataRequest.current = request;
    setData(null);
    request.then((loaded) => {
      if (dataRequest.current === request) setData(loaded);
    });
  }, [profileId]);

  const loadHistory = useCallback(() => {
    if (!profileId) return;
    setHistoryLoading(true);
    emergencyAlertsApi
      .getByProfile(profileId)
      .then((alerts) => {
        setHistory(alerts);
        setHistoryFailed(false);
      })
      .catch(() => setHistoryFailed(true))
      .finally(() => setHistoryLoading(false));
  }, [profileId]);

  useEffect(loadData, [loadData]);
  useEffect(() => {
    setHistory([]);
    loadHistory();
  }, [loadHistory]);

  // Once location access is granted, keep a fresh reading ready so an SOS doesn't have to
  // wait for (or miss) a GPS fix.
  useEffect(() => {
    if (locationStatus !== "granted") return;
    return watchLocation((fix) => {
      liveFix.current = fix;
    });
  }, [locationStatus]);

  /** Starts looking for a location now, so it's ready by the time the alert goes out. */
  const startLocating = () => {
    const background = liveFix.current;
    locationRequest.current =
      background && Date.now() - background.timestamp < FRESH_FIX_MS
        ? Promise.resolve({ coords: background.coords })
        : getCurrentLocation().then((result) => (result.ok ? { coords: result.fix.coords } : lastKnownLocation()));
  };

  const lastKnownLocation = (): ResolvedLocation => {
    const stored = getLastKnownFix();
    return stored
      ? { coords: stored.coords, note: `last known location, recorded ${describeFixAge(stored)}` }
      : { coords: "" };
  };

  const sendEmails = async (targets: { name: string; email: string }[], subject: string, body: string) => {
    if (targets.length === 0 || !isEmailJsConfigured) return new Set<string>();
    const fromName = (holder && fullNameOf(holder)) || (profile && fullNameOf(profile)) || "PocketHealth user";
    const { sent } = await sendEmergencyEmails(targets, { subject, message: body, fromName });
    return new Set(sent.map((r) => r.email));
  };

  /** Saves the alert and any recording. Returns what was saved; never throws. */
  const saveAlert = async (
    kind: EmergencyAlertKind,
    noteText: string,
    location: ResolvedLocation,
    messageText: string
  ) => {
    let recordingDocumentId: string | undefined;
    let recording: "none" | "saved" | "failed" = "none";
    const blob = await recorder.finish();
    if (blob) {
      try {
        const doc = await documentsApi.create({
          ownerProfileId: profileId!,
          docType: "emergency_recording",
          fileUrl: await fileToDataUrl(blob),
          fileName: `emergency-recording-${Date.now()}.${blob.type.includes("mp4") ? "m4a" : "webm"}`,
        });
        recordingDocumentId = doc.documentId;
        recording = "saved";
      } catch {
        recording = "failed";
      }
    }
    try {
      const alert = await emergencyAlertsApi.create({
        profileId: profileId!,
        alertType: kind,
        notes: noteText || undefined,
        location: location.coords || (profile?.residence ? `${profile.residence} (home address)` : undefined),
        message: messageText,
        recordingDocumentId,
      });
      return { alertId: alert.alertId as string | null, recording, saving: false };
    } catch {
      return { alertId: null, recording, saving: false };
    }
  };

  /**
   * Reaching people comes first: the emails go out whether or not the alert can be saved, and
   * every outcome ends on a screen with call, WhatsApp and SMS buttons.
   */
  const sendAlert = async (kind: EmergencyAlertKind, noteText: string) => {
    if (!profile || !profileId) return;
    setComposeKind(null);
    setActive({ kind, stage: { step: "sending", label: "Getting your location..." } });

    const [location, loaded] = await Promise.all([
      within(locationRequest.current ?? Promise.resolve(lastKnownLocation()), lastKnownLocation()),
      within(
        data && !data.contactsFailed ? Promise.resolve(data) : fetchSosData(profileId),
        { ...(data ?? EMPTY_DATA), contactsFailed: true, healthInfoFailed: !data?.healthInfo }
      ),
    ]);
    setData(loaded);

    const message = buildEmergencyMessage({
      alertKind: kind,
      profile,
      sender: isDependant && holder ? holder : null,
      healthInfo: loaded.healthInfo,
      healthInfoUnavailable: loaded.healthInfoFailed,
      insurancePolicies: loaded.policies,
      notes: noteText,
      location: location.coords,
      locationNote: location.note,
    });
    const targets = getEmailTargets(loaded.contacts, kind).map((c) => ({ name: c.name, email: c.email!.trim() }));

    setActive({ kind, stage: { step: "sending", label: "Contacting your people..." } });
    const saving = saveAlert(kind, noteText, location, message.body);
    const sent = await sendEmails(targets, message.subject, message.body).catch(() => new Set<string>());

    const people: SosPerson[] = loaded.contacts.map((c) => {
      const email = c.email?.trim();
      const targeted = isEmailJsConfigured && targets.some((t) => t.email === email);
      return {
        key: c.contactId,
        name: c.name,
        phone: c.phone1,
        email: !targeted ? "not_emailed" : sent.has(email!) ? "sent" : "failed",
      };
    });
    loaded.kin
      .filter((k) => k.phone1 && !loaded.contacts.some((c) => samePhone(c.phone1, k.phone1)))
      .forEach((k) =>
        people.push({ key: k.nextOfKinId, name: `${k.fullName} (next of kin)`, phone: k.phone1, email: "not_emailed" })
      );

    // Show the result as soon as the emails are done; saving can take longer on a bad connection.
    const saved = await within(saving, { alertId: null, recording: "none" as const, saving: true });
    setActive({
      kind,
      stage: {
        step: "done",
        result: {
          message,
          people,
          contactsFailed: loaded.contactsFailed,
          location: location.coords,
          locationNote: location.note,
          ...saved,
        },
      },
    });
    saving.then((late) => {
      setActive((current) =>
        current?.stage.step === "done" && current.stage.result.message === message
          ? { ...current, stage: { step: "done", result: { ...current.stage.result, ...late } } }
          : current
      );
      loadHistory();
    });
  };

  const sendRef = useRef(sendAlert);
  sendRef.current = sendAlert;

  const countdown = active?.stage.step === "countdown" ? active.stage.secondsLeft : null;
  const countdownKind = active?.kind;
  useEffect(() => {
    if (countdown === null || !countdownKind) return;
    const timer = setTimeout(() => {
      if (countdown <= 1) sendRef.current(countdownKind, "");
      else setActive({ kind: countdownKind, stage: { step: "countdown", secondsLeft: countdown - 1 } });
    }, 1000);
    return () => clearTimeout(timer);
  }, [countdown, countdownKind]);

  const startCountdown = (kind: EmergencyAlertKind) => {
    recorder.reset();
    startLocating();
    setActive({ kind, stage: { step: "countdown", secondsLeft: COUNTDOWN_SECONDS } });
  };

  const openCompose = (kind: EmergencyAlertKind) => {
    recorder.reset();
    setNotes("");
    startLocating();
    setComposeKind(kind);
  };

  const closeCompose = () => {
    setComposeKind(null);
    recorder.reset();
  };

  const closeSheet = useCallback(() => setActive(null), []);

  const retryEmails = async () => {
    if (active?.stage.step !== "done") return;
    const { result } = active.stage;
    const targets = (data?.contacts ?? [])
      .filter((c) => result.people.some((p) => p.key === c.contactId && p.email === "failed"))
      .map((c) => ({ name: c.name, email: c.email!.trim(), key: c.contactId }));
    setRetrying(true);
    const sent = await sendEmails(targets, result.message.subject, result.message.body).catch(() => new Set<string>());
    setRetrying(false);
    const sentKeys = new Set(targets.filter((t) => sent.has(t.email)).map((t) => t.key));
    setActive((current) =>
      current?.stage.step === "done"
        ? {
            ...current,
            stage: {
              step: "done",
              result: {
                ...current.stage.result,
                people: current.stage.result.people.map((p) => (sentKeys.has(p.key) ? { ...p, email: "sent" } : p)),
              },
            },
          }
        : current
    );
  };

  /** Closes the alert, then offers to tell the people who were alerted. */
  const markSafe = async (alertId: string | null, kind: EmergencyAlertKind) => {
    setActive(null);
    setCloseError(false);
    setSafeTargets(getEmailTargets(data?.contacts ?? [], kind));
    if (!alertId) return;
    try {
      await emergencyAlertsApi.update(alertId, { status: "resolved" });
    } catch {
      setCloseError(true);
    }
    loadHistory();
  };

  const allowLocation = () => {
    getCurrentLocation().then((result) => {
      if (result.ok) liveFix.current = result.fix;
    });
  };

  const recordingUrl = useMemo(
    () => (recorder.audioBlob ? URL.createObjectURL(recorder.audioBlob) : null),
    [recorder.audioBlob]
  );
  useEffect(
    () => () => {
      if (recordingUrl) URL.revokeObjectURL(recordingUrl);
    },
    [recordingUrl]
  );

  const subjectName = isDependant && profile ? fullNameOf(profile) : null;
  const openAlert = history.find((a) => a.status !== "resolved");
  const primaryName = data ? getEmailTargets(data.contacts, "health")[0]?.name ?? data.contacts[0]?.name : undefined;

  const cards: { kind: EmergencyAlertKind; description: string }[] = [
    {
      kind: "health",
      description: `Sends your location and health info to ${primaryName ?? "your primary contact"}.`,
    },
    {
      kind: "life_in_danger",
      description: "Sends your location and health info to all your emergency contacts.",
    },
  ];

  return (
    <div className="space-y-6">
      <CallEmergencyButton />

      {!profile && !profileLoading && (
        <p role="alert" className="rounded-xl bg-error-50 px-4 py-3 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-400">
          SOS messages aren't available because your profile couldn't be loaded. Please call for help instead.
        </p>
      )}

      {closeError && (
        <p role="alert" className="rounded-xl bg-error-50 px-4 py-3 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-400">
          We couldn't close the alert in your history. Press "I'm safe now" on it below to try again.
        </p>
      )}

      {openAlert && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-error-300 bg-white p-4 dark:border-error-800 dark:bg-white/[0.03]">
          <p className="text-sm text-gray-700 dark:text-gray-300">
            <span className="font-semibold">You have an open alert</span> from{" "}
            {new Date(openAlert.createdAt).toLocaleString()}.
          </p>
          <Button size="sm" onClick={() => markSafe(openAlert.alertId, openAlert.alertType as EmergencyAlertKind)}>
            I'm safe now
          </Button>
        </div>
      )}

      <section>
        <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">
          Alert your people{subjectName && ` about ${subjectName}`}
        </h3>
        <p className="mb-3 mt-0.5 text-sm text-gray-500 dark:text-gray-400">
          You get {COUNTDOWN_SECONDS} seconds to cancel. This does not call an ambulance or the police.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {cards.map(({ kind, description }) => (
            <div
              key={kind}
              className="flex flex-col rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]"
            >
              <h4 className="text-lg font-semibold text-gray-800 dark:text-white/90">{KIND_LABELS[kind]}</h4>
              <p className="mb-4 mt-1 flex-1 text-sm text-gray-500 dark:text-gray-400">{description}</p>
              <button
                type="button"
                onClick={() => startCountdown(kind)}
                disabled={!profile}
                aria-label={`Send SOS: ${KIND_LABELS[kind]}`}
                className="min-h-16 w-full rounded-xl bg-error-600 px-4 text-lg font-bold text-white transition hover:bg-error-700 focus:outline-hidden focus:ring-4 focus:ring-error-500/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Send SOS
              </button>
              <button
                type="button"
                onClick={() => openCompose(kind)}
                disabled={!profile}
                className="mt-2 min-h-11 w-full rounded-lg text-sm font-medium text-gray-600 transition hover:bg-gray-50 disabled:opacity-50 dark:text-gray-300 dark:hover:bg-white/5"
              >
                {kind === "health" ? "Add details first" : "Add details or a recording first"}
              </button>
            </div>
          ))}
        </div>
      </section>

      {data && profile && (
        <ReadinessCard
          contacts={data.contacts}
          contactsFailed={data.contactsFailed}
          healthInfo={data.healthInfo}
          healthInfoFailed={data.healthInfoFailed}
          locationStatus={locationStatus}
          onAllowLocation={allowLocation}
          onRetry={loadData}
        />
      )}

      <AlertHistory
        alerts={history}
        loading={historyLoading && Boolean(profile)}
        failed={historyFailed}
        onRetry={loadHistory}
        onSafe={(alert) => markSafe(alert.alertId, alert.alertType as EmergencyAlertKind)}
      />

      {composeKind && (
        <Modal isOpen onClose={closeCompose} className="m-4 max-h-[90vh] max-w-lg overflow-y-auto p-6">
          <h4 className="mb-4 pr-12 text-lg font-semibold text-gray-800 dark:text-white/90">
            {KIND_LABELS[composeKind]}
            {subjectName && ` for ${subjectName}`}
          </h4>
          <TextArea placeholder="What's happening? (optional)" value={notes} onChange={setNotes} rows={3} />

          {composeKind === "life_in_danger" && (
            <div className="mt-4">
              {microphoneStatus === "denied" ? (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  To record, allow the microphone for this site in your browser settings.
                </p>
              ) : recorder.status === "recording" ? (
                <Button className="w-full" variant="outline" onClick={recorder.stop}>
                  Stop recording ({recorder.elapsedSeconds}s of {recorder.maxSeconds}s)
                </Button>
              ) : (
                <Button className="w-full" variant="outline" onClick={recorder.start}>
                  {recorder.audioBlob ? "Record again" : "Record what's happening"}
                </Button>
              )}
              {recorder.error && (
                <p role="alert" className="mt-2 text-sm text-error-600 dark:text-error-400">
                  {recorder.error}
                </p>
              )}
              {recordingUrl && <audio className="mt-3 w-full" controls src={recordingUrl} />}
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                Recordings are saved to your account, not sent to your contacts.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={() => sendAlert(composeKind, notes.trim())}
            className="mt-5 min-h-14 w-full rounded-xl bg-error-600 text-base font-bold text-white transition hover:bg-error-700"
          >
            Send SOS now
          </button>
          <p className="mt-2 text-center text-xs text-gray-500 dark:text-gray-400">Your location is added automatically.</p>
        </Modal>
      )}

      {active && (
        <SosSheet
          kind={active.kind}
          subjectName={subjectName}
          stage={active.stage}
          retrying={retrying}
          onCancel={closeSheet}
          onSendNow={() => sendAlert(active.kind, "")}
          onRetryEmail={retryEmails}
          onSafe={() =>
            markSafe(active.stage.step === "done" ? active.stage.result.alertId : null, active.kind)
          }
          onClose={closeSheet}
        />
      )}

      {safeTargets && profile && (
        <SafeModal
          name={fullNameOf(profile) || "Your contact"}
          contacts={data?.contacts ?? []}
          emailTargets={safeTargets}
          onClose={() => setSafeTargets(null)}
        />
      )}
    </div>
  );
}
