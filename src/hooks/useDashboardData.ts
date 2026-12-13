import { useEffect, useState } from "react";
import { useAuthStore } from "../store/authStore";
import { useActiveProfile } from "./useActiveProfile";
import { useMyProvider } from "./useMyProvider";
import appointmentsApi from "../api/appointmentsApi";
import consultationsApi from "../api/consultationsApi";
import walletApi from "../api/walletApi";
import healthInfoApi from "../api/healthInfoApi";
import insuranceApi from "../api/insuranceApi";
import documentsApi from "../api/documentsApi";
import providersApi from "../api/providersApi";
import reviewsApi, { type ProviderRating } from "../api/reviewsApi";
import { mergeVisits, type VisitEntry } from "../utils/visits";
import type { Document, HealthInfo, Insurance, Profile, Provider, Wallet } from "../types/pocketHealth";

export type DashboardRole = "patient" | "provider" | "admin";

export interface DashboardData {
  role: DashboardRole;
  loading: boolean;
  profile: Profile | null;
  provider: Provider | null;
  visits: VisitEntry[];
  wallet: Wallet | null;
  healthInfo: HealthInfo | null;
  insurance: Insurance[];
  documents: Document[];
  rating: ProviderRating | null;
  providerCount: number | null;
  /** Sources that failed to load; the dashboard still shows everything else. */
  failed: string[];
}

const settle = async <T,>(name: string, p: Promise<T> | null, failed: string[]): Promise<T | null> => {
  if (!p) return null;
  try {
    return await p;
  } catch {
    failed.push(name);
    return null;
  }
};

/** Loads everything the dashboard summarises for the logged-in role, in parallel. */
export function useDashboardData(): DashboardData {
  const { user } = useAuthStore();
  const role: DashboardRole = user?.userCategory === "provider" ? "provider" : user?.userCategory === "admin" ? "admin" : "patient";
  const { activeProfile: profile } = useActiveProfile();
  const { provider, loading: providerLoading } = useMyProvider();

  const [state, setState] = useState<Omit<DashboardData, "role" | "profile" | "provider">>({
    loading: true,
    visits: [],
    wallet: null,
    healthInfo: null,
    insurance: [],
    documents: [],
    rating: null,
    providerCount: null,
    failed: [],
  });

  const profileId = profile?.profileId ?? null;
  const providerId = provider?.providerId ?? null;

  useEffect(() => {
    if (!user) return;
    if (role === "patient" && !profileId) {
      // No profile yet: nothing personal to load, but don't spin forever.
      setState((s) => ({ ...s, loading: false }));
      return;
    }
    if (role === "provider" && (providerLoading || !providerId)) {
      if (!providerLoading) setState((s) => ({ ...s, loading: false }));
      return;
    }

    let cancelled = false;
    setState((s) => ({ ...s, loading: true }));
    const failed: string[] = [];

    const appts =
      role === "admin"
        ? appointmentsApi.getAll()
        : role === "provider"
          ? appointmentsApi.getByProvider(providerId!)
          : appointmentsApi.getByProfile(profileId!);
    const consults =
      role === "admin"
        ? consultationsApi.getAll()
        : role === "provider"
          ? consultationsApi.getByProvider(providerId!)
          : consultationsApi.getByProfile(profileId!);

    Promise.all([
      settle("appointments", appts, failed),
      settle("consultations", consults, failed),
      settle("wallet", role !== "admin" ? walletApi.getByUser(user.userId) : null, failed),
      settle("health info", role === "patient" ? healthInfoApi.getByProfile(profileId!) : null, failed),
      settle("insurance", role === "patient" ? insuranceApi.getByProfile(profileId!) : null, failed),
      settle("documents", role === "patient" ? documentsApi.getByProfile(profileId!) : null, failed),
      settle("rating", role === "provider" ? reviewsApi.getRating(providerId!) : null, failed),
      settle("providers", role === "admin" ? providersApi.search({}) : null, failed),
    ]).then(([a, c, wallet, healthInfo, insurance, documents, rating, providers]) => {
      if (cancelled) return;
      setState({
        loading: false,
        visits: mergeVisits(a ?? [], c ?? []),
        wallet,
        healthInfo,
        insurance: insurance ?? [],
        documents: documents ?? [],
        rating,
        providerCount: providers ? providers.length : null,
        // A missing wallet / health record is normal for new accounts, so don't flag it.
        failed: failed.filter((f) => f !== "wallet" && f !== "health info"),
      });
    });

    return () => {
      cancelled = true;
    };
  }, [user, role, profileId, providerId, providerLoading]);

  return { role, profile, provider, ...state };
}
