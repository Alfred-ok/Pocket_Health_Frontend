import type { EmergencyContact } from "../types/pocketHealth";
import type { EmergencyAlertKind } from "./emergencyMessage";

/** Contacts in the order they're tried: lowest priority number first, ties keep their saved order. */
export function sortByPriority(contacts: EmergencyContact[]): EmergencyContact[] {
  return [...contacts].sort((a, b) => a.priority - b.priority);
}

/**
 * Who the SOS is emailed to. A health emergency goes to one person: the primary contact, or
 * the next one with an email if the primary has none. Life in danger goes to everyone.
 */
export function getEmailTargets(contacts: EmergencyContact[], kind: EmergencyAlertKind): EmergencyContact[] {
  const reachable = sortByPriority(contacts).filter((c) => c.email?.trim());
  return kind === "health" ? reachable.slice(0, 1) : reachable;
}
