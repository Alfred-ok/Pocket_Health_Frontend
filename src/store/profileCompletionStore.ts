import { create } from "zustand";
import { useEffect } from "react";
import { useLocation } from "react-router";
import providersApi, { isProviderMissingError } from "../api/providersApi";
import nextOfKinApi from "../api/nextOfKinApi";
import { useAuthStore } from "./authStore";
import { useProfilesStore } from "./profilesStore";
import type { Profile, Provider } from "../types/pocketHealth";

export type CompletionKey = "personal" | "nextOfKin" | "provider";

export interface MissingItem {
  key: CompletionKey;
  label: string;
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
  nextOfKinCount: number | null; // null = not checked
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
  nextOfKinCount: null,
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

    let nextOfKinCount: number | null = null;
    if (role === "patient") {
      nextOfKinCount = primary
        ? await nextOfKinApi.getByProfile(primary.profileId).then((k) => k.length).catch(() => null)
        : 0;
    }

    set({ provider, nextOfKinCount, checkedUserId: userId });
  },

  reset: () => set({ provider: null, nextOfKinCount: null, checkedUserId: null }),
}));

const count = (values: unknown[]) => values.filter((v) => (typeof v === "string" ? !!v.trim() : v != null)).length;

const personalFields = (p: Profile | null) => [p?.surname, p?.phone1, p?.dateOfBirth, p?.gender];
const providerFields = (p: Provider | null) => [p?.specialty, p?.location, p?.region, p?.rates];

const personalComplete = (p: Profile | null) => count(personalFields(p)) === 4;
const providerComplete = (p: Provider | null) => count(providerFields(p)) === 4;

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
  const { provider, nextOfKinCount, checkedUserId } = useProfileCompletionStore();

  const role = user?.userCategory ?? "patient";
  const ready = !!user && role !== "admin" && checkedUserId === user.userId && loadedUserId === user.userId;
  if (!ready) return { missing: [], steps: [], percent: 0, ready: false };

  const primary = profiles.find((p) => p.isPrimary) ?? profiles[0] ?? null;
  const missing: MissingItem[] = [];
  if (!personalComplete(primary)) {
    missing.push({ key: "personal", label: "Personal details (name, phone, date of birth, gender)" });
  }
  if (role === "patient" && nextOfKinCount === 0) {
    missing.push({ key: "nextOfKin", label: "A next of kin for emergencies" });
  }
  if (role === "provider" && !providerComplete(provider)) {
    missing.push({ key: "provider", label: "Practice / facility details (specialty, location, region, rate)" });
  }

  const steps: CompletionStep[] = [];
  if (role === "provider") {
    steps.push({ key: "provider", title: "Practice / facility details", done: providerComplete(provider), filled: count(providerFields(provider)), total: 4 });
  }
  steps.push({ key: "personal", title: "Personal information", done: personalComplete(primary), filled: count(personalFields(primary)), total: 4 });
  if (role === "patient") {
    steps.push({ key: "nextOfKin", title: "Next of kin", done: nextOfKinCount !== 0, filled: nextOfKinCount === 0 ? 0 : 1, total: 1 });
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
