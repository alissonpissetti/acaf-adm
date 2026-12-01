/**
 * URLs públicas do Nextcloud: converte /s/TOKEN/download em link HTTPS direto
 * (evita imagem quebrada no admin local por redirects http ↔ https).
 */
export function resolveStoragePublicUrl(url) {
  if (!url?.trim()) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) return trimmed;
  if (!/^https?:\/\//i.test(trimmed)) return trimmed;

  const token = trimmed.match(/\/s\/([^/?#]+)/)?.[1];
  if (token) {
    try {
      const origin = new URL(trimmed).origin.replace(/^http:\/\//i, 'https://');
      return `${origin}/public.php/dav/files/${encodeURIComponent(token)}`;
    } catch {
      return trimmed.replace(/^http:\/\//i, 'https://');
    }
  }

  if (trimmed.includes('/public.php/dav/files/')) {
    return trimmed.replace(/^http:\/\//i, 'https://');
  }

  return trimmed.replace(/^http:\/\//i, 'https://');
}