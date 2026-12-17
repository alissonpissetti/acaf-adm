/** Helpers da tela de detalhe de redes (modo consulta). */

/** Iniciais (até 2 letras) para avatar/logo de fallback. */
export function initialsOf(name) {
  const parts = String(name ?? '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatDateBr(value, { withTime = false } = {}) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

/** Status do link de convite persistido: Ativo / Utilizado / Expirado. */
export function inviteLinkStatus(linkMeta) {
  if (!linkMeta?.inviteUrl) return null;
  if (linkMeta.used) return { label: 'Utilizado', tone: 'muted' };
  if (linkMeta.expired) return { label: 'Expirado', tone: 'warning' };
  return { label: 'Ativo', tone: 'success' };
}
