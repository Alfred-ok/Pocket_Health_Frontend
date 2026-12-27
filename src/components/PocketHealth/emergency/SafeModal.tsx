import { useState } from "react";
import { Modal } from "../../ui/modal";
import Button from "../../ui/button/Button";
import ReachButtons from "./ReachButtons";
import { isEmailJsConfigured, sendEmergencyEmails } from "../../../utils/emailjs";
import type { EmergencyContact } from "../../../types/pocketHealth";

interface SafeModalProps {
  name: string;
  contacts: EmergencyContact[];
  /** The people the SOS was emailed to. */
  emailTargets: EmergencyContact[];
  onClose: () => void;
}

/** After an alert is closed: tell the people who may be worried or already on their way. */
export default function SafeModal({ name, contacts, emailTargets, onClose }: SafeModalProps) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const text = `${name} is safe now. The emergency is over. Thank you for being there.`;

  const emailAll = async () => {
    setState("sending");
    const { failed } = await sendEmergencyEmails(
      emailTargets.map((c) => ({ name: c.name, email: c.email! })),
      { subject: `SAFE NOW: ${name}`, message: text, fromName: name }
    ).catch(() => ({ failed: emailTargets }));
    setState(failed.length > 0 ? "failed" : "sent");
  };

  return (
    <Modal isOpen onClose={onClose} className="m-4 max-h-[90vh] max-w-md overflow-y-auto p-6">
      <h4 className="pr-12 text-lg font-semibold text-gray-800 dark:text-white/90">Alert closed. Glad you're safe.</h4>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        {contacts.length > 0
          ? "Let your contacts know, so nobody keeps worrying."
          : "If you told anyone about this emergency, let them know you're safe."}
      </p>

      {isEmailJsConfigured && emailTargets.length > 0 && (
        <div className="mt-4">
          <Button className="w-full" onClick={emailAll} disabled={state === "sending" || state === "sent"}>
            {state === "sending"
              ? "Sending..."
              : state === "sent"
                ? "Emailed"
                : `Email ${emailTargets.map((c) => c.name).join(", ")}`}
          </Button>
          {state === "failed" && (
            <p role="alert" className="mt-2 text-sm text-error-600 dark:text-error-400">
              Not every email went through. Call or message them below.
            </p>
          )}
        </div>
      )}

      <ul className="mt-4 space-y-4">
        {contacts.map((c) => (
          <li key={c.contactId}>
            <p className="mb-2 text-sm font-medium text-gray-800 dark:text-white/90">{c.name}</p>
            <ReachButtons name={c.name} phone={c.phone1} smsText={text} whatsappText={text} />
          </li>
        ))}
      </ul>

      <Button className="mt-5 w-full" variant="outline" onClick={onClose}>
        Done
      </Button>
    </Modal>
  );
}
