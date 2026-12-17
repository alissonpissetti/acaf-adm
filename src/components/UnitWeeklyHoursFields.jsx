import { useEffect, useRef, useState } from 'react';
import {
  WEEKDAY_LABELS,
  WEEKDAY_ORDER,
  formatWeeklyScheduleSummary,
  isWeeklyScheduleComplete,
} from '../utils/weeklySchedule.js';
import { formatCompactWeeklySummary } from '../utils/weeklyScheduleSummary.js';

const DAY_TITLE = {
  mon: 'Segunda',
  tue: 'Terça',
  wed: 'Quarta',
  thu: 'Quinta',
  fri: 'Sexta',
  sat: 'Sábado',
  sun: 'Domingo',
};

export function UnitWeeklyHoursFields({
  value,
  onChange,
  disabled = false,
  collapsible = false,
  expanded: expandedProp,
  onExpandedChange,
  embedded = false,
  /** 'nd': tabela do padrão nd-* com ids, erros por campo, resumo e atalho "Copiar segunda para dias úteis". */
  layout,
  /** Mapa field -> mensagem (ex.: { 'hours-sat-close': '…' }). */
  errors = {},
}) {
  const complete = isWeeklyScheduleComplete(value);
  const initialized = useRef(false);
  const [expandedInternal, setExpandedInternal] = useState(() => !complete);
  const expanded = expandedProp ?? expandedInternal;
  const setExpanded = onExpandedChange ?? setExpandedInternal;

  useEffect(() => {
    if (!collapsible || expandedProp !== undefined || initialized.current) return;
    initialized.current = true;
    setExpanded(!complete);
  }, [collapsible, complete, expandedProp, setExpanded]);

  const patchDay = (day, patch) => {
    onChange({
      ...value,
      [day]: { ...value[day], ...patch },
    });
  };

  const toggleExpanded = () => {
    if (!collapsible) return;
    setExpanded(!expanded);
  };

  const editor = (
    <div className="weekly-hours-table">
      <div className="weekly-hours-table-head">
        <span>Dia</span>
        <span>Abre</span>
        <span>Fecha</span>
        <span>Fechado</span>
      </div>
      {WEEKDAY_ORDER.map((day) => {
        const row = value[day];
        return (
          <div key={day} className="weekly-hours-table-row">
            <span className="weekly-hours-day">{WEEKDAY_LABELS[day]}</span>
            <input
              type="time"
              value={row.open}
              onChange={(e) => patchDay(day, { open: e.target.value })}
              disabled={disabled || row.closed}
              required={!row.closed}
            />
            <input
              type="time"
              value={row.close}
              onChange={(e) => patchDay(day, { close: e.target.value })}
              disabled={disabled || row.closed}
              required={!row.closed}
            />
            <label className="weekly-hours-closed">
              <input
                type="checkbox"
                checked={row.closed}
                onChange={(e) => patchDay(day, { closed: e.target.checked })}
                disabled={disabled}
              />
              <span>Fechado</span>
            </label>
          </div>
        );
      })}
    </div>
  );

  if (layout === 'nd') {
    const fid = (field) => 'unit-field-' + field;
    const eid = (field) => 'unit-field-' + field + '-error';
    const copyMondayToWeekdays = () => {
      const mon = value.mon;
      onChange({
        ...value,
        tue: { ...mon },
        wed: { ...mon },
        thu: { ...mon },
        fri: { ...mon },
      });
    };
    return (
      <div className="nd-hours">
        <div className="nd-hours-head">
          <p className="nd-hours-summary">
            <span className="nd-hours-summary-label">Resumo:</span> {formatCompactWeeklySummary(value)}
          </p>
          <button type="button" className="btn-ghost btn-sm" onClick={copyMondayToWeekdays} disabled={disabled}>
            Copiar segunda para dias úteis
          </button>
        </div>
        <div className="weekly-hours-table nd-hours-table" role="group" aria-label="Horário de funcionamento">
          <div className="weekly-hours-table-head" aria-hidden="true">
            <span>Dia</span>
            <span>Abre</span>
            <span>Fecha</span>
            <span>Fechado</span>
          </div>
          {WEEKDAY_ORDER.map((day) => {
            const row = value[day];
            const openKey = 'hours-' + day + '-open';
            const closeKey = 'hours-' + day + '-close';
            const dayLabel = DAY_TITLE[day];
            return (
              <div key={day} className={row.closed ? 'weekly-hours-table-row is-closed' : 'weekly-hours-table-row'}>
                <span className="weekly-hours-day nd-hours-day">{dayLabel}</span>
                <div className="nd-hours-cell">
                  <input
                    type="time"
                    id={fid(openKey)}
                    aria-label={'Abertura de ' + dayLabel}
                    aria-invalid={errors[openKey] ? 'true' : undefined}
                    aria-describedby={errors[openKey] ? eid(openKey) : undefined}
                    value={row.open}
                    onChange={(e) => patchDay(day, { open: e.target.value })}
                    disabled={disabled || row.closed}
                  />
                  {errors[openKey] ? (
                    <small id={eid(openKey)} className="nd-field-error">
                      {errors[openKey]}
                    </small>
                  ) : null}
                </div>
                <div className="nd-hours-cell">
                  <input
                    type="time"
                    id={fid(closeKey)}
                    aria-label={'Fechamento de ' + dayLabel}
                    aria-invalid={errors[closeKey] ? 'true' : undefined}
                    aria-describedby={errors[closeKey] ? eid(closeKey) : undefined}
                    value={row.close}
                    onChange={(e) => patchDay(day, { close: e.target.value })}
                    disabled={disabled || row.closed}
                  />
                  {errors[closeKey] ? (
                    <small id={eid(closeKey)} className="nd-field-error">
                      {errors[closeKey]}
                    </small>
                  ) : null}
                </div>
                <label className="weekly-hours-closed">
                  <input
                    type="checkbox"
                    checked={row.closed}
                    onChange={(e) => patchDay(day, { closed: e.target.checked })}
                    disabled={disabled}
                  />
                  <span>Fechado</span>
                </label>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (!collapsible) {
    return (
      <div className={embedded ? 'weekly-hours weekly-hours-embedded' : 'weekly-hours field-span-full'}>
        {!embedded ? <h3 className="address-fields-title">Horário de funcionamento</h3> : null}
        {editor}
      </div>
    );
  }

  return (
    <div
      className={`weekly-hours field-span-full address-fields-collapsible ${expanded ? 'is-expanded' : 'is-collapsed'}`}
    >
      <button
        type="button"
        className="collapsible-header"
        onClick={toggleExpanded}
        aria-expanded={expanded}
      >
        <span className="collapsible-header-main">
          <strong>Horário de funcionamento</strong>
          {!expanded ? (
            <span className="collapsible-summary">{formatWeeklyScheduleSummary(value)}</span>
          ) : null}
        </span>
        <span className="collapsible-chevron" aria-hidden>
          {expanded ? '▾' : '▸'}
        </span>
      </button>
      {expanded ? editor : null}
    </div>
  );
}
