import { formatMobilePhoneDisplay, normalizeMobilePhone } from './person.js';

export function partnerContactsFromNetwork(network) {
  const rows = network?.partnerContacts;
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => ({
    id: row.id || newContactId(),
    name: row.name ?? '',
    role: row.role ?? '',
    phone: row.phone ?? '',
    phoneDisplay: row.phoneDisplay?.trim()
      ? row.phoneDisplay
      : row.phone
        ? formatMobilePhoneDisplay(row.phone) || row.phone
        : '',
    visibleOnSite: Boolean(row.visibleOnSite),
    source: row.source === 'api' ? 'api' : 'manual',
  }));
}

export function newContactId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `npc_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `npc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function emptyPartnerContactRow() {
  return { id: newContactId(), name: '', role: '', phone: '', phoneDisplay: '', visibleOnSite: false, source: 'manual' };
}

/** Payload para PATCH da rede (só linhas com telefone válido). */
export function payloadPartnerContacts(rows) {
  const out = [];
  for (const row of rows ?? []) {
    const digits = String(row.phone ?? '').replace(/\D/g, '');
    let phone = '';
    if (digits.length === 11) {
      try {
        phone = normalizeMobilePhone(row.phoneDisplay || row.phone);
      } catch {
        continue;
      }
    } else if (digits.length === 10) {
      phone = digits;
    } else {
      continue;
    }
    out.push({
      id: row.id || newContactId(),
      name: String(row.name ?? '').trim(),
      role: String(row.role ?? '').trim(),
      phone,
      phoneDisplay: String(row.phoneDisplay ?? row.phone ?? '').trim() || undefined,
      visibleOnSite: Boolean(row.visibleOnSite),
      source: 'manual',
    });
  }
  return out;
}