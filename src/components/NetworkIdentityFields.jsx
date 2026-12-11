import { partnerVerticalCopy } from '../utils/partnerVerticalCopy.js';

function VerticalHint({ movlyVertical }) {
  if (movlyVertical === 'health') {
    return (
      <>
        <strong>Saúde</strong> — clínicas e profissionais: agenda, consultas agendadas e portal parceiro (sem planos)
        de assinatura.
      </>
    );
  }
  return (
    <>
      <strong>Wellness</strong> — academias e bem-estar: planos, diárias e programação no portal parceiro.
    </>
  );
}

export function NetworkIdentityFields({
  networkName,
  onNetworkNameChange,
  movlyVertical,
  onMovlyVerticalChange,
  logoSlot,
  disabled = false,
  nameLabel = 'Nome comercial',
  autoFocusName = false,
  requiredName = true,
}) {
  const copy = partnerVerticalCopy(movlyVertical);
  const isHealth = movlyVertical === 'health';

  return (
    <div className="network-identity-block">
      <div className="network-identity-primary">
        <label className="network-identity-name">
          <span>{nameLabel}</span>
          <input
            className="input"
            value={networkName}
            onChange={(e) => onNetworkNameChange(e.target.value)}
            placeholder={copy.namePlaceholder}
            required={requiredName}
            disabled={disabled}
            autoFocus={autoFocusName}
          />
        </label>

        <fieldset className="network-identity-vertical-field" disabled={disabled}>
          <legend>Vertical Movly</legend>
          <div className="network-identity-vertical-toggle" role="group" aria-label="Vertical Movly">
            <button
              type="button"
              className={`btn-ghost btn-sm${!isHealth ? ' is-active' : ''}`}
              aria-pressed={!isHealth}
              onClick={() => onMovlyVerticalChange('fitness')}
            >
              Wellness
            </button>
            <button
              type="button"
              className={`btn-ghost btn-sm${isHealth ? ' is-active' : ''}`}
              aria-pressed={isHealth}
              onClick={() => onMovlyVerticalChange('health')}
            >
              Saúde
            </button>
          </div>
          <p className="network-identity-vertical-hint">
            <VerticalHint movlyVertical={movlyVertical} />
          </p>
        </fieldset>
      </div>

      <div className="network-identity-logo">{logoSlot}</div>
    </div>
  );
}