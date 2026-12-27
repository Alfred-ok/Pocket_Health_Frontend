import { useMemo } from "react";
import { Link } from "react-router";
import { CalenderIcon, VideoIcon } from "../../icons";
import type { Provider } from "../../types/pocketHealth";
import type { VisitEntry } from "../../utils/visits";
import ProviderQuickMenu, { providerFlowLink } from "./ProviderQuickMenu";
import { providerInitials, providerSpecialty } from "./flow/FlowParts";

/** The providers a patient sees most (non-cancelled visits), with one-tap booking and consulting. */
export default function FrequentProviders({ visits }: { visits: VisitEntry[] }) {
  // Most frequent first, then most recent.
  const frequentProviders = useMemo(() => {
    const map = new Map<string, { provider: Provider; count: number; last: number }>();
    for (const e of visits) {
      if (e.phase === "cancelled") continue;
      const cur = map.get(e.provider.providerId) ?? { provider: e.provider, count: 0, last: 0 };
      cur.count += 1;
      cur.last = Math.max(cur.last, e.when?.getTime() ?? 0);
      map.set(e.provider.providerId, cur);
    }
    return [...map.values()].sort((a, b) => b.count - a.count || b.last - a.last).slice(0, 6);
  }, [visits]);

  if (frequentProviders.length === 0) return null;

  return (
    <section className="mb-6">
      <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Your providers</h3>
      <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">See someone again: book a visit or start a call in one tap.</p>
      <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
        {frequentProviders.map(({ provider: p, count, last }) => (
          <div
            key={p.providerId}
            className="flex w-64 shrink-0 flex-col rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-sm font-semibold text-white">
                {providerInitials(p.providerName)}
              </span>
              <div className="min-w-0">
                <ProviderQuickMenu provider={p} className="max-w-full truncate text-sm font-semibold text-brand-600 dark:text-brand-400" />
                <p className="truncate text-xs text-gray-500 dark:text-gray-400">{providerSpecialty(p)}</p>
              </div>
            </div>
            <p className="mt-2 text-xs text-gray-400">
              {count} visit{count === 1 ? "" : "s"}
              {last ? ` · last ${new Date(last).toLocaleDateString(undefined, { day: "numeric", month: "short" })}` : ""}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link
                to={providerFlowLink(p.providerId, "book", "regular")}
                aria-disabled={!p.isAvailable}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold text-white ${
                  p.isAvailable ? "bg-gradient-to-r from-brand-500 to-indigo-600 hover:opacity-90" : "pointer-events-none bg-gray-300 dark:bg-gray-700"
                }`}
              >
                <CalenderIcon className="size-3.5" /> Book
              </Link>
              <Link
                to={providerFlowLink(p.providerId, "consult", "regular")}
                aria-disabled={!p.isAvailable}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold text-white ${
                  p.isAvailable ? "bg-gradient-to-r from-emerald-500 to-teal-600 hover:opacity-90" : "pointer-events-none bg-gray-300 dark:bg-gray-700"
                }`}
              >
                <VideoIcon className="size-3.5" /> Consult
              </Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
