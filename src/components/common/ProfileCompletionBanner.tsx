import { useState } from "react";
import { Link, useLocation } from "react-router";
import { HEALTH_INFO_LINK, PROFILE_INFO_PATH, getProfileInfoTab } from "../../config/profileInfoTabs";
import { RATES_PATH } from "../../utils/rates";
import { useAuthStore } from "../../store/authStore";
import { selectOwnProfile, useProfileCompletion, type CompletionKey } from "../../store/profileCompletionStore";

/** Why the profile matters in each module; matched against the start of the current path. */
const MODULE_MESSAGES: { path: string; patient?: string; provider?: string }[] = [
  {
    path: "/appointments",
    patient: "Providers need your name, phone and date of birth to confirm appointments.",
    provider: "Patients see your specialty, location and rates when booking appointments with you.",
  },
  {
    path: "/consultations",
    patient: "Complete your profile so providers know who they are consulting.",
    provider: "Patients choose consultations based on your specialty and rates.",
  },
  { path: "/providers", patient: "Finish your profile before booking with a provider." },
  { path: "/wallet", patient: "Your personal details are needed to top up and make payments." },
  { path: "/emergency", patient: "Add your details and a next of kin so responders can reach your family." },
  { path: "/documents", patient: "Documents are filed under your personal profile.", provider: "Documents you share carry your practice details." },
  { path: PROFILE_INFO_PATH, patient: "Your personal details support your health information and insurance cover." },
  { path: "/health-library", patient: "Your date of birth and gender help tailor health guidance to you." },
  { path: "/schedule", provider: "Patients can't judge your availability without your location and rates." },
  { path: "/medical-requests", provider: "Patients and facilities need your practice details to send you requests." },
  { path: "/reviews", provider: "Reviews show alongside your practice details." },
  { path: "/earnings", provider: "Your rates are needed to calculate earnings." },
];

/** Items filled in on a page of their own; the button goes straight there when nothing else is missing. */
const OWN_PAGE: Partial<Record<CompletionKey, { to: string; cta: string }>> = {
  healthInfo: { to: HEALTH_INFO_LINK, cta: "Add health info" },
  rates: { to: RATES_PATH, cta: "Add rates" },
};

const HOME_MESSAGE = "Complete your profile to get the most out of PocketHealth.";
const DISMISS_PREFIX = "ph.profileBannerDismissed:";

const findModule = (pathname: string) =>
  MODULE_MESSAGES.find((m) => pathname === m.path || pathname.startsWith(m.path + "/"));

/**
 * Reminds users to finish their profile on the home page and in every module (except the
 * profile itself). Dismissing hides it for that module for the rest of the session.
 */
export default function ProfileCompletionBanner() {
  const { pathname, search } = useLocation();
  const { user } = useAuthStore();
  const { missing: allMissing } = useProfileCompletion();
  const [, forceRender] = useState(0);

  const tab = pathname === PROFILE_INFO_PATH ? getProfileInfoTab(search) : null;
  const onProfile = pathname === "/profile" || tab === "profile";
  // No need to ask for something on the very page where it is filled in.
  const here: CompletionKey | null = tab === "health-info" ? "healthInfo" : pathname === RATES_PATH ? "rates" : null;
  const missing = allMissing.filter((m) => m.key !== here);
  const shortcut = missing.length === 1 ? OWN_PAGE[missing[0].key] : undefined;
  if (missing.length === 0 || onProfile || pathname === "/unauthorized") return null;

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
          to={shortcut?.to ?? "/profile"}
          onClick={shortcut ? selectOwnProfile : undefined}
          className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
        >
          {shortcut?.cta ?? "Complete profile"}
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
