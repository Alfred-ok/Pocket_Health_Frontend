import { Link } from "react-router";
import type { HealthInfo } from "../../../types/pocketHealth";
import { DropletIcon, HeartPulseIcon, LungsIcon } from "./icons";

/** Health snapshot from the patient's recorded health information. */
export default function HealthSnapshot({ healthInfo, loading }: { healthInfo: HealthInfo | null; loading: boolean }) {
  const stats = [
    {
      icon: DropletIcon,
      label: "Blood group",
      value: healthInfo?.bloodGroup,
      iconBg: "bg-error-50 text-error-600 dark:bg-error-500/15",
    },
    {
      icon: LungsIcon,
      label: "Allergies",
      value: healthInfo?.allergies,
      iconBg: "bg-success-50 text-success-600 dark:bg-success-500/15",
    },
    {
      icon: HeartPulseIcon,
      label: "Chronic conditions",
      value: healthInfo?.chronicConditions,
      iconBg: "bg-blue-light-50 text-blue-light-500 dark:bg-blue-light-500/15",
    },
  ];

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Health snapshot</h3>
        <Link to="/profile-info?tab=health-info" className="text-xs font-medium text-brand-500 hover:text-brand-600">
          {healthInfo ? "Update" : "Add health info"} →
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {stats.map(({ icon: Icon, label, value, iconBg }) => (
          <Link
            key={label}
            to="/profile-info?tab=health-info"
            className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 transition hover:shadow-theme-md dark:border-gray-800 dark:bg-white/[0.03]"
          >
            <div className={`flex size-11 shrink-0 items-center justify-center rounded-full ${iconBg}`}>
              <Icon className="size-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
              {loading ? (
                <span className="mt-1 block h-4 w-20 animate-pulse rounded bg-gray-100 dark:bg-gray-800" />
              ) : value?.trim() ? (
                <p className="truncate text-sm font-semibold text-gray-800 dark:text-white/90" title={value}>
                  {value}
                </p>
              ) : (
                <p className="text-sm font-medium text-warning-600 dark:text-warning-400">Not recorded</p>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
