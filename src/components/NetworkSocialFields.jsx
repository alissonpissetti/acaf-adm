const SOCIAL_FIELDS = [
  { key: 'website', label: 'Site', placeholder: 'https://academia.com.br', fullWidth: true },
  { key: 'instagram', label: 'Instagram', placeholder: '@academia ou URL' },
  { key: 'facebook', label: 'Facebook', placeholder: 'facebook.com/academia' },
  { key: 'tiktok', label: 'TikTok', placeholder: '@academia' },
  { key: 'youtube', label: 'YouTube', placeholder: 'youtube.com/@academia' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'linkedin.com/company/academia' },
];

function SocialFieldsBody({ value, onChange, disabled, singleColumn = false }) {
  const setField = (key, next) => {
    onChange({ ...value, [key]: next });
  };

  return (
    <div className={`form-grid-inner${singleColumn ? ' partner-social-fields--stacked' : ''}`}>
      {SOCIAL_FIELDS.map((field) => (
        <label
          key={field.key}
          className={
            !singleColumn && field.fullWidth
              ? 'field-span-full'
              : !singleColumn && field.span === 2
                ? 'field-span-2'
                : undefined
          }
        >
          <span>{field.label}</span>
          <input
            className="input"
            value={value[field.key] ?? ''}
            onChange={(e) => setField(field.key, e.target.value)}
            placeholder={field.placeholder}
            disabled={disabled}
          />
        </label>
      ))}
    </div>
  );
}

export function NetworkSocialFields({ value, onChange, disabled = false, variant = 'default' }) {
  if (variant === 'plain') {
    return (
      <div className="partner-edit-field-panel network-social-fields-plain">
        <h4 className="partner-edit-subsection-title">Presença online</h4>
        <p className="muted partner-social-plain-hint">
          Links no app e materiais. WhatsApp fica no contato ao lado.
        </p>
        <SocialFieldsBody value={value} onChange={onChange} disabled={disabled} singleColumn />
      </div>
    );
  }

  return (
    <section className="form-section field-span-full network-social-panel">
      <h3 className="form-section-title">Presença online</h3>
      <p className="muted unit-tab-help">Links públicos no app e materiais. WhatsApp fica em Contato da rede.</p>
      <SocialFieldsBody value={value} onChange={onChange} disabled={disabled} />
    </section>
  );
}
