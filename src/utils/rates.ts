import { visitLabel, type VisitMode, type VisitType } from "../constants/visitTypes";
import type { Provider } from "../types/pocketHealth";

export const RATES_PATH = "/rates";

export type RateKey = "rateInPersonRegular" | "rateInPersonReview" | "rateVirtualRegular" | "rateVirtualReview";

export const RATE_FIELDS: { key: RateKey; mode: VisitMode; type: VisitType; label: string }[] = (
  [
    ["rateInPersonRegular", "in_person", "regular"],
    ["rateInPersonReview", "in_person", "review"],
    ["rateVirtualRegular", "virtual", "regular"],
    ["rateVirtualReview", "virtual", "review"],
  ] as const
).map(([key, mode, type]) => ({ key, mode, type, label: visitLabel(mode, type) }));

/** Takes a percentage off, rounded to the cent the same way the server does. */
export const applyDiscount = (rate: number, percent: number | null | undefined) =>
  Math.round((Math.round(rate * 100) * (10_000 - Math.round((percent ?? 0) * 100))) / 10_000) / 100;

/** The documented rate before discount; null means "on request". */
export function rateFor(p: Provider, mode: VisitMode, type: VisitType): number | null {
  const field = RATE_FIELDS.find((f) => f.mode === mode && f.type === type)!;
  // Records from before rates were split only carry the single rate.
  const rate = RATE_FIELDS.every((f) => p[f.key] == null) ? p.rates : p[field.key];
  return rate != null ? Number(rate) : null;
}

/** What the patient pays: the rate after any discount. */
export function feeFor(p: Provider, mode: VisitMode, type: VisitType): number | null {
  const rate = rateFor(p, mode, type);
  return rate != null ? applyDiscount(rate, p.discountPercent) : null;
}

/** Short price for cards: "KES 900", or "From KES 900" when visits are priced differently. */
export function priceLabel(p: Provider, mode?: VisitMode): string | null {
  const fees = RATE_FIELDS.filter((f) => !mode || f.mode === mode)
    .map((f) => feeFor(p, f.mode, f.type))
    .filter((n): n is number => n != null);
  if (fees.length === 0) return null;
  const lowest = Math.min(...fees);
  return `${fees.some((n) => n !== lowest) ? "From " : ""}KES ${lowest.toLocaleString()}`;
}

/** "10% off", or null when there is no discount. */
export const discountLabel = (p: Provider) => (Number(p.discountPercent) > 0 ? `${Number(p.discountPercent)}% off` : null);
