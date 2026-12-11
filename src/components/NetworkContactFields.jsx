import { formatMobilePhoneInput } from '../utils/person.js';
import { emptyPartnerContactRow } from '../utils/networkPartnerContacts.js';

function PrimaryContactRow({ name, email, phoneDisplay, onNameChange, onEmailChange, onPhoneChange, disabled }) {
  return (
    <li className="network-partner-contacts-compact__row network-partner-contacts-compact__row--primary">
      <input
        className="input network-partner-contacts-compact__input"
        type="text"
        aria-label="Nome do responsável"
        autoComplete="name"
        value={name}
        placeholder="Nome"
        onChange={(e) => onNameChange(e.target.value)}
        disabled={disabled}
      />
      <span className="network-partner-contacts-compact__primary-tag">Principal</span>
      <input
        className="input network-partner-contacts-compact__input"
        type="email"
        aria-label="E-mail"
        autoComplete="email"
        value={email}
        placeholder="E-mail"
        onChange={(e) => onEmailChange(e.target.value)}
        disabled={disabled}
      />
      <input
        className="input network-partner-contacts-compact__input"
        type="tel"
        inputMode="tel"
        aria-label="Telefone"
        autoComplete="tel"
        value={phoneDisplay}
        placeholder="(00) 00000-0000"
        onChange={(e) => onPhoneChange(formatMobilePhoneInput(e.target.value))}
        disabled={disabled}
      />
      <span className="network-partner-contacts-compact__noop" aria-hidden />
    </li>
  );
}

export function NetworkContactFields({
  name,
  email,
  phoneDisplay,
  onNameChange,
  onEmailChange,
  onPhoneChange,
  commercialOwnerName,
  partnerContacts,
  onPartnerContactsChange,
  disabled = false,
  variant = 'default',
}) {
  const rows = partnerContacts?.length ? partnerContacts : [];

  const updateRow = (id, patch) => {
    if (!onPartnerContactsChange) return;
    onPartnerContactsChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const removeRow = (id) => {
    if (!onPartnerContactsChange) return;
    onPartnerContactsChange(rows.filter((row) => row.id !== id));
  };

  const addRow = () => {
    if (!onPartnerContactsChange) return;
    onPartnerContactsChange([...rows, emptyPartnerContactRow()]);
  };

  const table = (
    <>
      {commercialOwnerName ? (
        <p className="network-contact-panel__crm muted">
          Comercial: <strong>{commercialOwnerName}</strong>
        </p>
      ) : null}
      <div className="network-partner-contacts-compact">
        <div className="network-partner-contacts-compact__head" aria-hidden>
          <span>Nome</span>
          <span>Cargo</span>
          <span>E-mail</span>
          <span>Telefone</span>
          <span />
        </div>
        <ul className="network-partner-contacts-compact__rows">
          <PrimaryContactRow
            name={name}
            email={email}
            phoneDisplay={phoneDisplay}
            onNameChange={onNameChange}
            onEmailChange={onEmailChange}
            onPhoneChange={onPhoneChange}
            disabled={disabled}
          />
          {rows.map((row) => (
            <li key={row.id} className="network-partner-contacts-compact__row">
              <input
                className="input network-partner-contacts-compact__input"
                type="text"
                aria-label="Nome"
                value={row.name}
                placeholder="Nome"
                onChange={(e) => updateRow(row.id, { name: e.target.value, source: 'manual' })}
                disabled={disabled}
              />
              <input
                className="input network-partner-contacts-compact__input"
                type="text"
                aria-label="Cargo"
                value={row.role}
                placeholder="Cargo"
                onChange={(e) => updateRow(row.id, { role: e.target.value, source: 'manual' })}
                disabled={disabled}
              />
              <span className="network-partner-contacts-compact__dash muted" aria-hidden>
                —
              </span>
              <div className="network-partner-contacts-compact__phone-wrap">
                <input
                  className="input network-partner-contacts-compact__input network-partner-contacts-compact__input--phone"
                  type="tel"
                  inputMode="tel"
                  aria-label="Telefone"
                  value={row.phoneDisplay || row.phone}
                  placeholder="(00) 00000-0000"
                  onChange={(e) => {
                    const phoneDisplay = formatMobilePhoneInput(e.target.value);
                    updateRow(row.id, {
                      phoneDisplay,
                      phone: phoneDisplay.replace(/\D/g, ''),
                      source: 'manual',
                    });
                  }}
                  disabled={disabled}
                />
                {row.source === 'api' ? <span className="network-partner-contacts-compact__api-tag">API</span> : null}
              </div>
              <button
                type="button"
                className="network-partner-contacts-compact__remove crud-icon-btn"
                onClick={() => removeRow(row.id)}
                disabled={disabled}
                aria-label="Remover linha"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        {onPartnerContactsChange ? (
          <div className="network-partner-contacts-compact__append">
            <button type="button" className="network-partner-contacts-compact__add" onClick={addRow} disabled={disabled}>
              + Linha
            </button>
          </div>
        ) : null}
      </div>
    </>
  );

  if (variant === 'plain') {
    return (
      <div className="partner-edit-field-panel network-contact-fields-plain">
        <h4 className="partner-edit-subsection-title">Contato da rede</h4>
        {table}
      </div>
    );
  }

  return (
    <section className="form-section field-span-full network-contact-panel network-contact-panel--compact">
      <h3 className="form-section-title">Contato da rede</h3>
      {table}
    </section>
  );
}