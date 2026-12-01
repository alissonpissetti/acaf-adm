/**
 * Exibição de fotos da unidade no admin: data URLs legadas passam pelo proxy do catálogo (via Vite → API).
 */
export function resolveUnitPhotoSrc(unitId, photoRef, kind = 'gallery', index = 0) {
  if (!photoRef) return null;
  if (photoRef.startsWith('data:')) {
    return kind === 'hero'
      ? `/api/catalog/units/${unitId}/hero`
      : `/api/catalog/units/${unitId}/gallery/${index}`;
  }
  return photoRef;
}