import Chart from "react-apexcharts";
import { ApexOptions } from "apexcharts";
import Badge from "../../ui/badge/Badge";
import type { VisitEntry } from "../../../utils/visits";

const MONTHS_SHOWN = 6;
const colors = ["#465FFF", "#12B76A"]; // in-person (brand), virtual (success)

/** Visits per month for the last six months, split into in-person and virtual. */
export default function VisitsTrendChart({ visits }: { visits: VisitEntry[] }) {
  const now = new Date();
  const months = Array.from({ length: MONTHS_SHOWN }, (_, i) => new Date(now.getFullYear(), now.getMonth() - (MONTHS_SHOWN - 1 - i), 1));
  const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;

  const inPerson = new Map<string, number>();
  const virtual = new Map<string, number>();
  for (const v of visits) {
    if (v.phase === "cancelled" || !v.when) continue;
    const m = v.kind === "virtual" ? virtual : inPerson;
    m.set(key(v.when), (m.get(key(v.when)) ?? 0) + 1);
  }
  const inPersonData = months.map((m) => inPerson.get(key(m)) ?? 0);
  const virtualData = months.map((m) => virtual.get(key(m)) ?? 0);
  const totals = months.map((_, i) => inPersonData[i] + virtualData[i]);
  const total = totals.reduce((a, b) => a + b, 0);

  const thisMonth = totals[MONTHS_SHOWN - 1];
  const lastMonth = totals[MONTHS_SHOWN - 2];
  const change = thisMonth - lastMonth;

  const options: ApexOptions = {
    chart: { type: "bar", stacked: true, fontFamily: "Outfit, sans-serif", toolbar: { show: false } },
    plotOptions: { bar: { columnWidth: "45%", borderRadius: 5, borderRadiusApplication: "end" } },
    colors,
    dataLabels: { enabled: false },
    legend: { show: false },
    grid: { borderColor: "#F2F4F7", yaxis: { lines: { show: true } } },
    xaxis: {
      categories: months.map((m) => m.toLocaleDateString(undefined, { month: "short" })),
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: { style: { colors: "#98A2B3", fontSize: "11px" } },
    },
    yaxis: { forceNiceScale: true, labels: { formatter: (v) => `${Math.round(v)}`, style: { colors: "#98A2B3", fontSize: "11px" } } },
    tooltip: { y: { formatter: (v) => `${v} visit${v === 1 ? "" : "s"}` } },
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Visits over time</h3>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            {total} in the last {MONTHS_SHOWN} months
          </p>
        </div>
        {total > 0 && (
          <Badge color={change > 0 ? "success" : change < 0 ? "error" : "light"} size="sm">
            {change > 0 ? "+" : ""}
            {change} vs last month
          </Badge>
        )}
      </div>

      {total === 0 ? (
        <div className="mt-4 flex h-[220px] flex-col items-center justify-center rounded-xl bg-gray-50 text-center dark:bg-white/[0.02]">
          <span className="text-2xl">📊</span>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">No visits in the last {MONTHS_SHOWN} months yet</p>
        </div>
      ) : (
        <div className="mt-4">
          <Chart
            options={options}
            series={[
              { name: "In-person", data: inPersonData },
              { name: "Virtual", data: virtualData },
            ]}
            type="bar"
            height={220}
          />
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center justify-center gap-4">
        {["In-person", "Virtual"].map((label, i) => (
          <div key={label} className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
            <span className="size-2 rounded-full" style={{ backgroundColor: colors[i] }} />
            {label}{" "}
            <span className="font-medium text-gray-700 dark:text-gray-300">
              {(i === 0 ? inPersonData : virtualData).reduce((a, b) => a + b, 0)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
