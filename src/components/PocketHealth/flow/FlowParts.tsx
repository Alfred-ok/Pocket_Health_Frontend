import { categoryLabels } from "../../../constants/providerCategories";
import { placeOf } from "../../../constants/countries";
import type { Profile, Provider } from "../../../types/pocketHealth";
import { discountLabel, feeFor, rateFor } from "../../../utils/rates";
import { MODE_LABEL, VISIT_TYPES, type VisitMode, type VisitType } from "../../../constants/visitTypes";

/** Shared building blocks for the booking and virtual-consultation flows, so both look and behave alike. */

export const providerInitials = (name: string) =>
  name
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

export const providerSpecialty = (p: Provider) =>
  p.specialty ?? (p.category ? categoryLabels[p.category] ?? p.category : "");

export const providerPlace = (p: Provider) => placeOf(p);

export const formatKes = (n: number | null | undefined) => (n != null ? `KES ${Number(n).toLocaleString()}` : null);

/** The fee for one kind of visit, with the original rate struck through when discounted. */
export function FeeAmount({ provider, mode, type }: { provider: Provider; mode: VisitMode; type: VisitType }) {
  const discount = discountLabel(provider);
  return (
    <>
      {formatKes(feeFor(provider, mode, type))}
      {discount && (
        <span className="ml-1.5 text-xs font-normal text-gray-400">
          <s>{formatKes(rateFor(provider, mode, type))}</s> <span className="text-success-600">{discount}</span>
        </span>
      )}
    </>
  );
}

export const profileName = (p: Profile) => [p.otherNames, p.surname].filter(Boolean).join(" ") || "Unnamed";

export function FlowStepper<K extends string>({ steps, current }: { steps: { key: K; label: string }[]; current: K }) {
  const idx = steps.findIndex((s) => s.key === current);
  return (
    <ol className="flex flex-wrap items-center gap-2 text-xs font-medium">
      {steps.map((s, i) => {
        const state = i < idx ? "done" : i === idx ? "current" : "todo";
        return (
          <li key={s.key} className="flex items-center gap-2">
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] ${
                state === "done"
                  ? "bg-success-500 text-white"
                  : state === "current"
                    ? "bg-brand-500 text-white"
                    : "bg-gray-100 text-gray-400 dark:bg-gray-800"
              }`}
            >
              {state === "done" ? "✓" : i + 1}
            </span>
            <span className={state === "todo" ? "text-gray-400" : "text-gray-700 dark:text-gray-200"}>{s.label}</span>
            {i < steps.length - 1 && <span className="mx-1 hidden h-px w-6 bg-gray-200 dark:bg-gray-700 sm:block" />}
          </li>
        );
      })}
    </ol>
  );
}

export function SummaryRow({ icon, label, children }: { icon: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 w-5 text-center" aria-hidden>
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wide text-gray-400">{label}</p>
        <div className="text-sm font-medium text-gray-800 dark:text-white/90">{children}</div>
      </div>
    </div>
  );
}

/** Left-hand panel: who the patient is dealing with, plus flow-specific summary rows. */
export function ProviderAside({ provider, children, footnote }: { provider: Provider; children?: React.ReactNode; footnote?: string }) {
  const specialty = providerSpecialty(provider);
  return (
    <aside className="flex flex-col gap-5 border-b border-gray-100 bg-gray-50 p-5 dark:border-gray-800 dark:bg-white/[0.02] md:rounded-l-3xl md:border-b-0 md:border-r md:p-6">
      <div className="flex items-center gap-3 md:flex-col md:items-start">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-500 text-lg font-semibold text-white shadow-theme-sm">
          {providerInitials(provider.providerName)}
        </div>
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-semibold text-gray-800 dark:text-white/90">
            <span className="truncate">{provider.providerName}</span>
            {provider.isVerified && (
              <span title="Verified provider" className="text-success-500">
                ✔
              </span>
            )}
          </p>
          {specialty && <p className="text-sm text-gray-500 dark:text-gray-400">{specialty}</p>}
        </div>
      </div>
      {children && <div className="hidden space-y-4 md:block">{children}</div>}
      {footnote && <p className="mt-auto hidden text-xs text-gray-400 md:block">{footnote}</p>}
    </aside>
  );
}

/** "Who is this for?" chips; hidden when the account has only one profile. */
export function ProfilePicker({
  profiles,
  value,
  onChange,
  question,
}: {
  profiles: Profile[];
  value: string | null;
  onChange: (id: string) => void;
  question: string;
}) {
  if (profiles.length <= 1) return null;
  return (
    <div className="mb-5">
      <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">{question}</p>
      <div className="flex flex-wrap gap-2">
        {profiles.map((p) => {
          const active = p.profileId === value;
          return (
            <button
              key={p.profileId}
              type="button"
              onClick={() => onChange(p.profileId)}
              className={`rounded-full border px-3 py-1.5 text-sm transition ${
                active
                  ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
                  : "border-gray-200 text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:text-gray-300"
              }`}
            >
              {profileName(p)}
              <span className="ml-1 text-xs text-gray-400">{p.isPrimary ? "(me)" : p.relation ? `(${p.relation})` : ""}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Regular vs Review choice with its price, worded for in-person or virtual visits. */
export function VisitTypePicker({
  provider,
  mode,
  value,
  onChange,
}: {
  provider: Provider;
  mode: VisitMode;
  value: VisitType;
  onChange: (v: VisitType) => void;
}) {
  return (
    <div className="mb-5">
      <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
        What kind of {MODE_LABEL[mode].toLowerCase()} visit is this?
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup">
        {VISIT_TYPES.map((t) => {
          const active = value === t.value;
          return (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(t.value)}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                active
                  ? "border-brand-500 bg-brand-50 ring-2 ring-brand-500/20 dark:bg-brand-500/10"
                  : "border-gray-200 hover:border-brand-300 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-white/[0.03]"
              }`}
            >
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                  active ? "border-brand-500" : "border-gray-300 dark:border-gray-600"
                }`}
              >
                {active && <span className="h-2.5 w-2.5 rounded-full bg-brand-500" />}
              </span>
              <span>
                <span className="block font-semibold text-gray-800 dark:text-white/90">
                  {MODE_LABEL[mode]} {t.label.toLowerCase()}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-gray-500 dark:text-gray-400">{t.blurb[mode]}</span>
                <span className="mt-1 block text-sm font-medium text-gray-800 dark:text-white/90">
                  {feeFor(provider, mode, t.value) != null ? (
                    <FeeAmount provider={provider} mode={mode} type={t.value} />
                  ) : (
                    "Rate on request"
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: string; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 px-6 py-10 text-center dark:border-gray-700">
      <span className="text-3xl" aria-hidden>
        {icon}
      </span>
      <p className="mt-2 font-medium text-gray-800 dark:text-white/90">{title}</p>
      <p className="mt-1 max-w-xs text-sm text-gray-500 dark:text-gray-400">{text}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-4 rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-800 dark:bg-error-900/20 dark:text-error-400">
      {children}
    </div>
  );
}
