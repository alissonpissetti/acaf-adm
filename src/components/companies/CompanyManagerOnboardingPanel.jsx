import { useCallback, useEffect, useRef, useState } from 'react';
import { Mail, Link2 } from 'lucide-react';
import {
  createCompanyManagerOnboardingInvite,
  sendCompanyManagerOnboardingInviteEmail,
} from '../../api/admin.js';
import { SuccessFlashEffect } from '../flash/FlashMessageProvider.jsx';

function formatExpiry(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('pt-BR');
  } catch {
    return iso;
  }
}

export function CompanyManagerOnboardingPanel({
  companyId,
  companyEmail,
  managerCount,
  inviteMeta,
  disabled = false,
  autoEnsureLink = false,
  variant = 'default',
  onChanged,
}) {
  const [inviteUrl, setInviteUrl] = useState(inviteMeta?.inviteUrl ?? '');
  const [expiresAt, setExpiresAt] = useState(inviteMeta?.expiresAt ?? '');
  const [busyLink, setBusyLink] = useState(false);
  const [busyEmail, setBusyEmail] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const autoEnsureStarted = useRef(false);

  useEffect(() => {
    if (inviteMeta?.inviteUrl && !inviteMeta.used && !inviteMeta.expired) {
      setInviteUrl(inviteMeta.inviteUrl);
      setExpiresAt(inviteMeta.expiresAt ?? '');
    }
  }, [inviteMeta]);

  useEffect(() => {
    autoEnsureStarted.current = false;
  }, [companyId]);

  const ensureInviteLink = useCallback(
    async ({ silent = false } = {}) => {
      setBusyLink(true);
      setError('');
      if (!silent) setMessage('');
      try {
        const res = await createCompanyManagerOnboardingInvite(companyId);
        setInviteUrl(res.inviteUrl ?? '');
        setExpiresAt(res.expiresAt ?? '');
        if (!silent) {
          setMessage(
            res.reused
              ? 'Link de onboarding já existente — exibido abaixo.'
              : 'Link gerado (válido 14 dias). Envie ao gestor de RH.',
          );
        }
        onChanged?.();
        return res.inviteUrl ?? '';
      } catch (err) {
        if (!silent) setError(err.message);
        return '';
      } finally {
        setBusyLink(false);
      }
    },
    [companyId, onChanged],
  );

  useEffect(() => {
    if (!autoEnsureLink || managerCount > 0 || disabled || autoEnsureStarted.current) return;
    const hasValid =
      Boolean(inviteUrl) ||
      Boolean(inviteMeta?.inviteUrl && !inviteMeta.used && !inviteMeta.expired);
    if (hasValid) return;
    autoEnsureStarted.current = true;
    void ensureInviteLink({ silent: true });
  }, [
    autoEnsureLink,
    managerCount,
    disabled,
    inviteUrl,
    inviteMeta,
    ensureInviteLink,
  ]);

  if (managerCount > 0) {
    return (
      <div className="company-onboarding-panel muted">
        <p style={{ margin: 0 }}>
          Esta empresa já possui gestor vinculado. Use a aba <strong>Gestores</strong> para convidar
          outras pessoas.
        </p>
      </div>
    );
  }

  const copyLink = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setMessage('Link copiado.');
    } catch {
      setError('Não foi possível copiar. Selecione o campo manualmente.');
    }
  };

  const generateLink = async () => {
    await ensureInviteLink({ silent: false });
  };

  const sendEmail = async () => {
    setBusyEmail(true);
    setError('');
    setMessage('');
    try {
      const res = await sendCompanyManagerOnboardingInviteEmail(companyId, {
        to: companyEmail || undefined,
      });
      setInviteUrl(res.inviteUrl ?? inviteUrl);
      setExpiresAt(res.expiresAt ?? expiresAt);
      setMessage(`E-mail enviado para ${res.recipientEmail}.`);
      onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyEmail(false);
    }
  };

  const inviteUsed = inviteMeta?.used;
  const inviteExpired = inviteMeta?.expired;

  const panelClass =
    variant === 'hero' ? 'company-onboarding-panel company-onboarding-panel--hero' : 'company-onboarding-panel';

  return (
    <section className={panelClass}>
      <header className="company-onboarding-panel-head">
        <h3>Onboarding corporativo — primeiro gestor (RH)</h3>
        <p className="muted">
          Copie o link abaixo e envie à empresa se o gestor ainda não concluiu o cadastro em{' '}
          <strong>empresa.sejamovly.com/onboarding/…</strong>. A ficha mínima da empresa já foi criada
          pelo time Movly.
        </p>
      </header>

      <SuccessFlashEffect message={message} />
      {error ? <div className="alert-banner alert-banner-error">{error}</div> : null}

      {inviteUsed ? (
        <div className="alert-banner alert-banner-success">
          Convite já utilizado — gestor vinculado.
        </div>
      ) : inviteExpired && inviteUrl ? (
        <p className="alert-banner alert-banner-warning">O link anterior expirou. Gere um novo convite.</p>
      ) : null}

      <div className="company-onboarding-actions">
        <button
          type="button"
          className="btn-primary company-onboarding-action-btn"
          disabled={disabled || busyLink}
          onClick={generateLink}
        >
          {busyLink
            ? 'Gerando link…'
            : inviteUrl
              ? inviteExpired
                ? 'Renovar link (14 dias)'
                : 'Atualizar link'
              : 'Gerar link de onboarding'}
        </button>
        <button
          type="button"
          className="btn-ghost company-onboarding-action-btn company-onboarding-action-btn--with-icon"
          disabled={disabled || busyEmail || !companyEmail}
          title={companyEmail ? undefined : 'Informe o e-mail da empresa no cadastro'}
          onClick={sendEmail}
        >
          <Mail size={16} aria-hidden="true" />
          {busyEmail ? 'Enviando convite…' : 'Enviar convite por e-mail'}
        </button>
      </div>

      {inviteUrl ? (
        <div className="company-onboarding-link-field">
          <span className="company-onboarding-link-label">Link para o gestor da empresa</span>
          <div className="company-onboarding-link-row">
            <Link2 size={16} className="company-onboarding-link-row-icon" aria-hidden="true" />
            <input
              type="text"
              readOnly
              value={inviteUrl}
              className="company-onboarding-link-input"
              aria-label="Link de onboarding corporativo"
            />
            <button type="button" className="btn-ghost btn-sm company-onboarding-copy-btn" onClick={copyLink}>
              Copiar link
            </button>
          </div>
          {expiresAt ? (
            <small className="company-onboarding-link-expiry muted">Válido até {formatExpiry(expiresAt)}</small>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}