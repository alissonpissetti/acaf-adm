/** Bloco somente leitura no mesmo padrão visual dos labels do formulário. */
export function FormReadonlyPanel({ label, hint, empty, emptyMessage, children, className = '' }) {
  return (
    <div className={`form-readonly-panel field-span-2 ${className}`.trim()}>
      <span className="form-readonly-panel__label">{label}</span>
      {hint ? <p className="muted unit-tab-help form-readonly-panel__hint">{hint}</p> : null}
      {empty ? (
        <p className="form-readonly-panel__empty muted">{emptyMessage}</p>
      ) : (
        <div className="form-readonly-panel__body">{children}</div>
      )}
    </div>
  );
}

export function FormReadonlyRow({ term, children }) {
  return (
    <div className="form-readonly-row">
      <span className="form-readonly-row__term">{term}</span>
      <span className="form-readonly-row__value">{children}</span>
    </div>
  );
}