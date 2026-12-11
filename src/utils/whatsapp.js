import { formatMobilePhoneDisplay } from './person.js';

/** Link wa.me para número BR (10–11 dígitos ou extrai do final). */
export function whatsAppHref(phoneRaw) {
  const digits = String(phoneRaw ?? '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  const core = digits.length <= 11 ? digits : digits.slice(-11);
  return `https://wa.me/55${core}`;
}

export function formatPhoneForDisplay(phoneRaw) {
  const digits = String(phoneRaw ?? '').replace(/\D/g, '');
  if (!digits) return '';
  return formatMobilePhoneDisplay(digits) || String(phoneRaw ?? '').trim();
}