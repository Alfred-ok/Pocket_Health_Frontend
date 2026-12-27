import Label from "./Label";
import Input from "./input/InputField";
import { COUNTRIES, HOME_COUNTRY, KENYA_COUNTIES } from "../../constants/countries";

const selectClasses =
  "h-11 w-full rounded-lg border border-gray-300 bg-white px-4 text-sm text-gray-800 shadow-theme-xs focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

function Dropdown({
  id,
  value,
  options,
  placeholder,
  onChange,
}: {
  id: string;
  value: string;
  options: string[];
  placeholder: string;
  onChange: (v: string) => void;
}) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={selectClasses}>
      <option value="">{placeholder}</option>
      {/* A value typed in before this was a dropdown stays selected until the user picks another. */}
      {value && !options.includes(value) && <option value={value}>{value}</option>}
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

/** Country dropdown plus region: a county dropdown for Kenya, free text elsewhere. Renders two grid cells. */
export default function CountryRegionFields({
  country,
  region,
  onChange,
}: {
  country: string;
  region: string;
  onChange: (next: { country: string; region: string }) => void;
}) {
  // A region belongs to its country, so it is cleared on a switch (but kept when a country is first added).
  const changeCountry = (next: string) => onChange({ country: next, region: country ? "" : region });

  return (
    <>
      <div>
        <Label htmlFor="country">Country</Label>
        <Dropdown id="country" value={country} options={COUNTRIES} placeholder="Select country" onChange={changeCountry} />
      </div>
      <div>
        <Label htmlFor="region">{country === HOME_COUNTRY ? "County" : "Region / county"}</Label>
        {country === HOME_COUNTRY ? (
          <Dropdown
            id="region"
            value={region}
            options={KENYA_COUNTIES}
            placeholder="Select county"
            onChange={(r) => onChange({ country, region: r })}
          />
        ) : (
          <Input
            id="region"
            placeholder="e.g. state, province or city"
            value={region}
            onChange={(e) => onChange({ country, region: e.target.value })}
          />
        )}
      </div>
    </>
  );
}
