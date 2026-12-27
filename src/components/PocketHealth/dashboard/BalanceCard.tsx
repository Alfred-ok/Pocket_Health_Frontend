import { Link } from "react-router";
import type { DashboardData } from "../../../hooks/useDashboardData";
import { ShootingStarIcon } from "../../../icons";
import { WalletIcon } from "./icons";
import { kes } from "./format";

/**
 * Bottom-right card: wallet balance and insurance cover for patients,
 * rating summary for providers. Hidden for admins.
 */
export default function BalanceCard({ data }: { data: DashboardData }) {
  const { role, wallet, insurance, rating, loading } = data;

  if (role === "admin") return null;

  if (role === "provider") {
    const avg = rating && rating.totalReviews > 0 ? rating.averageRating : null;
    return (
      <Link
        to="/reviews"
        className="flex items-center justify-between rounded-2xl border border-gray-200 bg-white p-5 transition hover:shadow-theme-md dark:border-gray-800 dark:bg-white/[0.03]"
      >
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-full bg-warning-50 text-warning-500 dark:bg-warning-500/15">
            <ShootingStarIcon className="size-5" />
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">Patient rating</p>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
              {rating?.totalReviews ? `${rating.totalReviews} review${rating.totalReviews === 1 ? "" : "s"}` : "No reviews yet"}
            </p>
          </div>
        </div>
        <p className="text-lg font-semibold text-gray-800 dark:text-white/90">{avg != null ? `${avg.toFixed(1)} ★` : "—"}</p>
      </Link>
    );
  }

  const cover = insurance[0];
  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
      <Link to="/wallet" className="flex items-center justify-between p-5 transition hover:bg-gray-50 dark:hover:bg-white/[0.02]">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-500/15">
            <WalletIcon className="size-5" />
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">Wallet balance</p>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{wallet ? "Tap to top up" : "Set up your wallet"}</p>
          </div>
        </div>
        {loading ? (
          <span className="h-6 w-20 animate-pulse rounded bg-gray-100 dark:bg-gray-800" />
        ) : (
          <p className="text-lg font-semibold text-gray-800 dark:text-white/90">{wallet ? kes(wallet.balanceKes) : "—"}</p>
        )}
      </Link>
      <Link
        to="/profile-info?tab=insurance"
        className="flex items-center justify-between border-t border-gray-100 px-5 py-3 text-sm transition hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/[0.02]"
      >
        <span className="text-gray-500 dark:text-gray-400">Insurance</span>
        {cover ? (
          <span className="truncate pl-3 font-medium text-gray-800 dark:text-white/90">
            {cover.insurerName}
            {cover.policyNumber ? <span className="ml-1 text-xs text-gray-400">· {cover.policyNumber}</span> : null}
            {insurance.length > 1 && <span className="ml-1 text-xs text-gray-400">+{insurance.length - 1}</span>}
          </span>
        ) : (
          <span className="font-medium text-brand-500">Add cover →</span>
        )}
      </Link>
    </div>
  );
}
