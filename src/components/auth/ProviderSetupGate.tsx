import { useEffect, useState } from "react";
import { useAuthStore } from "../../store/authStore";
import providersApi, { isProviderMissingError } from "../../api/providersApi";
import Button from "../ui/button/Button";
import ProviderDetailsFields, {
  clearProviderKindHint,
  emptyDetailsFor,
  readProviderKindHint,
  toProviderBody,
} from "./ProviderDetailsFields";

type GateState = "checking" | "ready" | "missing";

/**
 * Provider accounts are only visible to patients (and can only receive appointments,
 * consultations and messages) once they have a Provider record. Sign-up only asks whether
 * they are a practitioner or a facility, so the rest is completed here; it stays editable
 * afterwards from the Profile page (ProviderInfoCard).
 */
export default function ProviderSetupGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuthStore();
  const isProvider = user?.userCategory === "provider";
  const [state, setState] = useState<GateState>(isProvider ? "checking" : "ready");
  const [details, setDetails] = useState(() => emptyDetailsFor(readProviderKindHint() ?? "practitioner"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isProvider || !user) {
      setState("ready");
      return;
    }
    let cancelled = false;
    setState("checking");
    providersApi
      .getByUserId(user.userId)
      .then(() => !cancelled && setState("ready"))
      // Only block on a confirmed "no record"; other failures (network, server) shouldn't lock the app
      .catch((err) => !cancelled && setState(isProviderMissingError(err) ? "missing" : "ready"));
    return () => {
      cancelled = true;
    };
  }, [isProvider, user?.userId]);

  if (state === "ready") return <>{children}</>;
  if (state === "checking") {
    return <p className="text-sm text-gray-500 dark:text-gray-400">Loading your provider account…</p>;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError("");
    setSaving(true);
    try {
      await providersApi.create(toProviderBody(user.userId, details));
      clearProviderKindHint();
      setState("ready");
    } catch (err) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg || "Could not save your provider details. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03] sm:p-8">
      <h2 className="mb-1 text-lg font-semibold text-gray-800 dark:text-white/90">Complete your profile</h2>
      <p className="mb-6 text-sm text-gray-500 dark:text-gray-400">
        Patients can't find you, book appointments or start consultations with you until these details are saved.
        You can change them later from your Profile.
      </p>
      {error && (
        <div className="mb-4 rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-800 dark:bg-error-900/20 dark:text-error-400">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-6">
        <ProviderDetailsFields value={details} onChange={setDetails} />
        <Button className="w-full" size="sm" disabled={saving || !details.providerName.trim()}>
          {saving ? "Saving..." : "Save and continue"}
        </Button>
      </form>
    </div>
  );
}
