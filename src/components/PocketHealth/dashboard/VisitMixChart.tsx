import Chart from "react-apexcharts";
import { ApexOptions } from "apexcharts";
import { Link } from "react-router";
import type { VisitEntry } from "../../../utils/visits";

const SEGMENTS = [
  { label: "In-person regular", color: "#465FFF", test: (v: VisitEntry) => v.kind === "appointment" && v.visitType === "regular" },
  { label: "In-person review", color: "#9CB9FF", test: (v: VisitEntry) => v.kind === "appointment" && v.visitType === "review" },
  { label: "Virtual regular", color: "#12B76A", test: (v: VisitEntry) => v.kind === "virtual" && v.visitType === "regular" },
  { label: "Virtual review", color: "#6CE9A6", test: (v: VisitEntry) => v.kind === "virtual" && v.visitType === "review" },
];

/** Share of each of the four visit types (cancelled visits excluded). */
export default function VisitMixChart({ visits }: { visits: VisitEntry[] }) {
  const counted = visits.filter((v) => v.phase !== "cancelled");
  const values = SEGMENTS.map((s) => counted.filter(s.test).length);
  const total = values.reduce((a, b) => a + b, 0);

  const options: ApexOptions = {
    chart: { type: "donut", fontFamily: "Outfit, sans-serif" },
    labels: SEGMENTS.map((s) => s.label),
    colors: SEGMENTS.map((s) => s.color),
    dataLabels: { enabled: false },
    legend: { show: false },
    stroke: { width: 0 },
    plotOptions: {
      pie: {
        donut: {
          size: "72%",
          labels: {
            show: true,
            total: { show: true, label: "Total visits", fontSize: "12px", color: "#98A2B3", formatter: () => String(total) },
            value: { fontSize: "18px", fontWeight: 600, color: "#98A2B3" },
          },
        },
      },
    },
    tooltip: { y: { formatter: (v) => `${v} visit${v === 1 ? "" : "s"}` } },
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex items-start justify-between">
        <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Visit mix</h3>
        <Link to="/consultations" className="text-xs font-medium text-brand-500 hover:text-brand-600">
          View all
        </Link>
      </div>
      <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">Regular vs review, in-person vs virtual</p>

      {total === 0 ? (
        <div className="mt-2 flex h-[220px] flex-col items-center justify-center rounded-xl bg-gray-50 text-center dark:bg-white/[0.02]">
          <span className="text-2xl">🩺</span>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">Your visit mix will appear here</p>
        </div>
      ) : (
        <div className="mt-2">
          <Chart options={options} series={values} type="donut" height={220} />
        </div>
      )}

      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5">
        {SEGMENTS.map((s, i) => (
          <div key={s.label} className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
            <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
            <span className="truncate">{s.label}</span>
            <span className="ml-auto font-medium text-gray-700 dark:text-gray-300">{values[i]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
