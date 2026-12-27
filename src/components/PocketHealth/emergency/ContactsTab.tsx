import { useEffect, useState } from "react";
import Badge from "../../ui/badge/Badge";
import Button from "../../ui/button/Button";
import { Modal } from "../../ui/modal";
import { useModal } from "../../../hooks/useModal";
import { useActiveProfile } from "../../../hooks/useActiveProfile";
import Label from "../../form/Label";
import Input from "../../form/input/InputField";
import Select from "../../form/Select";
import emergencyContactsApi, { EmergencyContactBody } from "../../../api/emergencyContactsApi";
import nextOfKinApi from "../../../api/nextOfKinApi";
import { sortByPriority } from "../../../utils/emergencyContacts";
import { isEmailJsConfigured, sendEmergencyEmails } from "../../../utils/emailjs";
import { telHref } from "../../../utils/phone";
import { PlusIcon, TrashBinIcon, PencilIcon } from "../../../icons";
import type { EmergencyContact, NextOfKin } from "../../../types/pocketHealth";

const MAX_CONTACTS = 3;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const iconButton =
  "flex size-11 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5";
const emptyForm: EmergencyContactBody = {
  name: "",
  phone1: "",
  phone2: "",
  email: "",
  priority: 1,
  emergencyType: "family",
};

const priorityOptions = [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `Priority ${n}` }));
const typeOptions = ["family", "friend", "doctor", "neighbor", "other"].map((t) => ({
  value: t,
  label: t.charAt(0).toUpperCase() + t.slice(1),
}));

export default function ContactsTab() {
  const { activeProfile: profile, loading: profileLoading } = useActiveProfile();
  const { isOpen, openModal, closeModal } = useModal();

  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [nextOfKin, setNextOfKin] = useState<NextOfKin | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<EmergencyContact | null>(null);
  const [form, setForm] = useState<EmergencyContactBody>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [removing, setRemoving] = useState<EmergencyContact | null>(null);
  const [test, setTest] = useState<{ id: string; state: "sending" | "sent" | "failed" } | null>(null);

  const load = () => {
    if (!profile) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([
      emergencyContactsApi.getByProfile(profile.profileId).then(sortByPriority),
      nextOfKinApi.getByProfile(profile.profileId).catch(() => [] as NextOfKin[]),
    ])
      .then(([contactList, kinList]) => {
        setContacts(contactList);
        setNextOfKin(kinList[0] ?? null);
        setLoadFailed(false);
      })
      .catch(() => setLoadFailed(true))
      .finally(() => setLoading(false));
  };

  useEffect(load, [profile]);

  const handleOpenAdd = (fromKin = false) => {
    setEditing(null);
    const next = { ...emptyForm, priority: Math.min(5, Math.max(0, ...contacts.map((c) => c.priority)) + 1) };
    setForm(
      fromKin && nextOfKin
        ? { ...next, name: nextOfKin.fullName, phone1: nextOfKin.phone1, phone2: nextOfKin.phone2 ?? "" }
        : next
    );
    setError(null);
    openModal();
  };

  const handleOpenEdit = (contact: EmergencyContact) => {
    setEditing(contact);
    setForm({
      name: contact.name,
      phone1: contact.phone1,
      phone2: contact.phone2 ?? "",
      email: contact.email ?? "",
      priority: contact.priority,
      emergencyType: contact.emergencyType ?? "family",
    });
    setError(null);
    openModal();
  };

  const handleUseNextOfKin = () => {
    if (!nextOfKin) return;
    setForm({
      ...form,
      name: nextOfKin.fullName,
      phone1: nextOfKin.phone1,
      phone2: nextOfKin.phone2 ?? "",
      emergencyType: "family",
    });
  };

  const handleSave = async () => {
    if (!profile || !form.name?.trim() || !form.phone1?.trim()) {
      setError("Name and phone number are required.");
      return;
    }
    if (form.phone1.replace(/\D/g, "").length < 7) {
      setError("That phone number looks too short.");
      return;
    }
    if (form.email?.trim() && !EMAIL.test(form.email.trim())) {
      setError("That email address doesn't look right.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await emergencyContactsApi.update(editing.contactId, form);
      } else {
        await emergencyContactsApi.create({ ...form, profileId: profile.profileId });
      }
      load();
      closeModal();
    } catch (err) {
      const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(message ?? "Couldn't save this contact. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!removing) return;
    setListError(null);
    try {
      await emergencyContactsApi.remove(removing.contactId);
    } catch {
      setListError(`Couldn't remove ${removing.name}. Please try again.`);
    }
    setRemoving(null);
    load();
  };

  /** Lets people prove the SOS email arrives before they ever need it. */
  const handleTest = async (contact: EmergencyContact) => {
    if (!profile) return;
    const name = [profile.otherNames, profile.surname].filter(Boolean).join(" ");
    setTest({ id: contact.contactId, state: "sending" });
    const sent = await sendEmergencyEmails([{ name: contact.name, email: contact.email!.trim() }], {
      subject: `TEST ONLY: ${name} added you as an emergency contact`,
      message: `This is only a test. There is no emergency. ${name} chose you as an emergency contact on PocketHealth. A real alert will come to this address, so please check it isn't in spam.`,
      fromName: name,
    })
      .then((r) => r.sent.length > 0)
      .catch(() => false);
    setTest({ id: contact.contactId, state: sent ? "sent" : "failed" });
  };

  /** Moves a contact to priority 1 and pushes anyone else at priority 1 down, so it becomes the sole primary. */
  const handleMakePrimary = async (contact: EmergencyContact) => {
    setListError(null);
    try {
    await Promise.all([
      emergencyContactsApi.update(contact.contactId, { priority: 1 }),
      ...contacts
        .filter((c) => c.contactId !== contact.contactId && c.priority <= 1)
        .map((c) => emergencyContactsApi.update(c.contactId, { priority: 2 })),
    ]);
    } catch {
      setListError("Couldn't change your primary contact. Please try again.");
    }
    load();
  };

  const atMax = contacts.length >= MAX_CONTACTS;

  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Add up to {MAX_CONTACTS} people. Your primary contact gets the health emergency SOS; all of them get the life in
          danger SOS.
        </p>
        {profile && contacts.length > 0 && !atMax && (
          <Button size="sm" startIcon={<PlusIcon className="size-4" />} onClick={() => handleOpenAdd()}>
            Add contact
          </Button>
        )}
      </div>

      {(profileLoading || loading) && <p className="text-sm text-gray-500 dark:text-gray-400">Loading...</p>}
      {!profileLoading && !profile && (
        <p className="text-sm text-gray-500 dark:text-gray-400">Complete your profile first to add emergency contacts.</p>
      )}
      {(listError || loadFailed) && (
        <p role="alert" className="mb-4 rounded-xl bg-error-50 px-4 py-3 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-400">
          {listError ?? "We couldn't load your contacts."}{" "}
          {loadFailed && (
            <button type="button" onClick={load} className="font-semibold underline">
              Try again
            </button>
          )}
        </p>
      )}
      {!loading && !loadFailed && profile && contacts.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center dark:border-gray-700 dark:bg-white/[0.03]">
          <p className="font-semibold text-gray-800 dark:text-white/90">Who should we alert in an emergency?</p>
          <p className="mx-auto mb-4 mt-1 max-w-sm text-sm text-gray-500 dark:text-gray-400">
            Choose someone who usually answers and lives or works near you.
          </p>
          <Button onClick={() => handleOpenAdd(Boolean(nextOfKin))}>
            {nextOfKin ? `Use ${nextOfKin.fullName} (next of kin)` : "Add your first contact"}
          </Button>
          {nextOfKin && (
            <button
              type="button"
              onClick={() => handleOpenAdd()}
              className="mx-auto mt-2 block min-h-11 px-3 text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
            >
              Add someone else
            </button>
          )}
        </div>
      )}

      <div className="space-y-3">
        {contacts.map((contact, index) => (
          <div
            key={contact.contactId}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-base font-medium text-gray-800 dark:text-white/90">{contact.name}</p>
                {index === 0 && (
                  <Badge color="success" size="sm">
                    Primary
                  </Badge>
                )}
                {contact.emergencyType && (
                  <Badge color="info" size="sm">
                    {contact.emergencyType}
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
                {[contact.phone1, contact.phone2, contact.email].filter(Boolean).join(" · ")}
              </p>
              {!contact.email && (
                <p className="mt-1 text-xs text-warning-600 dark:text-warning-400">
                  No email, so the SOS can't be sent to them automatically.
                </p>
              )}
              {contact.email && isEmailJsConfigured && (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400" aria-live="polite">
                  {test?.id === contact.contactId && test.state === "sent" ? (
                    `Test sent. Ask ${contact.name} if it arrived.`
                  ) : (
                    <>
                      {test?.id === contact.contactId && test.state === "failed" && "The test didn't go through. "}
                      <button
                        type="button"
                        onClick={() => handleTest(contact)}
                        disabled={test?.state === "sending"}
                        className="py-1 font-medium text-brand-600 underline disabled:opacity-50 dark:text-brand-400"
                      >
                        {test?.id === contact.contactId && test.state === "sending" ? "Sending test..." : "Send a test email"}
                      </button>
                    </>
                  )}
                </p>
              )}
            </div>
            <div className="flex items-center gap-1">
              <a
                href={telHref(contact.phone1)}
                aria-label={`Call ${contact.name}`}
                className="mr-1 inline-flex min-h-11 items-center rounded-lg bg-success-600 px-4 text-sm font-semibold text-white hover:bg-success-700"
              >
                Call
              </a>
              {index > 0 && (
                <button
                  onClick={() => handleMakePrimary(contact)}
                  className="min-h-11 px-2 text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
                >
                  Make primary
                </button>
              )}
              <button onClick={() => handleOpenEdit(contact)} aria-label={`Edit ${contact.name}`} className={iconButton}>
                <PencilIcon className="size-4" />
              </button>
              <button onClick={() => setRemoving(contact)} aria-label={`Remove ${contact.name}`} className={iconButton}>
                <TrashBinIcon className="size-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal isOpen={removing !== null} onClose={() => setRemoving(null)} className="m-4 max-w-sm p-6">
        <h4 className="pr-12 text-lg font-semibold text-gray-800 dark:text-white/90">Remove {removing?.name}?</h4>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">They won't be alerted if you send an SOS.</p>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="outline" onClick={() => setRemoving(null)}>
            Keep
          </Button>
          <Button onClick={handleDelete}>Remove</Button>
        </div>
      </Modal>

      <Modal isOpen={isOpen} onClose={closeModal} className="m-4 max-h-[90vh] max-w-md overflow-y-auto p-6">
        <h4 className="mb-2 text-lg font-semibold text-gray-800 dark:text-white/90">
          {editing ? "Edit contact" : "Add emergency contact"}
        </h4>

        {!editing && nextOfKin && (
          <button
            type="button"
            onClick={handleUseNextOfKin}
            className="mb-4 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-left text-sm text-brand-600 hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-500/10 dark:text-brand-400"
          >
            Use my Next of Kin ({nextOfKin.fullName}) as this contact
          </button>
        )}

        <div className="space-y-4">
          <div>
            <Label>Name</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <Label>Phone 1</Label>
            <Input type="tel" value={form.phone1} onChange={(e) => setForm({ ...form, phone1: e.target.value })} />
          </div>
          <div>
            <Label>Phone 2 (optional)</Label>
            <Input type="tel" value={form.phone2} onChange={(e) => setForm({ ...form, phone2: e.target.value })} />
          </div>
          <div>
            <Label>Email (recommended)</Label>
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="Where the SOS message is sent"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Priority</Label>
              <Select
                options={priorityOptions}
                defaultValue={String(form.priority)}
                onChange={(v) => setForm({ ...form, priority: Number(v) })}
              />
            </div>
            <div>
              <Label>Relationship</Label>
              <Select
                options={typeOptions}
                defaultValue={form.emergencyType}
                onChange={(v) => setForm({ ...form, emergencyType: v })}
              />
            </div>
          </div>
        </div>

        {error && <p className="mt-3 text-sm text-error-500">{error}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <Button variant="outline" onClick={closeModal}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </div>
      </Modal>
    </>
  );
}
