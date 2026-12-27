import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { useModal } from "../../hooks/useModal";
import { useAuthStore } from "../../store/authStore";
import { Modal } from "../ui/modal";
import Button from "../ui/button/Button";
import providersApi, { isProviderMissingError } from "../../api/providersApi";
import { categoryLabels } from "../../constants/providerCategories";
import ProviderDetailsFields, {
  PROVIDER_KINDS,
  detailsFromProvider,
  emptyDetailsFor,
  kindOfCategory,
  toProviderBody,
  toProviderUpdateBody,
} from "../auth/ProviderDetailsFields";
import type { Provider } from "../../types/pocketHealth";
import { RATES_PATH, discountLabel, priceLabel } from "../../utils/rates";
import { refreshProfileCompletion } from "../../store/profileCompletionStore";

/** Practitioner / facility details for provider accounts, viewable and editable from the Profile page. */
export default function ProviderInfoCard() {
  const { user } = useAuthStore();
  const { isOpen, openModal, closeModal } = useModal();

  const [provider, setProvider] = useState<Provider | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState(() => emptyDetailsFor("practitioner"));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const isProvider = user?.userCategory === "provider";

  const load = useCallback(() => {
    if (!user?.userId || !isProvider) return;
    setLoading(true);
    setLoadError(null);
    providersApi
      .getByUserId(user.userId)
      .then(setProvider)
      .catch((err) => {
        setProvider(null);
        if (!isProviderMissingError(err)) setLoadError("Failed to load your provider details.");
      })
      .finally(() => setLoading(false));
  }, [user?.userId, isProvider]);

  useEffect(load, [load]);

  if (!isProvider) return null;

  const handleOpen = () => {
    setForm(provider ? detailsFromProvider(provider) : emptyDetailsFor("practitioner"));
    setSaveError(null);
    openModal();
  };

  const handleSave = async () => {
    if (!user?.userId) return;
    if (!form.providerName.trim()) {
      setSaveError("Name is required.");
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const saved = provider
        ? await providersApi.update(provider.providerId, toProviderUpdateBody(form))
        : await providersApi.create(toProviderBody(user.userId, form));
      setProvider(saved);
      refreshProfileCompletion();
      closeModal();
    } catch (err) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setSaveError(msg || "Failed to save your details. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const field = (label: string, value: string | number | null | undefined, required = false) => (
    <div>
      <p className="mb-1.5 text-xs leading-normal text-gray-500 dark:text-gray-400">{label}</p>
      {value != null && value !== "" ? (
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

  const kind = kindOfCategory(provider?.category);
  const kindLabel = PROVIDER_KINDS.find((k) => k.value === kind)?.label;
  const category = provider?.category?.toLowerCase() ?? "";

  return (
    <div className="p-5 bg-white border border-gray-200 rounded-2xl dark:border-gray-800 dark:bg-white/[0.03] lg:p-6">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="w-full">
          <h4 className="text-lg font-semibold text-gray-800 dark:text-white/90 lg:mb-6">
            {provider && kind === "facility" ? "Facility Details" : "Practitioner Details"}
          </h4>

          {loading && <p className="text-sm text-gray-500 dark:text-gray-400">Loading...</p>}

          {!loading && !provider && (
            <div className="rounded-lg border border-dashed border-gray-300 p-4 dark:border-gray-700">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {loadError ?? "You haven't added your practitioner or facility details yet."}
              </p>
              <Button size="sm" className="mt-3" onClick={handleOpen}>
                Complete profile
              </Button>
            </div>
          )}

          {!loading && provider && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-7 2xl:gap-x-32">
              {field("I am a", kindLabel)}
              {field("Type", categoryLabels[category] ?? provider.category)}
              {field(kind === "facility" ? "Facility / institution name" : "Full name", provider.providerName)}
              {field(kind === "facility" ? "Services / specialty" : "Specialty", provider.specialty, true)}
              {field("Location", provider.location, true)}
              {field("Region / county", provider.region, true)}
              {field("Country", provider.country, true)}
              <div>
                <p className="mb-1.5 text-xs leading-normal text-gray-500 dark:text-gray-400">Rates</p>
                <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                  {[priceLabel(provider), discountLabel(provider)].filter(Boolean).join(" · ")}{" "}
                  <Link to={RATES_PATH} className="text-brand-500 hover:underline">
                    {priceLabel(provider) ? "Manage" : "+ Add rates"}
                  </Link>
                </p>
              </div>
              {field("Verification", provider.isVerified ? "Verified" : "Pending verification")}
            </div>
          )}
        </div>

        {provider && (
          <button
            onClick={handleOpen}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-700 shadow-theme-xs hover:bg-gray-50 hover:text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03] dark:hover:text-gray-200 lg:inline-flex lg:w-auto"
          >
            Edit
          </button>
        )}
      </div>

      <Modal isOpen={isOpen} onClose={closeModal} className="max-w-[700px] m-4">
        <div className="no-scrollbar relative w-full max-w-[700px] overflow-y-auto rounded-3xl bg-white p-4 dark:bg-gray-900 lg:p-11">
          <div className="px-2 pr-14">
            <h4 className="mb-2 text-2xl font-semibold text-gray-800 dark:text-white/90">
              {provider ? "Edit Provider Details" : "Complete Your Profile"}
            </h4>
            <p className="mb-6 text-sm text-gray-500 dark:text-gray-400 lg:mb-7">
              Switch between Practitioner and Facility / Institution if your status has changed.
            </p>
          </div>
          <div className="flex flex-col">
            <div className="custom-scrollbar max-h-[450px] overflow-y-auto px-2 pb-3">
              <ProviderDetailsFields value={form} onChange={setForm} />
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
