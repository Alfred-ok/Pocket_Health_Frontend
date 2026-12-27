import { create } from "zustand";
import { useEffect } from "react";
import { useLocation } from "react-router";
import providersApi, { isProviderMissingError } from "../api/providersApi";
import payeeApi from "../api/payeeApi";
import nextOfKinApi from "../api/nextOfKinApi";
import healthInfoApi, { isHealthInfoMissingError } from "../api/healthInfoApi";
import { useActiveProfileStore } from "./activeProfileStore";
import { useAuthStore } from "./authStore";
import { useProfilesStore } from "./profilesStore";
import type { HealthInfo, Profile, Provider } from "../types/pocketHealth";

export type CompletionKey = "personal" | "nextOfKin" | "healthInfo" | "provider" | "rates" | "payee";

export interface MissingItem {
  key: CompletionKey;
  label: string;
  /** The individual blank fields, where the prompt names them. */
  fields?: string[];
}

export interface CompletionStep {
  key: CompletionKey;
  title: string;
  done: boolean;
  /** Fields filled / fields expected, for the progress ring. */
  filled: number;
  total: number;
}

interface CompletionState {
  provider: Provider | null;
  hasPayee: boolean | null; // null = not known
  nextOfKinCount: number | null; // null = not checked
  healthInfo: HealthInfo | null | undefined; // null = none saved, undefined = not known
  checkedUserId: string | null;
  refresh: (userId: string, role: string) => Promise<void>;
  reset: () => void;
}

/**
 * Tracks what a user still has to fill in on their Profile. Re-checked on every page change
 * (see useProfileCompletionRefresh), so saving on the Profile page clears the prompts elsewhere.
 */
export const useProfileCompletionStore = create<CompletionState>((set) => ({
  provider: null,
  hasPayee: null,
  nextOfKinCount: null,
  healthInfo: undefined,
  checkedUserId: null,

  refresh: async (userId, role) => {
    const profilesStore = useProfilesStore.getState();
    await profilesStore.fetchProfiles(userId);
    const { profiles } = useProfilesStore.getState();
    const primary = profiles.find((p) => p.isPrimary) ?? profiles[0] ?? null;

    let provider: Provider | null = null;
    if (role === "provider") {
      provider = await providersApi.getByUserId(userId).catch((err) => {
        if (isProviderMissingError(err)) return null;
        throw err;
      });
    }

    const hasPayee = provider ? await payeeApi.get(provider.providerId).then((p) => !!p).catch(() => null) : null;

    let nextOfKinCount: number | null = null;
    let healthInfo: HealthInfo | null | undefined = undefined;
    if (role === "patient") {
      [nextOfKinCount, healthInfo] = primary
        ? await Promise.all([
            nextOfKinApi.getByProfile(primary.profileId).then((k) => k.length).catch(() => null),
            // Only "none saved" counts as missing; a failed request must not trigger a reminder.
            healthInfoApi.getByProfile(primary.profileId).catch((err) => (isHealthInfoMissingError(err) ? null : undefined)),
          ])
        : [0, null];
    }

    set({ provider, hasPayee, nextOfKinCount, healthInfo, checkedUserId: userId });
  },

  reset: () => set({ provider: null, hasPayee: null, nextOfKinCount: null, healthInfo: undefined, checkedUserId: null }),
}));

const count = (values: unknown[]) => values.filter((v) => (typeof v === "string" ? !!v.trim() : v != null)).length;

const personalFields = (p: Profile | null) => [p?.surname, p?.phone1, p?.dateOfBirth, p?.gender];
/** Provider accounts only need someone to contact, not their date of birth or gender. */
const administratorFields = (p: Profile | null) => [p?.surname, p?.phone1];
const providerFields = (p: Provider | null) => [p?.specialty, p?.location, p?.region];

/** What a provider or responder needs first. "None" is a valid answer; blank is not. */
const HEALTH_ESSENTIALS: { key: "bloodGroup" | "allergies" | "chronicConditions" | "longTermMeds"; label: string }[] = [
  { key: "bloodGroup", label: "blood group" },
  { key: "allergies", label: "allergies" },
  { key: "chronicConditions", label: "chronic conditions" },
  { key: "longTermMeds", label: "long-term medications" },
];
const blankHealthFields = (h: HealthInfo | null) => HEALTH_ESSENTIALS.filter((f) => !h?.[f.key]?.trim()).map((f) => f.label);

const providerComplete = (p: Provider | null) => count(providerFields(p)) === 3;

/** Makes the user's own profile the active one, so a reminder about them never opens a dependant's records. */
export function selectOwnProfile() {
  const { profiles } = useProfilesStore.getState();
  const primary = profiles.find((p) => p.isPrimary) ?? profiles[0];
  if (primary) useActiveProfileStore.getState().setActiveProfileId(primary.profileId);
}

/** Asks for a fresh completion check, e.g. after saving something on the Profile page. */
export function refreshProfileCompletion() {
  const user = useAuthStore.getState().user;
  if (!user?.userId || user.userCategory === "admin") return;
  useProfileCompletionStore.getState().refresh(user.userId, user.userCategory).catch(() => undefined);
}

/** Lists what is still missing from the logged-in user's profile (empty when complete or not yet known). */
export function useProfileCompletion(): { missing: MissingItem[]; steps: CompletionStep[]; percent: number; ready: boolean } {
  const { user } = useAuthStore();
  const { profiles, loadedUserId } = useProfilesStore();
  const { provider, hasPayee, nextOfKinCount, healthInfo, checkedUserId } = useProfileCompletionStore();

  const role = user?.userCategory ?? "patient";
  const ready = !!user && role !== "admin" && checkedUserId === user.userId && loadedUserId === user.userId;
  if (!ready) return { missing: [], steps: [], percent: 0, ready: false };

  const primary = profiles.find((p) => p.isPrimary) ?? profiles[0] ?? null;
  const missing: MissingItem[] = [];
  const person = role === "provider" ? administratorFields(primary) : personalFields(primary);
  const personDone = count(person) === person.length;
  if (!personDone) {
    missing.push({
      key: "personal",
      label: role === "provider" ? "Administrator details (name, phone)" : "Personal details (name, phone, date of birth, gender)",
    });
  }
  if (role === "provider" && hasPayee === false) {
    missing.push({ key: "payee", label: "Payee details (bank account)" });
  }
  if (role === "patient" && nextOfKinCount === 0) {
    missing.push({ key: "nextOfKin", label: "A next of kin for emergencies" });
  }
  if (role === "provider" && !providerComplete(provider)) {
    missing.push({ key: "provider", label: "Practice / facility details (specialty, location, region)" });
  }
  // Any one rate will do: not every provider offers every kind of visit.
  const hasRates = provider?.rates != null;
  if (role === "provider" && !hasRates) {
    missing.push({ key: "rates", label: "Rates for your visits" });
  }

  const healthBlank = role === "patient" && healthInfo !== undefined ? blankHealthFields(healthInfo) : [];
  if (healthBlank.length > 0) {
    missing.push({ key: "healthInfo", label: `Health info (${healthBlank.join(", ")})`, fields: healthBlank });
  }

  const steps: CompletionStep[] = [];
  if (role === "provider") {
    steps.push({ key: "provider", title: "Practice / facility details", done: providerComplete(provider), filled: count(providerFields(provider)), total: 3 });
    steps.push({ key: "rates", title: "Rates", done: hasRates, filled: hasRates ? 1 : 0, total: 1 });
  }
  steps.push({
    key: "personal",
    title: role === "provider" ? "Administrator information" : "Personal information",
    done: personDone,
    filled: count(person),
    total: person.length,
  });
  if (role === "provider" && hasPayee !== null) {
    steps.push({ key: "payee", title: "Payee & bank account", done: hasPayee, filled: hasPayee ? 1 : 0, total: 1 });
  }
  if (role === "patient") {
    steps.push({ key: "nextOfKin", title: "Next of kin", done: nextOfKinCount !== 0, filled: nextOfKinCount === 0 ? 0 : 1, total: 1 });
  }
  if (role === "patient" && healthInfo !== undefined) {
    const total = HEALTH_ESSENTIALS.length;
    steps.push({ key: "healthInfo", title: "Health info", done: healthBlank.length === 0, filled: total - healthBlank.length, total });
  }
  const filled = steps.reduce((n, s) => n + s.filled, 0);
  const total = steps.reduce((n, s) => n + s.total, 0);
  const percent = total ? Math.round((filled / total) * 100) : 100;

  return { missing, steps, percent, ready };
}

/** Mount once (AppLayout): re-checks completion whenever the user moves to another page. */
export function useProfileCompletionRefresh() {
  const { user } = useAuthStore();
  const { pathname } = useLocation();
  const refresh = useProfileCompletionStore((s) => s.refresh);

  useEffect(() => {
    if (!user?.userId || user.userCategory === "admin") return;
    refresh(user.userId, user.userCategory).catch(() => undefined);
  }, [user?.userId, user?.userCategory, pathname, refresh]);
}
