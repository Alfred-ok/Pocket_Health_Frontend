import { Link } from "react-router";
import type { DashboardRole } from "../../../hooks/useDashboardData";
import type { Document } from "../../../types/pocketHealth";
import { personName, type VisitEntry } from "../../../utils/visits";
import { entryLabel, fmtDate } from "./format";

interface Item {
  key: string;
  icon: string;
  iconBg: string;
  title: string;
  sub: string;
  date: Date;
  to: string;
}

/** Most recent completed / cancelled visits, plus newly added documents for patients. */
export default function RecentActivity({
  visits,
  documents,
  role,
}: {
  visits: VisitEntry[];
  documents: Document[];
  role: DashboardRole;
}) {
  const visitItems: Item[] = visits
    .filter((v) => v.phase !== "upcoming" && v.when)
    .map((v) => ({
      key: v.key,
      icon: v.phase === "cancelled" ? "✕" : v.kind === "virtual" ? "💻" : "🏥",
      iconBg:
        v.phase === "cancelled"
          ? "bg-error-50 text-error-500 dark:bg-error-500/15"
          : v.kind === "virtual"
            ? "bg-success-50 dark:bg-success-500/15"
            : "bg-brand-50 dark:bg-brand-500/15",
      title: role === "provider" ? personName(v.patient) : v.provider.providerName,
      sub: `${entryLabel(v)}${v.phase === "cancelled" ? " · cancelled" : ""}`,
      date: v.when!,
      to: `/consultations?highlight=${v.consultation?.consultationId ?? v.appointment?.appointmentId}`,
    }));

  const docItems: Item[] = documents.map((d) => ({
    key: `doc-${d.documentId}`,
    icon: "📄",
    iconBg: "bg-warning-50 dark:bg-warning-500/15",
    title: d.fileName || "Document",
    sub: d.docType ? d.docType.replace(/_/g, " ") : "Document added",
    date: new Date(d.createdAt),
    to: "/documents",
  }));

  const items = [...visitItems, ...docItems].sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 5);

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
      <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Recent activity</h3>

      {items.length === 0 ? (
        <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">
          Completed visits{role === "patient" ? " and documents" : ""} will show up here.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {items.map(({ key, icon, iconBg, title, sub, date, to }) => (
            <Link key={key} to={to} className="-mx-2 flex items-center gap-3 rounded-xl p-2 hover:bg-gray-50 dark:hover:bg-white/5">
              <div className={`flex size-10 shrink-0 items-center justify-center rounded-full text-base ${iconBg}`}>{icon}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">{title}</p>
                <p className="truncate text-xs capitalize text-gray-500 dark:text-gray-400">{sub}</p>
              </div>
              <span className="shrink-0 text-xs text-gray-400">{fmtDate(date)}</span>
            </Link>
          ))}
        </div>
      )}

      <Link to="/consultations" className="mt-4 flex items-center gap-1 text-sm font-medium text-brand-500 hover:text-brand-600">
        View all <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}
