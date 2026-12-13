import PageMeta from "../../components/common/PageMeta";
import DashboardHeader from "../../components/PocketHealth/dashboard/DashboardHeader";
import HeroCard from "../../components/PocketHealth/dashboard/HeroCard";
import StatTiles from "../../components/PocketHealth/dashboard/StatTiles";
import HealthSnapshot from "../../components/PocketHealth/dashboard/HealthSnapshot";
import VisitsTrendChart from "../../components/PocketHealth/dashboard/VisitsTrendChart";
import VisitMixChart from "../../components/PocketHealth/dashboard/VisitMixChart";
import VisitsCalendar from "../../components/PocketHealth/dashboard/VisitsCalendar";
import RecentActivity from "../../components/PocketHealth/dashboard/RecentActivity";
import BalanceCard from "../../components/PocketHealth/dashboard/BalanceCard";
import { useDashboardData } from "../../hooks/useDashboardData";

/** Role-aware overview built from the user's real visits, wallet, health info and documents. */
export default function Home() {
  const data = useDashboardData();

  return (
    <>
      <PageMeta
        title="Dashboard | Pocket Health"
        description="Your PocketHealth overview: upcoming visits, activity, wallet and health snapshot."
      />

      {data.failed.length > 0 && (
        <p className="mb-4 rounded-lg bg-warning-50 px-4 py-2 text-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-400">
          Some information couldn't be loaded ({data.failed.join(", ")}). Showing what's available.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 md:gap-6 xl:grid-cols-12">
        <div className="space-y-4 md:space-y-6 xl:col-span-8">
          <DashboardHeader data={data} />
          <HeroCard data={data} />
          <StatTiles data={data} />
          {data.role === "patient" && <HealthSnapshot healthInfo={data.healthInfo} loading={data.loading} />}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6">
            <VisitsTrendChart visits={data.visits} />
            <VisitMixChart visits={data.visits} />
          </div>
        </div>

        <div className="space-y-4 md:space-y-6 xl:col-span-4">
          <VisitsCalendar visits={data.visits} role={data.role} />
          <RecentActivity visits={data.visits} documents={data.documents} role={data.role} />
          <BalanceCard data={data} />
        </div>
      </div>
    </>
  );
}
