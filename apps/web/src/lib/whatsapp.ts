/** Colombia's country code, assumed for 10-digit local mobile numbers. */
const DEFAULT_COUNTRY_CODE = '57';

/**
 * Normalizes a phone typed by people ("300 123 4567", "+57 300-123-4567")
 * into the digits-only international form wa.me expects, or null when it
 * cannot be a phone number.
 */
export function toWhatsAppNumber(phone: string | null | undefined): string | null {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('3')) return `${DEFAULT_COUNTRY_CODE}${digits}`;
  if (digits.length < 8 || digits.length > 15) return null;
  return digits;
}

/**
 * Click-to-chat link (no WhatsApp API or account needed). Without a phone,
 * WhatsApp lets the user pick the chat to send the message to.
 */
export function whatsappLink(message: string, phone?: string | null): string {
  const number = toWhatsAppNumber(phone);
  return `https://wa.me/${number ?? ''}?text=${encodeURIComponent(message)}`;
}

/** Opens the chat in a new tab without giving it access to this page. */
export function openWhatsApp(message: string, phone?: string | null): void {
  window.open(whatsappLink(message, phone), '_blank', 'noopener,noreferrer');
}
