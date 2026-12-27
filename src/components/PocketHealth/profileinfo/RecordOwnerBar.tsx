import { useActiveProfile } from "../../../hooks/useActiveProfile";
import type { Profile } from "../../../types/pocketHealth";

const nameOf = (p: Profile) => [p.otherNames, p.surname].filter(Boolean).join(" ");

/** Shows whose records are open, for accounts that also manage dependants. */
export default function RecordOwnerBar() {
  const { activeProfile, profiles, switchProfile } = useActiveProfile();

  if (!activeProfile || profiles.length < 2) return null;

  return (
    <label className="mb-5 flex flex-wrap items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
      Showing records for
      <select
        value={activeProfile.profileId}
        onChange={(e) => switchProfile(e.target.value)}
        className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
      >
        {profiles.map((p) => (
          <option key={p.profileId} value={p.profileId}>
            {nameOf(p)} ({p.isPrimary ? "You" : p.relation ?? "Dependant"})
          </option>
        ))}
      </select>
    </label>
  );
}
