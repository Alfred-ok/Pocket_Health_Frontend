import type { BadgeColor } from "../components/ui/badge/Badge";

export const PROVIDER_CATEGORIES: { value: string; label: string }[] = [
  { value: "doctor", label: "Doctor" },
  { value: "nurse", label: "Nurse" },
  { value: "specialist", label: "Specialist" },
  { value: "hospital", label: "Hospital" },
  { value: "pharmacy", label: "Pharmacy" },
  { value: "lab", label: "Lab" },
  { value: "insurer", label: "Insurer" },
];

export const categoryLabels: Record<string, string> = Object.fromEntries(
  PROVIDER_CATEGORIES.map((c) => [c.value, c.label])
);

export const categoryColors: Record<string, BadgeColor> = {
  doctor: "primary",
  nurse: "info",
  specialist: "dark",
  hospital: "success",
  pharmacy: "warning",
  lab: "error",
  insurer: "light",
};

export interface ProviderTypeGroup {
  key: string;
  label: string;
  description: string;
  categories: string[];
}

// Splits the provider directory into individual practitioners vs. institutions,
// so "Find Providers" can show each in its own tab.
export const PROVIDER_TYPE_GROUPS: ProviderTypeGroup[] = [
  {
    key: "practitioner",
    label: "Doctors & Practitioners",
    description: "Individual doctors, nurses and specialists you can book directly.",
    categories: ["doctor", "nurse", "specialist"],
  },
  {
    key: "facility",
    label: "Health Facilities",
    description: "Hospitals, pharmacies, labs and other institutions.",
    categories: ["hospital", "pharmacy", "lab", "insurer"],
  },
];

const feeLabels: Record<string, string> = {
  doctor: "Consultation fee",
  nurse: "Consultation fee",
  specialist: "Consultation fee",
  hospital: "Service fee",
  lab: "Test fee",
  pharmacy: "Delivery fee",
  insurer: "Plan info",
};

export function feeLabel(category: string | null | undefined): string {
  if (!category) return "Consultation fee";
  return feeLabels[category.toLowerCase()] ?? "Consultation fee";
}

// Specialty choices offered per provider category. Anything else can still be entered via "Other".
export const SPECIALTIES_BY_CATEGORY: Record<string, string[]> = {
  doctor: [
    "General Practice",
    "Family Medicine",
    "Internal Medicine",
    "Paediatrics",
    "Obstetrics & Gynaecology",
    "General Surgery",
    "Dentistry",
  ],
  nurse: [
    "General Nursing",
    "Midwifery",
    "Paediatric Nursing",
    "Critical Care Nursing",
    "Community Health Nursing",
    "Mental Health Nursing",
    "Home-Based Care",
  ],
  specialist: [
    "Cardiology",
    "Dermatology",
    "Endocrinology",
    "ENT (Ear, Nose & Throat)",
    "Gastroenterology",
    "Nephrology",
    "Neurology",
    "Nutrition & Dietetics",
    "Oncology",
    "Ophthalmology",
    "Orthopaedics",
    "Physiotherapy",
    "Psychiatry",
    "Psychology & Counselling",
    "Pulmonology",
    "Radiology",
    "Urology",
  ],
  hospital: [
    "General Hospital",
    "Specialist Hospital",
    "Maternity Hospital",
    "Mission Hospital",
    "Clinic / Health Centre",
    "Dispensary",
    "Rehabilitation Centre",
  ],
  pharmacy: ["Retail Pharmacy", "Hospital Pharmacy", "Online Pharmacy"],
  lab: ["Clinical Laboratory", "Pathology", "Imaging & Radiology", "Diagnostic Centre"],
  insurer: ["Public Health Insurance (SHA)", "Private Medical Insurance", "Corporate Cover", "Micro-insurance"],
};

export const specialtiesFor = (category: string | null | undefined): string[] =>
  SPECIALTIES_BY_CATEGORY[(category ?? "").toLowerCase()] ?? [];
