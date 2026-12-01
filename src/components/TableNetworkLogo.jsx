import { useEffect, useState } from 'react';
import { resolveStoragePublicUrl } from '../utils/storagePublicUrl.js';

/** Miniatura na listagem: se a URL quebrar, mostra inicial como sem logo. */
export function TableNetworkLogo({ logoUrl, name }) {
  const [failed, setFailed] = useState(false);
  const initial = (name ?? '?').trim().slice(0, 1).toUpperCase();

  useEffect(() => {
    setFailed(false);
  }, [logoUrl, name]);

  const resolvedSrc = resolveStoragePublicUrl(logoUrl);
  const showImg = Boolean(resolvedSrc) && !failed;

  return (
    <div className="table-logo">
      {showImg ? (
        <img
          src={resolvedSrc}
          alt=""
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="table-logo-fallback" title={failed ? 'Logo indisponível' : undefined}>
          {initial}
        </span>
      )}
    </div>
  );
}
