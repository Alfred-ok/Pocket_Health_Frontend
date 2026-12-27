import { useEffect, useState } from "react";
import { useModal } from "../../hooks/useModal";
import { useMyProvider } from "../../hooks/useMyProvider";
import { Modal } from "../ui/modal";
import Button from "../ui/button/Button";
import Input from "../form/input/InputField";
import Label from "../form/Label";
import payeeApi, { type PayeeBody } from "../../api/payeeApi";
import type { ProviderPayee } from "../../types/pocketHealth";
import { refreshProfileCompletion } from "../../store/profileCompletionStore";

const formFrom = (p: ProviderPayee | null): PayeeBody => ({
  payeeName: p?.payeeName ?? "",
  bankName: p?.bankName ?? "",
  bankBranch: p?.bankBranch ?? "",
  accountNumber: "",
  kraPin: p?.kraPin ?? "",
});

/** Payee and bank account part of a provider's Administrator & Payee Information card. */
export default function PayeeSection() {
  const { provider } = useMyProvider();
  const { isOpen, openModal, closeModal } = useModal();
  const providerId = provider?.providerId;

  const [payee, setPayee] = useState<ProviderPayee | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [form, setForm] = useState<PayeeBody>(() => formFrom(null));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!providerId) return;
    payeeApi
      .get(providerId)
      .then((p) => {
        setPayee(p);
        setStatus("ready");
      })
      .catch(() => setStatus("failed"));
  }, [providerId]);

  const handleOpen = () => {
    setForm(formFrom(payee));
    setError(null);
    openModal();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!providerId) return;
    setSaving(true);
    setError(null);
    try {
      setPayee(await payeeApi.save(providerId, form));
      refreshProfileCompletion();
      closeModal();
    } catch (err) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg || "Failed to save payee details. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const field = (label: string, value: string | null | undefined) => (
    <div>
      <p className="mb-1.5 text-xs leading-normal text-gray-500 dark:text-gray-400">{label}</p>
      <p className="text-sm font-medium text-gray-800 dark:text-white/90">{value || "—"}</p>
    </div>
  );

  const input = (key: keyof PayeeBody, label: string, placeholder: string, required = false, hint?: string) => (
    <div>
      <Label htmlFor={`payee-${key}`}>
        {label} {required && <span className="text-error-500">*</span>}
      </Label>
      <Input
        id={`payee-${key}`}
        placeholder={placeholder}
        value={form[key]}
        onChange={(e) => {
          const { value } = e.target;
          setForm((f) => ({ ...f, [key]: value }));
        }}
        required={required}
        hint={hint}
      />
    </div>
  );

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h5 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Payee &amp; bank account</h5>
        {payee && (
          <Button size="sm" variant="outline" onClick={handleOpen}>
            Edit
          </Button>
        )}
      </div>

      {status === "loading" && <p className="text-sm text-gray-500 dark:text-gray-400">Loading...</p>}
      {status === "failed" && <p className="text-sm text-error-500">Couldn't load your payee details.</p>}

      {status === "ready" && !payee && (
        <div className="rounded-lg border border-dashed border-gray-300 p-4 dark:border-gray-700">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Add the bank account your PocketHealth earnings should be paid into.
          </p>
          <Button size="sm" className="mt-3" onClick={handleOpen}>
            Add bank details
          </Button>
        </div>
      )}

      {payee && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-7 2xl:gap-x-32">
          {field("Account name (payee)", payee.payeeName)}
          {field("Account number", payee.accountNumberMasked)}
          {field("Bank", payee.bankName)}
          {field("Branch", payee.bankBranch)}
          {field("KRA PIN", payee.kraPin)}
        </div>
      )}

      <Modal isOpen={isOpen} onClose={closeModal} className="m-4 max-w-xl p-6">
        <h4 className="mb-1 text-lg font-semibold text-gray-800 dark:text-white/90">
          {payee ? "Edit payee details" : "Add payee details"}
        </h4>
        <p className="mb-5 text-sm text-gray-500 dark:text-gray-400">
          Patients never see this. Once saved, only the last four digits of the account number are shown.
        </p>
        <form onSubmit={handleSave}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {input("payeeName", "Account name (payee)", "As it appears on the account", true)}
            {input(
              "accountNumber",
              "Account number",
              payee?.accountNumberMasked ?? "e.g. 0123456789",
              !payee,
              payee ? "Leave blank to keep the current number." : undefined
            )}
            {input("bankName", "Bank", "e.g. KCB, Equity", true)}
            {input("bankBranch", "Branch", "e.g. Moi Avenue")}
            {input("kraPin", "KRA PIN", "e.g. A123456789B")}
          </div>
          {error && <p className="mt-4 text-sm text-error-500">{error}</p>}
          <div className="mt-6 flex justify-end gap-3">
            {/* A plain button: the shared Button has no type, so inside a form it would submit. */}
            <button
              type="button"
              onClick={closeModal}
              className="rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-white/[0.03]"
            >
              Cancel
            </button>
            <Button size="sm" disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
