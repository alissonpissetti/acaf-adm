import { resolveWhatsAppContact } from './whatsappContactDisplay.js';
import { formatMobilePhoneDisplay, normalizeMobilePhone } from './person.js';

export const WHATSAPP_INBOX_ROUTE = '/m/comercial/whatsapp';

export function phoneQueryForInbox(phone) {
  const digits = normalizeMobilePhone(phone);
  if (digits.length < 8) return '';
  return formatMobilePhoneDisplay(digits) || digits;
}

/** @returns {{ pathname: string, state: { returnTo: string, threadQuery: string } } | null} */
export function buildWhatsAppInboxLink(phone, returnTo = '/m/operacao/usuarios') {
  const threadQuery = phoneQueryForInbox(phone);
  if (!threadQuery) return null;
  return {
    pathname: WHATSAPP_INBOX_ROUTE,
    state: { returnTo, threadQuery },
  };
}

export function threadMatchesInboxPhoneQuery(thread, query) {
  const raw = String(query ?? '').trim();
  if (!raw || !thread) return false;
  const q = raw.toLowerCase();
  const qDigits = raw.replace(/\D/g, '');
  const haystack = resolveWhatsAppContact(thread).searchText;
  if (haystack.includes(q)) return true;
  if (qDigits.length >= 3 && haystack.replace(/\D/g, '').includes(qDigits)) return true;
  return false;
}