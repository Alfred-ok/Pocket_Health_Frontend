import { Link } from "react-router";
import type { DashboardData } from "../../../hooks/useDashboardData";
import { personName } from "../../../utils/visits";
import { entryLabel, fmtDateTime, nextVisit, visitHref } from "./format";

const primaryBtn = "rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-indigo-700 transition hover:bg-white/90";
const ghostBtn = "rounded-lg border border-white/40 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/10";

/** Hero banner: the most useful next step for this person, from their real visits. */
export default function HeroCard({ data }: { data: DashboardData }) {
  const { role, visits, loading } = data;
  const next = nextVisit(visits);
  const monthAgo = Date.now() - 30 * 24 * 60 * 60_000;
  const recentlySeen = visits.some((v) => v.phase === "completed" && v.when && v.when.getTime() > monthAgo);

  let badge = "Reminder";
  let title: React.ReactNode = "Have you had a routine health check this month?";
  let sub: string | null = null;
  let actions: React.ReactNode;

  if (loading) {
    title = <span className="inline-block h-7 w-3/4 animate-pulse rounded bg-white/20" />;
    actions = null;
  } else if (role === "admin") {
    const upcoming = visits.filter((v) => v.phase === "upcoming").length;
    badge = "Today";
    title = `${upcoming} upcoming visit${upcoming === 1 ? "" : "s"} across PocketHealth`;
    sub = `${data.providerCount ?? 0} providers listed · ${visits.length} visits recorded`;
    actions = (
      <>
        <Link to="/consultations" className={primaryBtn}>
          View all visits
        </Link>
        <Link to="/providers" className={ghostBtn}>
          Providers
        </Link>
      </>
    );
  } else if (next) {
    const who = role === "provider" ? personName(next.patient) : next.provider.providerName;
    badge = next.when ? "Next visit" : "Waiting to join";
    title = `${entryLabel(next)} ${role === "provider" ? "for" : "with"} ${who}`;
    sub = next.when ? fmtDateTime(next.when) : "On demand · join any time";
    actions = (
      <>
        <Link to={visitHref(next)} className={primaryBtn}>
          {next.kind === "virtual" ? "Join now" : "View details"}
        </Link>
        <Link to={role === "provider" ? "/schedule" : "/consultations"} className={ghostBtn}>
          {role === "provider" ? "My schedule" : "All visits"}
        </Link>
      </>
    );
  } else if (role === "provider") {
    badge = "All clear";
    title = "No upcoming visits yet";
    sub = "Keep your availability up to date so patients can book you.";
    actions = (
      <Link to="/schedule" className={primaryBtn}>
        Update availability
      </Link>
    );
  } else {
    if (recentlySeen) {
      badge = "All caught up";
      title = "You've seen a provider this month 🎉";
      sub = "Need a follow-up? Book a review in a couple of taps.";
    }
    actions = (
      <>
        <Link to={`/providers?intent=book&visit=${recentlySeen ? "review" : "regular"}`} className={primaryBtn}>
          {recentlySeen ? "Book a review" : "Book a check-up"}
        </Link>
        <Link to="/providers?intent=consult" className={ghostBtn}>
          Consult online
        </Link>
      </>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-indigo-500 to-indigo-700 px-6 py-6 dark:from-indigo-900 dark:to-indigo-950 sm:px-8 sm:py-7">
      <div className="relative z-10 max-w-[65%] sm:max-w-[60%]">
        <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white/90">{badge}</span>
        <h2 className="mt-3 text-xl font-semibold leading-snug text-white sm:text-2xl">{title}</h2>
        {sub && <p className="mt-1 text-sm text-white/80">{sub}</p>}
        {actions && <div className="mt-5 flex flex-wrap items-center gap-3">{actions}</div>}
      </div>

      <div className="pointer-events-none absolute bottom-0 right-0 h-[92%] w-[54%] min-w-35 sm:right-2 sm:w-[46%]">
        <img
          src="/images/banner/appointmentdoctors.png"
          alt=""
          className="h-full w-full object-contain object-bottom"
        />
      </div>
    </div>
  );
}
