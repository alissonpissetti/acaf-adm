import { Plus } from 'lucide-react';
import { NdChip } from '../networks/NetworkDetailParts.jsx';
import { initialsOf } from '../../utils/networkDetailFormat.js';

export { NdChip };

/** Rótulo de campo com marcação de obrigatório (*) ou "(opcional)". */
export function NdLabelText({ children, required = false, optional = false }) {
  return (
    <span>
      {children}
      {required ? (
        <span className="nd-req" aria-hidden="true">
          {' '}
          *
        </span>
      ) : null}
      {optional ? <span className="nd-opt"> (opcional)</span> : null}
    </span>
  );
}

/** Mensagem de erro abaixo do campo (usar com aria-describedby no input). */
export function NdFieldError({ id, message }) {
  if (!message) return null;
  return (
    <small id={id} className="nd-field-error">
      {message}
    </small>
  );
}

/** Switch acessível (button role="switch") — substitui pares de botões de estado. */
export function NdSwitch({ id, checked, onChange, label, hint, disabled = false, onLabel, offLabel }) {
  const labelId = id ? id + '-label' : undefined;
  const hintId = hint && id ? id + '-hint' : undefined;
  return (
    <div className="nd-switch">
      <button
        type="button"
        id={id}
        role="switch"
        className="nd-switch-track"
        aria-checked={checked ? 'true' : 'false'}
        aria-labelledby={labelId}
        aria-describedby={hintId}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
      >
        <span className="nd-switch-thumb" aria-hidden="true" />
      </button>
      <div className="nd-switch-text">
        <span id={labelId} className="nd-switch-label">
          {label}
          {onLabel || offLabel ? (
            <span className="nd-switch-state">{checked ? onLabel : offLabel}</span>
          ) : null}
        </span>
        {hint ? (
          <span id={hintId} className="nd-switch-hint">
            {hint}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** Selo "Salva na hora" para painéis com gravação imediata. */
export function NdInstantBadge({ text = 'Alterações nesta aba são gravadas na hora, sem precisar de "Salvar".' }) {
  return (
    <p className="nd-instant">
      <NdChip tone="muted" dot={false}>
        Salva na hora
      </NdChip>
      <span>{text}</span>
    </p>
  );
}

/**
 * Cabeçalho de identidade da unidade (criação e edição), no padrão nd-hero das redes.
 * mode: 'create' | 'edit'
 */
export function UnitDetailHeader({
  mode = 'edit',
  name,
  networkName,
  isHealth = false,
  copy,
  coverSrc,
  chips = [],
  stats = [],
  steps = [],
  formId,
  busy = false,
  submitLabel,
  backLabel,
  onBackToNetwork,
  onBackToList,
}) {
  const isCreate = mode === 'create';
  const eyebrowNoun = isHealth
    ? isCreate
      ? 'Novo ponto de atendimento'
      : 'Ponto de atendimento'
    : isCreate
      ? 'Nova unidade'
      : 'Unidade';
  const crumbCurrent = isCreate ? copy?.unitCreateBreadcrumb ?? 'Nova unidade' : name;
  return (
    <section className="nd-hero" aria-labelledby="nd-unit-title">
      <div className="nd-hero-top">
        <nav className="breadcrumbs nd-breadcrumbs" aria-label="Navegação">
          <span className="breadcrumb-item">
            {onBackToList ? (
              <button type="button" className="breadcrumb-link" onClick={onBackToList}>
                Parceiros
              </button>
            ) : (
              <span>Parceiros</span>
            )}
            <span className="breadcrumb-sep" aria-hidden="true">
              /
            </span>
          </span>
          <span className="breadcrumb-item">
            {onBackToNetwork ? (
              <button type="button" className="breadcrumb-link" onClick={onBackToNetwork}>
                {networkName}
              </button>
            ) : (
              <span>{networkName}</span>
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
          {isCreate ? 'Nova' : 'Editando'}
        </NdChip>
      </div>
      <div className="nd-hero-main">
        <div className={isCreate ? 'nd-logo nd-logo--new' : 'nd-logo nd-logo--cover'} aria-hidden="true">
          {isCreate ? (
            <Plus size={22} aria-hidden="true" />
          ) : coverSrc ? (
            <img src={coverSrc} alt="" />
          ) : (
            initialsOf(name)
          )}
        </div>
        <div className="nd-id">
          <span className="nd-eyebrow">
            {eyebrowNoun} · {networkName}
          </span>
          <h1 id="nd-unit-title" className="nd-title">
            {isCreate ? copy?.unitCreateTitle ?? 'Adicionar unidade' : name}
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
        <div className="nd-actions nd-actions--unit">
          <button type="submit" form={formId} className="btn-primary" disabled={busy}>
            {busy ? (isCreate ? 'Cadastrando…' : 'Salvando…') : submitLabel}
          </button>
          {onBackToNetwork ? (
            <button type="button" className="btn-ghost" onClick={onBackToNetwork} disabled={busy}>
              {backLabel}
            </button>
          ) : null}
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

/** Resumo de erros logo abaixo do cabeçalho (role="alert"). */
export function UnitErrorSummary({ errors = [], serverError = '', onGoTo, tabLabelOf }) {
  if (!errors.length && !serverError) return null;
  if (!errors.length) {
    return (
      <div className="nd-error-summary" role="alert">
        {serverError}
      </div>
    );
  }
  const n = errors.length;
  return (
    <div className="nd-error-summary" role="alert">
      <strong>
        Revise {n === 1 ? '1 campo' : n + ' campos'} antes de salvar:
      </strong>{' '}
      <ul className="nd-error-summary-list">
        {errors.map((err) => (
          <li key={err.field}>
            <button type="button" className="nd-error-link" onClick={() => onGoTo?.(err)}>
              {err.label}
            </button>
            {tabLabelOf ? <span className="nd-error-tab"> ({tabLabelOf(err.tab)})</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Barra fixa no rodapé com o estado das alterações. */
export function UnitSaveBar({
  visible,
  dirty = true,
  busy = false,
  formId,
  submitLabel = 'Salvar alterações',
  onDiscard,
  discardLabel = 'Descartar',
  statusText,
  busyLabel = 'Salvando…',
  className = '',
}) {
  if (!visible) return null;
  return (
    <div className={('nd-savebar ' + className).trim()} role="region" aria-label="Alterações">
      <span className="nd-savebar-status" aria-live="polite">
        {statusText ?? (dirty ? <b>● Alterações não salvas</b> : 'Tudo salvo')}
      </span>
      {onDiscard ? (
        <button type="button" className="btn-ghost" onClick={onDiscard} disabled={busy}>
          {discardLabel}
        </button>
      ) : null}
      <button type="submit" form={formId} className="btn-primary" disabled={busy}>
        {busy ? busyLabel : submitLabel}
      </button>
    </div>
  );
}

/** Zona de exclusão separada do botão Salvar. */
export function UnitDangerZone({ title, text, buttonLabel, onDelete, busy = false }) {
  return (
    <section className="nd-card nd-danger-zone" aria-labelledby="nd-danger-title">
      <div>
        <h2 id="nd-danger-title" className="nd-row-title">
          {title}
        </h2>
        <p className="nd-row-sub">{text}</p>
      </div>
      <button type="button" className="btn-ghost btn-danger nd-btn-danger-outline" onClick={onDelete} disabled={busy}>
        {buttonLabel}
      </button>
    </section>
  );
}
