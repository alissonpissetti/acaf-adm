import { useEffect, useId, useState } from 'react';
import { Plus } from 'lucide-react';
import { Avatar } from '../Avatar.jsx';
import { ModalCloseButton } from '../ModalCloseButton.jsx';
import { PasswordInput } from '../PasswordInput.jsx';
import { NdChip, NdFieldError } from '../units/UnitDetailParts.jsx';
import { USER_PASSWORD_MIN, validateNewPassword } from '../../utils/userFormValidation.js';
import '../../styles/confirm-dialog.css';

/**
 * Cabeçalho de identidade do usuário (consulta, edição e criação), no padrão nd-hero.
 * mode: 'view' | 'edit' | 'create'
 */
export function UserDetailHeader({
  mode = 'view',
  name,
  avatarUrl,
  avatarColor,
  avatarBust = 0,
  chips = [],
  stats = [],
  steps = [],
  formId,
  busy = false,
  onEdit,
  onView,
  onBack,
}) {
  const isCreate = mode === 'create';
  const isEdit = mode === 'edit';
  const crumbCurrent = isCreate ? 'Novo' : name;
  const topChip = isCreate ? 'Nova' : isEdit ? 'Editando' : 'Somente leitura';
  return (
    <section className="nd-hero" aria-labelledby="nd-user-title">
      <div className="nd-hero-top">
        <nav className="breadcrumbs nd-breadcrumbs" aria-label="Navegação">
          <span className="breadcrumb-item">
            {onBack ? (
              <button type="button" className="breadcrumb-link" onClick={onBack}>
                Usuários
              </button>
            ) : (
              <span>Usuários</span>
            )}
            <span className="breadcrumb-sep" aria-hidden="true">
              /
            </span>
          </span>
          <span className="breadcrumb-current" aria-current="page">
            {crumbCurrent}
          </span>
        </nav>
        <NdChip tone="muted" dot={false}>
          {topChip}
        </NdChip>
      </div>
      <div className="nd-hero-main">
        <div className={isCreate ? 'nd-logo nd-logo--new' : 'nd-logo nd-user-avatar'} aria-hidden="true">
          {isCreate ? (
            <Plus size={22} aria-hidden="true" />
          ) : (
            <Avatar name={name} src={avatarUrl} color={avatarColor} size="lg" cacheBust={avatarBust} />
          )}
        </div>
        <div className="nd-id">
          <span className="nd-eyebrow">Usuário</span>
          <h1 id="nd-user-title" className="nd-title">
            {isCreate ? 'Adicionar usuário' : name}
          </h1>
          {chips.length ? (
            <div className="nd-chips">
              {chips.map((chip) => (
                <NdChip key={chip.key ?? chip.label} tone={chip.tone ?? 'muted'} dot={chip.dot ?? true}>
                  {chip.label}
                </NdChip>
              ))}
            </div>
          ) : null}
          {steps.length ? (
            <ol className="nd-steps" aria-label="Etapas do cadastro">
              {steps.map((step, index) => (
                <li
                  key={step.label}
                  className={step.current ? 'nd-step nd-step--current' : 'nd-step'}
                  aria-current={step.current ? 'step' : undefined}
                >
                  <span className="nd-step-num" aria-hidden="true">
                    {index + 1}
                  </span>
                  {step.label}
                </li>
              ))}
            </ol>
          ) : null}
        </div>
        <div className={isEdit ? 'nd-actions nd-actions--edit' : 'nd-actions'}>
          {isCreate ? (
            <>
              <button type="submit" form={formId} className="btn-primary" disabled={busy}>
                {busy ? 'Criando…' : 'Criar usuário'}
              </button>
              {onBack ? (
                <button type="button" className="btn-ghost" onClick={onBack} disabled={busy}>
                  Cancelar
                </button>
              ) : null}
            </>
          ) : (
            <>
              {isEdit ? (
                <>
                  <button type="submit" form={formId} className="btn-primary" disabled={busy}>
                    {busy ? 'Salvando…' : 'Salvar alterações'}
                  </button>
                  {onView ? (
                    <button type="button" className="btn-ghost" onClick={onView} disabled={busy}>
                      Visualizar
                    </button>
                  ) : null}
                </>
              ) : onEdit ? (
                <button type="button" className="btn-primary" onClick={onEdit}>
                  Editar
                </button>
              ) : null}
              {onBack ? (
                <button type="button" className="btn-ghost" onClick={onBack} disabled={busy}>
                  Voltar para lista
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>
      {stats.length ? (
        <dl className="nd-stats">
          {stats.map((stat) => (
            <div className="nd-stat" key={stat.label}>
              <dt>{stat.label}</dt>
              <dd title={typeof stat.value === 'string' ? stat.value : undefined}>{stat.value ?? '—'}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}

/** Card "Segurança e ações sensíveis" (só edição), longe do botão Salvar. */
export function UserSecurityZone({ isSelf = false, onSetPassword, onDelete, busy = false }) {
  return (
    <section className="nd-card nd-danger-zone nd-security" aria-labelledby="nd-security-title">
      <div className="nd-card-head">
        <h2 id="nd-security-title" className="nd-card-title">
          Segurança e ações sensíveis
        </h2>
      </div>
      <div className="nd-dz-row">
        <div>
          <h3 className="nd-row-title">Definir nova senha</h3>
          <p className="nd-row-sub">
            A senha atual deixa de valer assim que você salvar. Avise a pessoa por um canal seguro.
          </p>
        </div>
        <button type="button" className="btn-ghost" onClick={onSetPassword} disabled={busy}>
          Definir nova senha
        </button>
      </div>
      {!isSelf && onDelete ? (
        <div className="nd-dz-row">
          <div>
            <h3 className="nd-row-title">Remover usuário</h3>
            <p className="nd-row-sub">
              Remove o acesso e os vínculos com unidades parceiras. Esta ação não pode ser desfeita.
            </p>
          </div>
          <button
            type="button"
            className="btn-ghost btn-danger nd-btn-danger-outline"
            onClick={onDelete}
            disabled={busy}
          >
            Remover usuário
          </button>
        </div>
      ) : null}
    </section>
  );
}

/**
 * Diálogo "Definir nova senha": grava na hora (onSubmit), separado do formulário principal,
 * com validação (mínimo de 6 caracteres + confirmação) e uma etapa de confirmação.
 */
export function UserPasswordDialog({ open, userName, onClose, onSubmit }) {
  const uid = useId();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [step, setStep] = useState('form');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPassword('');
    setConfirmation('');
    setErrors({});
    setServerError('');
    setStep('form');
    setBusy(false);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (ev) => {
      if (ev.key === 'Escape' && !busy) onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const pwId = uid + '-pw';
  const confirmId = uid + '-confirm';

  const goConfirm = (ev) => {
    ev.preventDefault();
    const next = validateNewPassword(password, confirmation);
    setErrors(next);
    setServerError('');
    if (Object.keys(next).length) {
      document.getElementById(next.password ? pwId : confirmId)?.focus();
      return;
    }
    setStep('confirm');
  };

  const save = async () => {
    setBusy(true);
    setServerError('');
    try {
      await onSubmit?.(password);
    } catch (err) {
      setServerError(err?.message || 'Não foi possível definir a nova senha.');
      setStep('form');
      setBusy(false);
    }
  };

  return (
    <div className="app-dialog-backdrop" role="presentation" onClick={busy ? undefined : onClose}>
      <div
        className="app-dialog nd-pw-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={uid + '-title'}
        onClick={(ev) => ev.stopPropagation()}
      >
        <header className="app-dialog-head">
          <div className="app-dialog-head-copy">
            <h2 id={uid + '-title'}>Definir nova senha</h2>
          </div>
          <ModalCloseButton onClick={busy ? undefined : onClose} />
        </header>

        {step === 'form' ? (
          <form noValidate onSubmit={goConfirm}>
            <div className="app-dialog-body nd-pw-body">
              <p className="nd-pw-lead">
                Para <strong>{userName}</strong>. A senha atual deixa de valer assim que você salvar.
              </p>
              {serverError ? (
                <p className="nd-empty-inline nd-empty-inline--error" role="alert">
                  {serverError}
                </p>
              ) : null}
              <label className="nd-pw-field" htmlFor={pwId}>
                <span>Nova senha</span>
                <PasswordInput
                  id={pwId}
                  value={password}
                  onChange={setPassword}
                  autoComplete="new-password"
                  aria-invalid={errors.password ? 'true' : undefined}
                  aria-describedby={errors.password ? pwId + '-error' : pwId + '-hint'}
                />
                {errors.password ? (
                  <NdFieldError id={pwId + '-error'} message={errors.password} />
                ) : (
                  <small id={pwId + '-hint'} className="nd-field-hint">
                    Mínimo de {USER_PASSWORD_MIN} caracteres.
                  </small>
                )}
              </label>
              <label className="nd-pw-field" htmlFor={confirmId}>
                <span>Confirmar nova senha</span>
                <PasswordInput
                  id={confirmId}
                  value={confirmation}
                  onChange={setConfirmation}
                  autoComplete="new-password"
                  aria-invalid={errors.confirmation ? 'true' : undefined}
                  aria-describedby={errors.confirmation ? confirmId + '-error' : undefined}
                />
                <NdFieldError id={confirmId + '-error'} message={errors.confirmation} />
              </label>
            </div>
            <footer className="app-dialog-actions">
              <button type="button" className="app-dialog-btn app-dialog-btn--ghost" onClick={onClose}>
                Cancelar
              </button>
              <button type="submit" className="app-dialog-btn app-dialog-btn--confirm">
                Continuar
              </button>
            </footer>
          </form>
        ) : (
          <>
            <div className="app-dialog-body">
              <p>
                Definir nova senha para <strong>{userName}</strong>? A senha atual deixa de valer na hora.
                Avise a pessoa por um canal seguro.
              </p>
            </div>
            <footer className="app-dialog-actions">
              <button
                type="button"
                className="app-dialog-btn app-dialog-btn--ghost"
                onClick={() => setStep('form')}
                disabled={busy}
              >
                Voltar
              </button>
              <button
                type="button"
                className="app-dialog-btn app-dialog-btn--confirm"
                onClick={save}
                disabled={busy}
                autoFocus
              >
                {busy ? 'Salvando…' : 'Definir nova senha'}
              </button>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
