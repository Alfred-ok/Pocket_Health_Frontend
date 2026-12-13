import { useState } from "react";
import Label from "../form/Label";
import Input from "../form/input/InputField";
import { PROVIDER_CATEGORIES, PROVIDER_TYPE_GROUPS, specialtiesFor } from "../../constants/providerCategories";
import type { Provider } from "../../types/pocketHealth";

export type ProviderKind = "practitioner" | "facility";

export const PROVIDER_KINDS: { value: ProviderKind; label: string }[] = [
  { value: "practitioner", label: "Practitioner" },
  { value: "facility", label: "Facility / Institution" },
];

/** Sign-up remembers whether a provider chose Practitioner or Facility, so "Complete your profile" opens on it. */
const KIND_HINT_KEY = "ph.providerKind";
export const rememberProviderKind = (kind: ProviderKind) => localStorage.setItem(KIND_HINT_KEY, kind);
export const readProviderKindHint = (): ProviderKind | null => {
  const v = localStorage.getItem(KIND_HINT_KEY);
  return v === "practitioner" || v === "facility" ? v : null;
};
export const clearProviderKindHint = () => localStorage.removeItem(KIND_HINT_KEY);

export const categoriesOfKind = (kind: ProviderKind) =>
  PROVIDER_TYPE_GROUPS.find((g) => g.key === kind)?.categories ?? [];

export const kindOfCategory = (category: string | null | undefined): ProviderKind =>
  category && categoriesOfKind("facility").includes(category.toLowerCase()) ? "facility" : "practitioner";

export interface ProviderDetails {
  providerName: string;
  category: string;
  specialty: string;
  location: string;
  region: string;
  rates: string;
}

export const emptyProviderDetails: ProviderDetails = {
  providerName: "",
  category: "doctor",
  specialty: "",
  location: "",
  region: "",
  rates: "",
};

/** Blank details pre-set to the first category of the given kind. */
export const emptyDetailsFor = (kind: ProviderKind): ProviderDetails => ({
  ...emptyProviderDetails,
  category: categoriesOfKind(kind)[0] ?? emptyProviderDetails.category,
});

/** Form values from an existing provider record. */
export const detailsFromProvider = (p: Provider): ProviderDetails => ({
  providerName: p.providerName ?? "",
  category: p.category?.toLowerCase() ?? emptyProviderDetails.category,
  specialty: p.specialty ?? "",
  location: p.location ?? "",
  region: p.region ?? "",
  rates: p.rates != null ? String(p.rates) : "",
});

/** Converts form values into the POST /providers body (blank optional fields are omitted). */
export function toProviderBody(userId: string, d: ProviderDetails) {
  const rates = parseFloat(d.rates);
  return {
    userId,
    providerName: d.providerName.trim(),
    category: d.category,
    specialty: d.specialty.trim() || undefined,
    location: d.location.trim() || undefined,
    region: d.region.trim() || undefined,
    rates: Number.isFinite(rates) ? rates : undefined,
    isAvailable: true,
  };
}

/** Converts form values into a PATCH /providers/{id} body (blank text fields are cleared). */
export function toProviderUpdateBody(d: ProviderDetails) {
  const rates = parseFloat(d.rates);
  return {
    providerName: d.providerName.trim(),
    category: d.category,
    specialty: d.specialty.trim() || null,
    location: d.location.trim() || null,
    region: d.region.trim() || null,
    // The backend parses whatever "rates" holds, so only send it when it is a real number.
    ...(Number.isFinite(rates) ? { rates } : {}),
  };
}

const OTHER = "__other__";

const selectClasses =
  "w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-800 shadow-theme-xs focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

export default function ProviderDetailsFields({
  value,
  onChange,
}: {
  value: ProviderDetails;
  onChange: (next: ProviderDetails) => void;
}) {
  const set = (key: keyof ProviderDetails) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    onChange({ ...value, [key]: e.target.value });

  const kind = kindOfCategory(value.category);
  const options = PROVIDER_CATEGORIES.filter((c) => categoriesOfKind(kind).includes(c.value));

  const specialties = specialtiesFor(value.category);
  // "Other" is chosen explicitly, or implied by a saved specialty that isn't in the list.
  const [otherChosen, setOtherChosen] = useState(false);
  const isOther = otherChosen || (!!value.specialty && !specialties.includes(value.specialty));

  // A listed specialty from the previous category doesn't apply to the new one; a typed one is kept.
  const withCategory = (category: string): ProviderDetails => {
    const keep = isOther || specialtiesFor(category).includes(value.specialty);
    return { ...value, category, specialty: keep ? value.specialty : "" };
  };

  // Switching Practitioner <-> Facility moves the category into the new group.
  const changeKind = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const next = e.target.value as ProviderKind;
    onChange(withCategory(categoriesOfKind(next)[0] ?? value.category));
  };

  const changeSpecialty = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const v = e.target.value;
    setOtherChosen(v === OTHER);
    onChange({ ...value, specialty: v === OTHER ? "" : v });
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <Label>
            I am a <span className="text-error-500">*</span>
          </Label>
          <select value={kind} onChange={changeKind} className={selectClasses} required>
            {PROVIDER_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label>
            {kind === "facility" ? "Facility type" : "Practitioner type"} <span className="text-error-500">*</span>
          </Label>
          <select value={value.category} onChange={(e) => onChange(withCategory(e.target.value))} className={selectClasses} required>
            {options.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <Label>
          {kind === "facility" ? "Facility / institution name" : "Full name"} <span className="text-error-500">*</span>
        </Label>
        <Input
          placeholder={kind === "facility" ? "e.g. City Pharmacy" : "e.g. Dr. Jane Wanjiku"}
          value={value.providerName}
          onChange={set("providerName")}
          required
        />
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className={isOther ? "sm:col-span-2" : undefined}>
          <Label>{kind === "facility" ? "Services / specialty" : "Specialty"}</Label>
          <div className={isOther ? "grid grid-cols-1 gap-3 sm:grid-cols-2" : undefined}>
            <select value={isOther ? OTHER : value.specialty} onChange={changeSpecialty} className={selectClasses}>
              <option value="">Select…</option>
              {specialties.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
              <option value={OTHER}>Other…</option>
            </select>
            {isOther && (
              <Input placeholder="Type your specialty" value={value.specialty} onChange={set("specialty")} />
            )}
          </div>
        </div>
        <div>
          <Label>Location</Label>
          <Input placeholder="e.g. Kenyatta Avenue" value={value.location} onChange={set("location")} />
        </div>
        <div>
          <Label>Region / county</Label>
          <Input placeholder="e.g. Nairobi" value={value.region} onChange={set("region")} />
        </div>
        <div>
          <Label>Rate (KES)</Label>
          <Input type="number" placeholder="e.g. 1500" value={value.rates} onChange={set("rates")} />
        </div>
      </div>
    </div>
  );
}
