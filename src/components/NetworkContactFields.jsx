import { formatMobilePhoneInput } from '../utils/person.js';

/**
 * Contato operacional único da rede: responsável, e-mail, WhatsApp (SMS onboarding + app).
 */
function ContactFieldsBody({
  name,
  email,
  phoneDisplay,
  onNameChange,
  onEmailChange,
  onPhoneChange,
  commercialOwnerName,
  disabled,
}) {
  return (
    <div className="form-grid-inner network-contact-panel__grid">
      {commercialOwnerName ? (
        <label className="field-span-2">
          <span>Responsável comercial (CRM)</span>
          <input className="input" value={commercialOwnerName} readOnly disabled />
        </label>
      ) : null}
      <label className="field-span-2">
        <span>Responsável no portal</span>
        <input
          className="input"
          type="text"
          autoComplete="name"
          placeholder="Quem responde pelo parceiro no dia a dia"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          disabled={disabled}
        />
      </label>
      <label>
        <span>E-mail</span>
        <input
          className="input"
          type="email"
          autoComplete="email"
          placeholder="Convites e boas-vindas do portal"
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          disabled={disabled}
        />
      </label>
      <label>
        <span>WhatsApp / celular</span>
        <input
          className="input"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="(00) 00000-0000"
          value={phoneDisplay}
          onChange={(e) => onPhoneChange(formatMobilePhoneInput(e.target.value))}
          disabled={disabled}
        />
      </label>
    </div>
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
  disabled = false,
  variant = 'default',
}) {
  if (variant === 'plain') {
    return (
      <div className="partner-edit-field-panel network-contact-fields-plain">
        <h4 className="partner-edit-subsection-title">Contato operacional</h4>
        <ContactFieldsBody
          name={name}
          email={email}
          phoneDisplay={phoneDisplay}
          onNameChange={onNameChange}
          onEmailChange={onEmailChange}
          onPhoneChange={onPhoneChange}
          commercialOwnerName={commercialOwnerName}
          disabled={disabled}
        />
      </div>
    );
  }

  return (
    <section className="form-section field-span-full network-contact-panel">
      <h3 className="form-section-title">Contato da rede</h3>
      <p className="muted network-contact-panel__lead">
        Um único contato para toda a academia: convites do portal parceiro, SMS de onboarding e WhatsApp no app.
        Não repita por unidade — edite aqui na rede.
      </p>
      <ContactFieldsBody
        name={name}
        email={email}
        phoneDisplay={phoneDisplay}
        onNameChange={onNameChange}
        onEmailChange={onEmailChange}
        onPhoneChange={onPhoneChange}
        commercialOwnerName={commercialOwnerName}
        disabled={disabled}
      />
    </section>
  );
}