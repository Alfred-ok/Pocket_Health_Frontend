import Label from "../form/Label";
import Input from "../form/input/InputField";
import { PROVIDER_CATEGORIES } from "../../constants/providerCategories";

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

  return (
    <div className="space-y-5">
      <div>
        <Label>
          Name or facility name <span className="text-error-500">*</span>
        </Label>
        <Input placeholder="e.g. Dr. Jane Wanjiku / City Pharmacy" value={value.providerName} onChange={set("providerName")} required />
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <Label>
            Provider type <span className="text-error-500">*</span>
          </Label>
          <select value={value.category} onChange={set("category")} className={selectClasses} required>
            {PROVIDER_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label>Specialty</Label>
          <Input placeholder="e.g. General Practice" value={value.specialty} onChange={set("specialty")} />
        </div>
        <div>
          <Label>Location</Label>
          <Input placeholder="e.g. Kenyatta Avenue" value={value.location} onChange={set("location")} />
        </div>
        <div>
          <Label>Region / county</Label>
          <Input placeholder="e.g. Nairobi" value={value.region} onChange={set("region")} />
        </div>
      </div>
      <div>
        <Label>Rate (KES)</Label>
        <Input type="number" placeholder="e.g. 1500" value={value.rates} onChange={set("rates")} />
      </div>
    </div>
  );
}
