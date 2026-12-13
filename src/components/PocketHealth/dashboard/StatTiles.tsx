import { Link } from "react-router";
import type { DashboardData } from "../../../hooks/useDashboardData";
import { CalenderIcon, CheckCircleIcon, FileIcon, UserCircleIcon } from "../../../icons";
import { HeartPulseIcon, WalletIcon } from "./icons";
import { kes, sameDay } from "./format";

interface Tile {
  label: string;
  value: string;
  hint?: string;
  to: string;
  icon: React.FC<{ className?: string }>;
  iconBg: string;
}

/** Headline numbers for the logged-in role, each linking to where the detail lives. */
export default function StatTiles({ data }: { data: DashboardData }) {
  const { role, visits, wallet, documents, loading } = data;
  const now = new Date();
  const thisMonth = (d: Date | null) => !!d && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();

  const upcoming = visits.filter((v) => v.phase === "upcoming");
  const completed = visits.filter((v) => v.phase === "completed");
  const completedThisMonth = completed.filter((v) => thisMonth(v.when));

  let tiles: Tile[];
  if (role === "provider") {
    const today = visits.filter((v) => v.phase !== "cancelled" && v.when && sameDay(v.when, now));
    const earnings = completed
      .filter((v) => v.kind === "virtual" && thisMonth(v.when))
      .reduce((sum, v) => sum + Number(v.amount ?? 0), 0);
    tiles = [
      { label: "Today's visits", value: String(today.length), hint: "In-person & virtual", to: "/schedule", icon: CalenderIcon, iconBg: "bg-blue-light-50 text-blue-light-500 dark:bg-blue-light-500/15" },
      { label: "Upcoming", value: String(upcoming.length), hint: `${upcoming.filter((v) => v.visitType === "review").length} reviews`, to: "/consultations", icon: HeartPulseIcon, iconBg: "bg-warning-50 text-warning-600 dark:bg-warning-500/15" },
      { label: "Completed this month", value: String(completedThisMonth.length), hint: `${completed.length} all time`, to: "/consultations", icon: CheckCircleIcon, iconBg: "bg-success-50 text-success-600 dark:bg-success-500/15" },
      { label: "Virtual earnings", value: kes(earnings), hint: "This month", to: "/earnings", icon: WalletIcon, iconBg: "bg-brand-50 text-brand-500 dark:bg-brand-500/15" },
    ];
  } else if (role === "admin") {
    tiles = [
      { label: "Providers", value: String(data.providerCount ?? 0), hint: "Listed in the directory", to: "/providers", icon: UserCircleIcon, iconBg: "bg-brand-50 text-brand-500 dark:bg-brand-500/15" },
      { label: "In-person visits", value: String(visits.filter((v) => v.kind === "appointment").length), hint: "All time", to: "/appointments", icon: CalenderIcon, iconBg: "bg-blue-light-50 text-blue-light-500 dark:bg-blue-light-500/15" },
      { label: "Virtual consultations", value: String(visits.filter((v) => v.kind === "virtual").length), hint: "All time", to: "/consultations", icon: HeartPulseIcon, iconBg: "bg-success-50 text-success-600 dark:bg-success-500/15" },
      { label: "Upcoming", value: String(upcoming.length), hint: `${completedThisMonth.length} completed this month`, to: "/consultations", icon: CheckCircleIcon, iconBg: "bg-warning-50 text-warning-600 dark:bg-warning-500/15" },
    ];
  } else {
    tiles = [
      { label: "Upcoming visits", value: String(upcoming.length), hint: upcoming.length ? "Tap to view" : "Nothing booked", to: "/consultations", icon: CalenderIcon, iconBg: "bg-blue-light-50 text-blue-light-500 dark:bg-blue-light-500/15" },
      { label: "Completed visits", value: String(completed.length), hint: `${completedThisMonth.length} this month`, to: "/consultations", icon: CheckCircleIcon, iconBg: "bg-success-50 text-success-600 dark:bg-success-500/15" },
      { label: "Wallet balance", value: wallet ? kes(wallet.balanceKes) : "—", hint: wallet ? "Top up any time" : "Set up your wallet", to: "/wallet", icon: WalletIcon, iconBg: "bg-brand-50 text-brand-500 dark:bg-brand-500/15" },
      { label: "Documents", value: String(documents.length), hint: "Reports, results & prescriptions", to: "/documents", icon: FileIcon, iconBg: "bg-warning-50 text-warning-600 dark:bg-warning-500/15" },
    ];
  }

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {tiles.map(({ icon: Icon, label, value, hint, to, iconBg }) => (
        <Link
          key={label}
          to={to}
          className="group flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-theme-md dark:border-gray-800 dark:bg-white/[0.03]"
        >
          <div className={`flex size-10 shrink-0 items-center justify-center rounded-full ${iconBg}`}>
            <Icon className="size-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
            {loading ? (
              <span className="mt-1 block h-6 w-16 animate-pulse rounded bg-gray-100 dark:bg-gray-800" />
            ) : (
              <p className="truncate text-lg font-semibold text-gray-800 dark:text-white/90">{value}</p>
            )}
            {hint && <p className="truncate text-[11px] text-gray-400">{hint}</p>}
          </div>
        </Link>
      ))}
    </div>
  );
}
