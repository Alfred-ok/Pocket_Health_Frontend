import { useState } from "react";
import { useModal } from "../../hooks/useModal";
import { useMyProfile } from "../../hooks/useMyProfile";
import { useAuthStore } from "../../store/authStore";
import { Modal } from "../ui/modal";
import Button from "../ui/button/Button";
import Input from "../form/input/InputField";
import Label from "../form/Label";
import CountryRegionFields from "../form/CountryRegionFields";
import { HOME_COUNTRY } from "../../constants/countries";
import Select from "../form/Select";
import profilesApi, { ProfileBody } from "../../api/profilesApi";
import type { Profile } from "../../types/pocketHealth";
import PayeeSection from "./PayeeSection";
import { SECTION_IDS } from "./UserMetaCard";
import { refreshProfileCompletion } from "../../store/profileCompletionStore";

function formatDob(dob: string | null | undefined) {
  if (!dob) return null;
  const d = new Date(dob.slice(0, 10) + "T00:00:00");
  if (Number.isNaN(d.getTime())) return dob;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  if (now < new Date(now.getFullYear(), d.getMonth(), d.getDate())) age--;
  return `${d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })} (${age} yrs)`;
}

const capitalize = (v: string | null | undefined) => (v ? v.charAt(0).toUpperCase() + v.slice(1) : v);

const genderOptions = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

function toFormState(profile: Profile | null): ProfileBody {
  return {
    surname: profile?.surname ?? "",
    otherNames: profile?.otherNames ?? "",
    // <input type="date"> only accepts "yyyy-MM-dd".
    dateOfBirth: profile?.dateOfBirth?.slice(0, 10) ?? "",
    gender: profile?.gender ?? "",
    phone1: profile?.phone1 ?? "",
    residence: profile?.residence ?? "",
    region: profile?.region ?? "",
    // Preselected for a new profile; an existing one without a country is left for the user to choose.
    country: profile ? profile.country ?? "" : HOME_COUNTRY,
  };
}

/** Personal details; for practitioner and facility accounts, the administrator's details plus who gets paid. */
export default function UserInfoCard() {
  const { user } = useAuthStore();
  const isProvider = user?.userCategory === "provider";
  const { profile, loading, error, reload } = useMyProfile();
  const { isOpen, openModal, closeModal } = useModal();

  const [form, setForm] = useState<ProfileBody>(() => toFormState(profile));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleOpen = () => {
    setForm(toFormState(profile));
    setSaveError(null);
    openModal();
  };

  const handleSave = async () => {
    if (!user?.userId) return;
    setSaving(true);
    setSaveError(null);
    try {
      if (profile) {
        await profilesApi.update(profile.profileId, form);
      } else {
        await profilesApi.create({ ...form, userId: user.userId, isPrimary: true });
      }
      await reload();
      refreshProfileCompletion();
      closeModal();
    } catch {
      setSaveError("Failed to save profile. Please check your details and try again.");
    } finally {
      setSaving(false);
    }
  };

  // Required fields that are empty invite the user to add them; optional ones just show a dash.
  const field = (label: string, value: string | null | undefined, required = false) => (
    <div>
      <p className="mb-1.5 text-xs leading-normal text-gray-500 dark:text-gray-400">{label}</p>
      {value ? (
        <p className="text-sm font-medium text-gray-800 dark:text-white/90">{value}</p>
      ) : required ? (
        <button onClick={handleOpen} className="text-sm font-medium text-warning-600 hover:underline dark:text-warning-400">
          + Not added
        </button>
      ) : (
        <p className="text-sm text-gray-400">—</p>
      )}
    </div>
  );

  return (
    <div className="p-5 bg-white border border-gray-200 rounded-2xl dark:border-gray-800 dark:bg-white/[0.03] lg:p-6">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="w-full">
          <h4 className="text-lg font-semibold text-gray-800 dark:text-white/90 lg:mb-6">
            {isProvider ? "Administrator & Payee Information" : "Personal Information"}
          </h4>
          {isProvider && (
            <h5 className="mb-4 mt-4 text-sm font-semibold text-gray-700 dark:text-gray-300 lg:mt-0">Administrator</h5>
          )}

          {loading && <p className="text-sm text-gray-500 dark:text-gray-400">Loading...</p>}

          {!loading && !profile && (
            <div className="rounded-lg border border-dashed border-gray-300 p-4 dark:border-gray-700">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {error && !isProvider ? error : "You haven't completed your profile yet."}{" "}
                {isProvider
                  ? "Add the person who manages this account."
                  : "Add your details so you can book appointments and consultations."}
              </p>
              <Button size="sm" className="mt-3" onClick={handleOpen}>
                Complete profile
              </Button>
            </div>
          )}

          {!loading && profile && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-7 2xl:gap-x-32">
              {field("Surname", profile.surname, true)}
              {field("Other names", profile.otherNames)}
              {field("Email", user?.email)}
              {field("Phone", profile.phone1, true)}
              {field("Date of birth", formatDob(profile.dateOfBirth), !isProvider)}
              {field("Gender", capitalize(profile.gender), !isProvider)}
              {field("Residence", profile.residence)}
              {field("Region / county", profile.region)}
              {field("Country", profile.country, true)}
            </div>
          )}
        </div>

        {profile && (
          <button
            onClick={handleOpen}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-700 shadow-theme-xs hover:bg-gray-50 hover:text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03] dark:hover:text-gray-200 lg:inline-flex lg:w-auto"
          >
            Edit
          </button>
        )}
      </div>

      {isProvider && (
        <section id={SECTION_IDS.payee} className="mt-6 scroll-mt-24 border-t border-gray-100 pt-6 dark:border-gray-800">
          <PayeeSection />
        </section>
      )}

      <Modal isOpen={isOpen} onClose={closeModal} className="max-w-[700px] m-4">
        <div className="no-scrollbar relative w-full max-w-[700px] overflow-y-auto rounded-3xl bg-white p-4 dark:bg-gray-900 lg:p-11">
          <div className="px-2 pr-14">
            <h4 className="mb-2 text-2xl font-semibold text-gray-800 dark:text-white/90">
              {isProvider ? "Administrator Information" : profile ? "Edit Personal Information" : "Complete Your Profile"}
            </h4>
            <p className="mb-6 text-sm text-gray-500 dark:text-gray-400 lg:mb-7">
              {isProvider
                ? "The person who manages this account and can be contacted about it."
                : "Update your details to keep your profile up-to-date."}
            </p>
          </div>
          <div className="flex flex-col">
            <div className="custom-scrollbar h-[450px] overflow-y-auto px-2 pb-3">
              <div className="grid grid-cols-1 gap-x-6 gap-y-5 lg:grid-cols-2">
                <div>
                  <Label>Surname</Label>
                  <Input
                    value={form.surname}
                    onChange={(e) => setForm({ ...form, surname: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Other names</Label>
                  <Input
                    value={form.otherNames}
                    onChange={(e) => setForm({ ...form, otherNames: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Phone</Label>
                  <Input
                    value={form.phone1}
                    onChange={(e) => setForm({ ...form, phone1: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Date of birth</Label>
                  <Input
                    type="date"
                    max={new Date().toISOString().slice(0, 10)}
                    value={form.dateOfBirth}
                    onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Gender</Label>
                  <Select
                    options={genderOptions}
                    defaultValue={form.gender}
                    onChange={(value) => setForm({ ...form, gender: value })}
                    placeholder="Select gender"
                  />
                </div>
                <div>
                  <Label>Residence</Label>
                  <Input
                    value={form.residence}
                    onChange={(e) => setForm({ ...form, residence: e.target.value })}
                  />
                </div>
                <CountryRegionFields
                  country={form.country ?? ""}
                  region={form.region ?? ""}
                  onChange={(next) => setForm({ ...form, ...next })}
                />
              </div>
              {saveError && <p className="mt-4 text-sm text-error-500">{saveError}</p>}
            </div>
            <div className="flex items-center gap-3 px-2 mt-6 lg:justify-end">
              <Button size="sm" variant="outline" onClick={closeModal}>
                Close
              </Button>
              <Button size="sm" onClick={handleSave} disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
