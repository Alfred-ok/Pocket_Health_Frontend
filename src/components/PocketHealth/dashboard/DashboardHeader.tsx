import { Link } from "react-router";
import { useAuthStore } from "../../../store/authStore";
import type { DashboardData } from "../../../hooks/useDashboardData";
import { PlusIconSmall, SearchIcon } from "./icons";

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function DashboardHeader({ data }: { data: DashboardData }) {
  const { user } = useAuthStore();
  const { role, profile, provider } = data;

  const firstName =
    (role === "provider" ? provider?.providerName : null) ??
    profile?.otherNames?.split(" ")[0] ??
    profile?.surname ??
    (user?.email ? user.email.split("@")[0].replace(/^./, (c) => c.toUpperCase()) : "there");

  const now = new Date();
  const today = now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

  const addLink = role === "provider" ? "/schedule" : "/providers?intent=book";
  const addTitle = role === "provider" ? "Manage your schedule" : "Book a visit";

  return (
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {greeting(now.getHours())}, {firstName} 👋
        </p>
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white/90">
          {role === "admin" ? "System overview" : "Welcome back!"}
        </h1>
        <p className="mt-0.5 text-xs text-gray-400">{today}</p>
      </div>

      <div className="flex items-center gap-2">
        <Link
          to={addLink}
          title={addTitle}
          className="flex size-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300 dark:hover:bg-white/10"
        >
          <PlusIconSmall className="size-5" />
        </Link>
        {role !== "provider" && (
          <Link
            to="/providers"
            title="Find a provider"
            className="flex size-10 items-center justify-center rounded-full bg-brand-500 text-white transition hover:bg-brand-600"
          >
            <SearchIcon className="size-5" />
          </Link>
        )}
      </div>
    </div>
  );
}
