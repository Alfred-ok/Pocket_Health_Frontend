import { smsHref, telHref, whatsappHref } from "../../../utils/phone";

const outline =
  "inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5";

interface ReachButtonsProps {
  name: string;
  phone: string;
  smsText: string;
  whatsappText: string;
}

/** Call, WhatsApp and SMS for one person, with the message already written. */
export default function ReachButtons({ name, phone, smsText, whatsappText }: ReachButtonsProps) {
  const whatsapp = whatsappHref(phone, whatsappText);
  return (
    <div className="flex gap-2">
      <a
        href={telHref(phone)}
        aria-label={`Call ${name}`}
        className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-success-600 px-3 text-sm font-semibold text-white transition hover:bg-success-700"
      >
        Call
      </a>
      {whatsapp && (
        <a href={whatsapp} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${name}`} className={outline}>
          WhatsApp
        </a>
      )}
      <a href={smsHref(phone, smsText)} aria-label={`SMS ${name}`} className={outline}>
        SMS
      </a>
    </div>
  );
}
