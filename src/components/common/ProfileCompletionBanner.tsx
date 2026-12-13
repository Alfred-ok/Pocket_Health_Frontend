import { useState } from "react";
import { Link, useLocation } from "react-router";
import { useAuthStore } from "../../store/authStore";
import { useProfileCompletion } from "../../store/profileCompletionStore";

/** Why the profile matters in each module; matched against the start of the current path. */
const MODULE_MESSAGES: { path: string; patient?: string; provider?: string }[] = [
  {
    path: "/appointments",
    patient: "Providers need your name, phone and date of birth to confirm appointments.",
    provider: "Patients see your specialty, location and rate when booking appointments with you.",
  },
  {
    path: "/consultations",
    patient: "Complete your profile so providers know who they are consulting.",
    provider: "Patients choose consultations based on your specialty and rate.",
  },
  { path: "/providers", patient: "Finish your profile before booking with a provider." },
  { path: "/wallet", patient: "Your personal details are needed to top up and make payments." },
  { path: "/insurance", patient: "Insurers need your personal details to link your cover." },
  { path: "/emergency", patient: "Add your details and a next of kin so responders can reach your family." },
  { path: "/documents", patient: "Documents are filed under your personal profile.", provider: "Documents you share carry your practice details." },
  { path: "/health-info", patient: "Your date of birth and gender help tailor your health information." },
  { path: "/health-library", patient: "Your date of birth and gender help tailor health guidance to you." },
  { path: "/schedule", provider: "Patients can't judge your availability without your location and rate." },
  { path: "/medical-requests", provider: "Patients and facilities need your practice details to send you requests." },
  { path: "/reviews", provider: "Reviews show alongside your practice details." },
  { path: "/earnings", provider: "Your rate is needed to calculate earnings." },
];

const HOME_MESSAGE = "Complete your profile to get the most out of PocketHealth.";
const DISMISS_PREFIX = "ph.profileBannerDismissed:";

const findModule = (pathname: string) =>
  MODULE_MESSAGES.find((m) => pathname === m.path || pathname.startsWith(m.path + "/"));

/**
 * Reminds users to finish their profile on the home page and in every module (except the
 * Profile page itself). Dismissing hides it for that module for the rest of the session.
 */
export default function ProfileCompletionBanner() {
  const { pathname } = useLocation();
  const { user } = useAuthStore();
  const { missing } = useProfileCompletion();
  const [, forceRender] = useState(0);

  if (missing.length === 0 || pathname.startsWith("/profile") || pathname === "/unauthorized") return null;

  const role = user?.userCategory === "provider" ? "provider" : "patient";
  const module = findModule(pathname);
  const dismissKey = DISMISS_PREFIX + (module?.path ?? pathname);
  if (sessionStorage.getItem(dismissKey)) return null;

  const text = module?.[role] ?? HOME_MESSAGE;

  const dismiss = () => {
    sessionStorage.setItem(dismissKey, "1");
    forceRender((n) => n + 1);
  };

  return (
    <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-warning-200 bg-warning-50 p-4 dark:border-warning-800 dark:bg-warning-900/20 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex gap-3">
        <span className="mt-0.5 text-lg" aria-hidden>
          ⚠️
        </span>
        <div>
          <p className="text-sm font-semibold text-gray-800 dark:text-white/90">Your profile is incomplete</p>
          <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-300">{text}</p>
          <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-gray-600 dark:text-gray-400">
            {missing.map((m) => (
              <li key={m.key}>{m.label}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:pl-4">
        <Link
          to="/profile"
          className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
        >
          Complete profile
        </Link>
        <button
          onClick={dismiss}
          className="rounded-lg px-3 py-2 text-sm text-gray-500 hover:bg-white/60 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5"
        >
          Later
        </button>
      </div>
    </div>
  );
}
