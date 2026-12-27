import { useEffect, useState } from "react";
import PageMeta from "../../components/common/PageMeta";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import Button from "../../components/ui/button/Button";
import Label from "../../components/form/Label";
import Input from "../../components/form/input/InputField";
import providersApi from "../../api/providersApi";
import { useMyProvider } from "../../hooks/useMyProvider";
import { refreshProfileCompletion } from "../../store/profileCompletionStore";
import { MODE_LABEL, VISIT_TYPES, type VisitMode } from "../../constants/visitTypes";
import { RATE_FIELDS, applyDiscount, rateFor, type RateKey } from "../../utils/rates";
import type { Provider } from "../../types/pocketHealth";

type RatesForm = Record<RateKey | "discountPercent", string>;

const text = (n: number | null | undefined) => (n != null ? String(Number(n)) : "");
/** Blank becomes null (no rate / no discount). */
const toNumber = (s: string) => (s.trim() === "" ? null : Number(s));

const formFrom = (p: Provider): RatesForm => ({
  ...(Object.fromEntries(RATE_FIELDS.map((f) => [f.key, text(rateFor(p, f.mode, f.type))])) as Record<RateKey, string>),
  discountPercent: text(p.discountPercent),
});

const card = "rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] lg:p-6";
const MODES: VisitMode[] = ["in_person", "virtual"];

export default function Rates() {
  const { provider, loading, error: loadError } = useMyProvider();
  const [form, setForm] = useState<RatesForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (provider) setForm(formFrom(provider));
  }, [provider]);

  const set = (key: keyof RatesForm) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target;
    setSaved(false);
    setForm((f) => f && { ...f, [key]: value });
  };

  const discount = form ? toNumber(form.discountPercent) : null;
  const discountValid = discount == null || (discount >= 0 && discount <= 100);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!provider || !form) return;
    setError(null);
    setSaved(false);
    if (RATE_FIELDS.some((f) => (toNumber(form[f.key]) ?? 0) < 0)) return setError("Rates must be zero or more.");
    if (!discountValid) return setError("Discount must be between 0 and 100%.");
    setSaving(true);
    try {
      const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, toNumber(v)]));
      setForm(formFrom(await providersApi.update(provider.providerId, body)));
      setSaved(true);
      refreshProfileCompletion();
    } catch (err) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg || "Failed to save your rates. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  /** What patients will see for one rate as it is being typed. */
  const preview = (key: RateKey) => {
    const rate = toNumber(form![key]);
    if (rate == null) return "Shown to patients as “on request”.";
    if (!discount || !discountValid || rate < 0) return null;
    return (
      <>
        Patients pay <strong className="text-success-600">KES {applyDiscount(rate, discount).toLocaleString()}</strong>{" "}
        <s>KES {rate.toLocaleString()}</s>
      </>
    );
  };

  return (
    <>
      <PageMeta title="My Rates | PocketHealth" description="Set your rates for in-person and virtual visits, and offer a discount." />
      <PageBreadcrumb pageTitle="My Rates" />

      {loading && <p className="text-sm text-gray-500 dark:text-gray-400">Loading your rates...</p>}
      {!loading && loadError && <p className="text-sm text-error-500">{loadError}</p>}

      {form && (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {MODES.map((mode) => (
              <section key={mode} className={card}>
                <h3 className="mb-4 text-base font-semibold text-gray-800 dark:text-white/90">{MODE_LABEL[mode]} visits</h3>
                <div className="space-y-5">
                  {RATE_FIELDS.filter((f) => f.mode === mode).map((f) => (
                    <div key={f.key}>
                      <Label htmlFor={f.key}>{f.label} (KES)</Label>
                      <Input id={f.key} type="number" min="0" step={0.01} placeholder="e.g. 1500" value={form[f.key]} onChange={set(f.key)} />
                      <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                        {preview(f.key) ?? VISIT_TYPES.find((t) => t.value === f.type)?.blurb[mode]}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <section className={card}>
            <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Discount</h3>
            <p className="mb-4 mt-1 text-sm text-gray-500 dark:text-gray-400">
              Optional. Taken off all the rates above. Leave blank for no discount.
            </p>
            <div className="max-w-xs">
              <Label htmlFor="discountPercent">Discount (%)</Label>
              <Input
                id="discountPercent"
                type="number"
                min="0"
                max="100"
                step={0.01}
                placeholder="e.g. 10"
                value={form.discountPercent}
                onChange={set("discountPercent")}
                error={!discountValid}
              />
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-4">
            <Button size="sm" disabled={saving}>
              {saving ? "Saving..." : "Save rates"}
            </Button>
            {saved && <p className="text-sm text-success-600">Rates saved. New bookings use them from now on.</p>}
            {error && <p className="text-sm text-error-500">{error}</p>}
          </div>
        </form>
      )}
    </>
  );
}
