import type { EmergencyAlertKind } from "../utils/emergencyMessage";

export const KIND_LABELS: Record<EmergencyAlertKind, string> = {
  health: "Health emergency",
  life_in_danger: "Life in danger",
};

export const EMERGENCY_PATH = "/emergency";

export type EmergencyTab = "sos" | "services" | "contacts" | "health";

export const EMERGENCY_TABS: { key: EmergencyTab; label: string }[] = [
  { key: "sos", label: "SOS" },
  { key: "services", label: "Emergency Numbers" },
  { key: "contacts", label: "My Contacts" },
  { key: "health", label: "Health Info" },
];

export const EMERGENCY_CONTACTS_LINK = `${EMERGENCY_PATH}?tab=contacts`;

/** Reads the open tab from the URL query; anything missing or unknown means SOS. */
export const getEmergencyTab = (search: URLSearchParams): EmergencyTab =>
  EMERGENCY_TABS.find((t) => t.key === search.get("tab"))?.key ?? "sos";
