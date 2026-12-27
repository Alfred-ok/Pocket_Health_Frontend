import { Link } from "react-router";
import { HEALTH_INFO_LINK } from "../../../config/profileInfoTabs";
import { selectOwnProfile, useProfileCompletion } from "../../../store/profileCompletionStore";

/** Notification shown until the user's own essential health info is filled in; it clears itself once saved. */
export default function HealthInfoReminder({ onOpen }: { onOpen?: () => void }) {
  const { missing } = useProfileCompletion();
  const item = missing.find((m) => m.key === "healthInfo");
  if (!item) return null;

  return (
    <Link
      to={HEALTH_INFO_LINK}
      onClick={() => {
        selectOwnProfile();
        onOpen?.();
      }}
      className="flex flex-col gap-1 rounded-lg border border-warning-200 bg-warning-50 px-4.5 py-3 hover:bg-warning-100 dark:border-warning-800 dark:bg-warning-900/20 dark:hover:bg-warning-900/30"
    >
      <span className="text-sm font-medium text-gray-800 dark:text-white/90">Fill in your health info</span>
      <span className="text-theme-sm text-gray-500 dark:text-gray-400">
        Providers and emergency responders rely on it. Still missing: {item.fields?.join(", ")}.
      </span>
    </Link>
  );
}
