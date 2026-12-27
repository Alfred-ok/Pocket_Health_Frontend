import { useNavigate } from "react-router";
import { HEALTH_INFO_LINK } from "../../config/profileInfoTabs";
import { RATES_PATH } from "../../utils/rates";
import { useAuthStore } from "../../store/authStore";
import { useMyProfile } from "../../hooks/useMyProfile";
import { selectOwnProfile, useProfileCompletion, type CompletionKey } from "../../store/profileCompletionStore";
import RoleBadge from "../common/RoleBadge";
import Badge from "../ui/badge/Badge";

/** Where each completion step lives in the profile section; health info and rates have their own pages. */
export const SECTION_IDS: Record<Exclude<CompletionKey, "healthInfo" | "rates">, string> = {
  personal: "personal-info",
  payee: "payee-details",
  provider: "provider-details",
  nextOfKin: "next-of-kin",
};

const initialsOf = (name: string) =>
  name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

function ProgressRing({ percent }: { percent: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const complete = percent >= 100;
  return (
    <div className="relative h-20 w-20 shrink-0">
      <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90">
        <circle cx="40" cy="40" r={r} strokeWidth="7" className="fill-none stroke-gray-100 dark:stroke-gray-800" />
        <circle
          cx="40"
          cy="40"
          r={r}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - percent / 100)}
          className={`fill-none transition-[stroke-dashoffset] duration-700 ${complete ? "stroke-success-500" : "stroke-brand-500"}`}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-lg font-semibold text-gray-800 dark:text-white/90">
        {percent}%
      </span>
    </div>
  );
}

const scrollTo = (key: keyof typeof SECTION_IDS) =>
  document.getElementById(SECTION_IDS[key])?.scrollIntoView({ behavior: "smooth", block: "start" });

export default function UserMetaCard() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { profile } = useMyProfile();
  const { steps, percent, ready } = useProfileCompletion();

  const openStep = (key: CompletionKey) => {
    if (key === "rates") return navigate(RATES_PATH);
    if (key !== "healthInfo") return scrollTo(key);
    selectOwnProfile();
    navigate(HEALTH_INFO_LINK);
  };

  const fullName = profile ? [profile.otherNames, profile.surname].filter(Boolean).join(" ") : "";
  const location = profile ? [profile.residence, profile.region].filter(Boolean).join(", ") : "";
  const displayName = fullName || user?.email || "Your profile";
  const complete = ready && percent >= 100;

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
      {/* Cover */}
      <div className="h-24 bg-gradient-to-r from-brand-500 via-indigo-500 to-blue-light-500 sm:h-28" />

      <div className="flex flex-col gap-6 px-5 pb-6 lg:flex-row lg:items-end lg:justify-between lg:px-6">
        {/* Identity */}
        <div className="-mt-10 flex flex-col items-center gap-4 text-center sm:flex-row sm:items-end sm:text-left">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-white bg-brand-100 text-2xl font-semibold text-brand-700 shadow-theme-sm dark:border-gray-900 dark:bg-brand-900/40 dark:text-brand-300">
            {initialsOf(fullName || user?.email || "")}
          </div>
          <div className="pb-1">
            <h3 className="text-xl font-semibold text-gray-800 dark:text-white/90">{displayName}</h3>
            {fullName && user?.email && <p className="text-sm text-gray-500 dark:text-gray-400">{user.email}</p>}
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <RoleBadge role={user?.userCategory ?? "patient"} size="sm" />
              {user?.status && (
                <Badge color={user.status === "active" ? "success" : "light"} size="sm">
                  {user.status}
                </Badge>
              )}
              {location && <span className="text-sm text-gray-500 dark:text-gray-400">📍 {location}</span>}
            </div>
          </div>
        </div>

        {/* Completion */}
        {ready && steps.length > 0 && (
          <div className="flex items-center gap-4 rounded-2xl border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-white/[0.02] lg:min-w-[340px]">
            <ProgressRing percent={percent} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
                {complete ? "Profile complete 🎉" : "Complete your profile"}
              </p>
              <ul className="mt-2 space-y-1.5">
                {steps.map((s) => (
                  <li key={s.key}>
                    <button
                      onClick={() => openStep(s.key)}
                      className="group flex w-full items-center gap-2 text-left text-sm"
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                          s.done
                            ? "bg-success-500 text-white"
                            : "border-2 border-gray-300 text-transparent dark:border-gray-600"
                        }`}
                      >
                        ✓
                      </span>
                      <span
                        className={
                          s.done
                            ? "text-gray-500 line-through decoration-gray-300 dark:text-gray-400"
                            : "text-gray-700 group-hover:text-brand-600 dark:text-gray-300"
                        }
                      >
                        {s.title}
                      </span>
                      {!s.done && s.total > 1 && (
                        <span className="ml-auto text-xs text-gray-400">
                          {s.filled}/{s.total}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
