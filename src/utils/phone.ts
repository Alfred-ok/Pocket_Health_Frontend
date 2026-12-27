const KENYA_CODE = "254";

/** Strips spaces, dashes and brackets so the number works in a tel: or sms: link. */
const dialable = (phone: string) => phone.replace(/[^\d+]/g, "");

export const telHref = (phone: string) => `tel:${dialable(phone)}`;

/** Opens the SMS app with the text ready. No number lets the person pick who to send to. */
export const smsHref = (phone: string | null, text: string) =>
  `sms:${phone ? dialable(phone) : ""}?&body=${encodeURIComponent(text)}`;

/**
 * Opens WhatsApp with the text ready. WhatsApp needs an international number, so local
 * "07..." numbers are read as Kenyan. Null when the number can't be used.
 */
export function whatsappHref(phone: string | null, text: string): string | null {
  const query = `?text=${encodeURIComponent(text)}`;
  if (!phone) return `https://wa.me/${query}`;
  let digits = dialable(phone);
  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = KENYA_CODE + digits.slice(1);
  else if (/^[17]\d{8}$/.test(digits)) digits = KENYA_CODE + digits;
  return /^\d{10,15}$/.test(digits) ? `https://wa.me/${digits}${query}` : null;
}

/** Last nine digits, so 0712... and +254712... count as the same phone. */
export const samePhone = (a: string, b: string) =>
  dialable(a).replace("+", "").slice(-9) === dialable(b).replace("+", "").slice(-9);
