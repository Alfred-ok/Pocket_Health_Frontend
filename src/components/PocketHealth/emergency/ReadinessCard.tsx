import { Link } from "react-router";
import type { EmergencyContact, HealthInfo } from "../../../types/pocketHealth";
import type { PermissionStatusValue } from "../../../hooks/usePermissionStatus";
import { EMERGENCY_CONTACTS_LINK } from "../../../config/emergencyTabs";
import { HEALTH_INFO_LINK } from "../../../config/profileInfoTabs";
import { isEmailJsConfigured } from "../../../utils/emailjs";
import { getEmailTargets } from "../../../utils/emergencyContacts";

interface ReadinessCardProps {
  contacts: EmergencyContact[];
  contactsFailed: boolean;
  healthInfo: HealthInfo | null;
  healthInfoFailed: boolean;
  locationStatus: PermissionStatusValue;
  onAllowLocation: () => void;
  onRetry: () => void;
}

const action = "shrink-0 text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400";

/** Shows, before anything goes wrong, what would stop an SOS from working and how to fix it. */
export default function ReadinessCard({
  contacts,
  contactsFailed,
  healthInfo,
  healthInfoFailed,
  locationStatus,
  onAllowLocation,
  onRetry,
}: ReadinessCardProps) {
  const target = getEmailTargets(contacts, "health")[0];
  const todo: { text: string; fix: React.ReactNode }[] = [];
  const retry = (
    <button type="button" onClick={onRetry} className={action}>
      Try again
    </button>
  );
  const contactsLink = (label: string) => (
    <Link to={EMERGENCY_CONTACTS_LINK} className={action}>
      {label}
    </Link>
  );

  if (contactsFailed) todo.push({ text: "We couldn't load your emergency contacts.", fix: retry });
  else if (contacts.length === 0)
    todo.push({ text: "No emergency contact yet, so an SOS has nobody to reach.", fix: contactsLink("Add contact") });
  else if (isEmailJsConfigured && !target)
    todo.push({
      text: "None of your contacts has an email, so the SOS can't be sent automatically.",
      fix: contactsLink("Add email"),
    });

  if (locationStatus === "denied")
    todo.push({ text: "Location is blocked. Allow it for this site in your browser settings.", fix: null });
  else if (locationStatus !== "granted")
    todo.push({
      text: "Allow location so people can find you.",
      fix: (
        <button type="button" onClick={onAllowLocation} className={action}>
          Allow
        </button>
      ),
    });

  if (healthInfoFailed) todo.push({ text: "We couldn't load your health info.", fix: retry });
  else if (!healthInfo?.bloodGroup?.trim() || !healthInfo?.allergies?.trim())
    todo.push({
      text: "Blood group or allergies are missing from your SOS message.",
      fix: (
        <Link to={HEALTH_INFO_LINK} className={action}>
          Add
        </Link>
      ),
    });

  if (todo.length === 0)
    return (
      <p className="rounded-xl bg-success-50 px-4 py-3 text-sm text-success-700 dark:bg-success-500/10 dark:text-success-400">
        <span className="font-semibold">Your SOS is ready.</span>{" "}
        {target && isEmailJsConfigured
          ? `A health emergency is emailed to ${target.name} with your location and health info.`
          : "You'll send the message to your contacts by WhatsApp or SMS."}
      </p>
    );

  return (
    <section className="rounded-2xl border border-warning-300 bg-warning-50 p-4 dark:border-warning-800 dark:bg-warning-500/10">
      <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">Get your SOS ready</h3>
      <ul className="mt-2 divide-y divide-warning-200 dark:divide-warning-500/20">
        {todo.map(({ text, fix }) => (
          <li key={text} className="flex items-center justify-between gap-4 py-2.5 text-sm text-gray-700 dark:text-gray-300">
            <span>{text}</span>
            {fix}
          </li>
        ))}
      </ul>
    </section>
  );
}
