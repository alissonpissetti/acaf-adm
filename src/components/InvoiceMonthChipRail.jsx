function monthCardParts(monthKey) {
  const [year, month] = String(monthKey ?? '').split('-');
  if (!year || !month) return { shortMonth: '—', year: '' };
  const date = new Date(Number(year), Number(month) - 1, 1);
  const raw = date.toLocaleDateString('pt-BR', { month: 'short' }).replace(/\./g, '');
  return {
    shortMonth: raw.charAt(0).toUpperCase() + raw.slice(1),
    year,
  };
}

function currentMonthKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

/**
 * @param {{
 *   items: Array<{ monthKey: string; amount?: number | null; amountLabel?: string; statusLabel: string; isPaid?: boolean }>;
 *   selectedMonthKey: string;
 *   onSelect: (monthKey: string) => void;
 *   ariaLabel?: string;
 * }} props
 */
export function InvoiceMonthChipRail({
  items,
  selectedMonthKey,
  onSelect,
  ariaLabel = 'Faturas por mês',
}) {
  const current = currentMonthKey();

  return (
    <div className="invoice-month-rail" role="tablist" aria-label={ariaLabel}>
      {items.map((item) => {
        const { shortMonth, year } = monthCardParts(item.monthKey);
        const isSelected = selectedMonthKey === item.monthKey;
        const isCurrent = item.monthKey === current;
        const isClosed = item.isPaid === true;
        return (
          <button
            key={item.monthKey}
            type="button"
            role="tab"
            aria-selected={isSelected}
            className={`invoice-month-chip${isSelected ? ' is-selected' : ''}${
              isCurrent ? ' is-current' : ''
            }${isClosed ? ' is-closed' : ' is-open'}`}
            onClick={() => onSelect(item.monthKey)}
          >
            <span className="invoice-month-chip__month">{shortMonth}</span>
            <span className="invoice-month-chip__year">{year}</span>
            <span className="invoice-month-chip__amount">{item.amountLabel ?? '—'}</span>
            <span
              className={`invoice-month-chip__status${
                isClosed ? ' invoice-month-chip__status--closed' : ''
              }`}
            >
              {item.statusLabel}
            </span>
          </button>
        );
      })}
    </div>
  );
}