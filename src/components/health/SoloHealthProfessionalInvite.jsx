import { useState } from 'react';
import { createSoloHealthProfessionalInvite } from '../../api/admin.js';
import { useFlashMessage } from '../flash/FlashMessageProvider.jsx';

/** Barra compacta com URL do convite (abaixo do header). */
export function SoloHealthProfessionalInviteLinkBar({ inviteUrl, onClear }) {
  const flash = useFlashMessage();

  const copyUrl = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      flash.success('Link copiado.', 4000);
    } catch {
      flash.error('Não foi possível copiar automaticamente.');
    }
  };

  if (!inviteUrl) return null;

  return (
    <section className="panel network-partner-invite-link solo-health-invite-bar">
      <p className="muted solo-health-invite-bar__label">Convite profissional autônomo (14 dias)</p>
      <div className="network-partner-invite-url-row">
        <input className="input network-partner-invite-url-input" readOnly value={inviteUrl} />
        <button type="button" className="btn-ghost btn-sm" onClick={() => void copyUrl()}>
          Copiar
        </button>
        <a className="btn-ghost btn-sm" href={inviteUrl} target="_blank" rel="noopener noreferrer">
          Abrir
        </a>
        {onClear ? (
          <button type="button" className="btn-ghost btn-sm" onClick={onClear}>
            Fechar
          </button>
        ) : null}
      </div>
    </section>
  );
}

/**
 * Convite global para profissional autônomo (portal saúde).
 * @param {(url: string) => void} [onInviteUrlChange] — exibir URL fora do header (recomendado na lista Parceiros).
 */
export function SoloHealthProfessionalInvite({ className = '', onInviteUrlChange }) {
  const flash = useFlashMessage();
  const [busy, setBusy] = useState(false);

  const generate = async () => {
    setBusy(true);
    try {
      const res = await createSoloHealthProfessionalInvite();
      const url = res.inviteUrl ?? '';
      onInviteUrlChange?.(url);
      flash.success('Link do profissional autônomo gerado (válido 14 dias).', 8000);
    } catch (err) {
      flash.error(err instanceof Error ? err.message : 'Não foi possível gerar o convite.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      className={`btn-secondary btn-sm${className ? ` ${className}` : ''}`}
      disabled={busy}
      onClick={() => void generate()}
    >
      {busy ? 'Gerando…' : 'Convite profissional autônomo'}
    </button>
  );
}