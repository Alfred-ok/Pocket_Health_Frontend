import type { HealthInfo, Insurance, Profile } from "../types/pocketHealth";

export type EmergencyAlertKind = "health" | "life_in_danger";

const KIND_LABELS: Record<EmergencyAlertKind, string> = {
  health: "Health Emergency",
  life_in_danger: "Life in Danger Emergency",
};

/**
 * Whole years since a "yyyy-MM-dd" birth date, counted by calendar birthday (not 365.25-day
 * blocks, which is off by one around birthdays). Null for a missing, invalid or future date.
 */
function yearsSince(dateOfBirth: string | null | undefined): number | null {
  const match = dateOfBirth?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const today = new Date();
  let years = today.getFullYear() - year;
  if (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day)) years--;
  return years >= 0 && years < 150 ? years : null;
}

export function ageFromDob(dateOfBirth: string | null | undefined): string | null {
  const years = yearsSince(dateOfBirth);
  return years === null ? null : `${years} yrs`;
}

/**
 * "0.31234, 32.58123" -> adds a Google Maps link so recipients can open it in one tap.
 * `note` flags a stored reading, e.g. "last known location, recorded 12 min ago".
 */
function describeLocation(location: string, note?: string): string {
  if (!location) return "unavailable";
  const match = location.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  const described = match ? `${location} (https://www.google.com/maps?q=${match[1]},${match[2]})` : location;
  return note ? `${described} [${note}]` : described;
}

function line(label: string, value: string | null | undefined): string {
  return `${label}: ${value?.trim() || "not provided"}`;
}

const HEALTH_INFO_UNAVAILABLE = "could not be loaded, please ask";

const nameOf = (profile: Profile) => [profile.otherNames, profile.surname].filter(Boolean).join(" ") || "Unknown";

interface BuildEmergencyMessageParams {
  alertKind: EmergencyAlertKind;
  profile: Profile;
  /** The account holder, when they're sending the alert for a dependant. */
  sender: Profile | null;
  healthInfo: HealthInfo | null;
  /** True when health info failed to load, so the message doesn't claim there is none. */
  healthInfoUnavailable: boolean;
  insurancePolicies: Insurance[];
  notes: string;
  /** Live (or last known) coordinates; empty when none could be obtained. */
  location: string;
  /** Set when `location` is a stored reading rather than a live one. */
  locationNote?: string;
}

export interface EmergencyMessage {
  subject: string;
  body: string;
  /** A few lines for SMS: who, where, and what matters most. */
  shortText: string;
}

/**
 * Builds the automated Emergency SOS message. Field selection mirrors the
 * Emergency > Health Info panel (name, age, gender, blood group, allergies,
 * chronic conditions, long-term meds, mental health conditions, family
 * history, insurer contact — all pulled from the person's profile).
 */
export function buildEmergencyMessage({
  alertKind,
  profile,
  sender,
  healthInfo,
  healthInfoUnavailable,
  insurancePolicies,
  notes,
  location,
  locationNote,
}: BuildEmergencyMessageParams): EmergencyMessage {
  const fullName = nameOf(profile);
  const healthLine = (label: string, value: string | null | undefined) =>
    line(label, healthInfoUnavailable ? HEALTH_INFO_UNAVAILABLE : value);
  const kindLabel = KIND_LABELS[alertKind];

  const subject = `EMERGENCY ALERT: ${kindLabel} - ${fullName}`;

  const insuranceLines =
    insurancePolicies.length === 0
      ? ["Insurer: none on file"]
      : insurancePolicies.flatMap((policy) => [
          line("Insurer", policy.insurerName),
          line("Policy #", policy.policyNumber),
          line("Insurer contact", [policy.phone1, policy.phone2, policy.email].filter(Boolean).join(" / ")),
        ]);

  const sections = [
    `EMERGENCY ALERT - ${kindLabel}`,
    `Sent automatically via PocketHealth at ${new Date().toLocaleString()}`,
    "",
    "PATIENT",
    line("Name", fullName),
    line("Age", ageFromDob(profile.dateOfBirth)),
    line("Gender", profile.gender),
    line("Phone", profile.phone1),
    ...(sender ? [line("Sent by", `${nameOf(sender)} (${sender.phone1?.trim() || "no phone"})`)] : []),
    "",
    "EMERGENCY HEALTH SNAPSHOT",
    healthLine("Blood group", healthInfo?.bloodGroup),
    healthLine("Allergies", healthInfo?.allergies),
    healthLine("Chronic conditions", healthInfo?.chronicConditions),
    healthLine("Long-term medications", healthInfo?.longTermMeds),
    healthLine("Mental health conditions", healthInfo?.mentalConditions),
    healthLine("Family history", healthInfo?.familyHistory),
    "",
    "HEALTH INSURANCE",
    ...insuranceLines,
    "",
    "WHAT'S HAPPENING",
    notes || "No additional details provided.",
    "",
    "LOCATION",
    line(sender ? "Sender's current location" : "Current location", describeLocation(location, locationNote)),
    line("Residence", profile.residence),
    "",
    "This is an automated emergency message generated by PocketHealth. Please respond or call the sender directly.",
  ];

  const body = sections.join("\n");

  const danger = alertKind === "health" ? "a health emergency" : "danger";
  const shortText = [
    sender ? `HELP! ${fullName} is in ${danger}. Sent by ${nameOf(sender)}.` : `HELP! I am in ${danger}. This is ${fullName}.`,
    notes,
    `Location: ${describeLocation(location, locationNote)}`,
    alertKind === "health" && healthInfo?.allergies?.trim() ? `Allergies: ${healthInfo.allergies.trim()}` : "",
    alertKind === "health" && healthInfo?.bloodGroup?.trim() ? `Blood group: ${healthInfo.bloodGroup.trim()}` : "",
    "Please call me now.",
  ]
    .filter(Boolean)
    .join("\n");

  return { subject, body, shortText };
}
