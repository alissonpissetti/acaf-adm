import { useEffect, useMemo, useRef, useState } from 'react';

const CHART_W = 720;
const CHART_H = 300;
const PAD = { top: 20, right: 16, bottom: 44, left: 48 };
const DEFAULT_MONTHS_BACK = 6;
const DEFAULT_MONTHS_FORWARD = 6;

const COLOR_RETURNING = '#4f6bed';
const COLOR_NEW = '#f97316';

function formatPtNumber(n) {
  if (n == null || Number.isNaN(Number(n))) return '—';
  return new Intl.NumberFormat('pt-BR').format(Number(n));
}

function formatMonthLabel(monthKey) {
  if (!/^\d{4}-\d{2}$/.test(String(monthKey))) return monthKey;
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 15).toLocaleDateString('pt-BR', {
    month: 'short',
    year: '2-digit',
  });
}

function currentMonthKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function addMonthsToKey(monthKey, delta) {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function defaultMonthRange(anchorMonth = currentMonthKey()) {
  return {
    from: addMonthsToKey(anchorMonth, -DEFAULT_MONTHS_BACK),
    to: addMonthsToKey(anchorMonth, DEFAULT_MONTHS_FORWARD),
  };
}

function monthRangeFromHistory(monthlyHistory, anchorMonth = currentMonthKey()) {
  const rows = monthlyHistory ?? [];
  const withData = rows.filter(
    (r) => (r.totalHolders ?? 0) > 0 || (r.snapshotPeak ?? 0) > 0,
  );
  if (!withData.length) return defaultMonthRange(anchorMonth);

  const keys = withData.map((r) => r.monthKey).sort();
  const first = keys[0];
  const last = keys[keys.length - 1];
  const to = last > anchorMonth ? last : addMonthsToKey(anchorMonth, 2);
  const from = addMonthsToKey(first, -1);
  const capFrom = addMonthsToKey(anchorMonth, -DEFAULT_MONTHS_BACK);
  const capTo = addMonthsToKey(anchorMonth, DEFAULT_MONTHS_FORWARD);
  return {
    from: from < capFrom ? capFrom : from,
    to: to > capTo ? capTo : to,
  };
}

function monthKeysBetween(from, to) {
  const keys = [];
  let cursor = from;
  while (cursor <= to) {
    keys.push(cursor);
    cursor = addMonthsToKey(cursor, 1);
  }
  return keys;
}

function mergeHistoryForRange(history, from, to) {
  const byMonth = new Map((history ?? []).map((row) => [row.monthKey, row]));
  return monthKeysBetween(from, to).map((monthKey) => {
    const row = byMonth.get(monthKey);
    return {
      monthKey,
      newHolders: row?.newHolders ?? 0,
      returningHolders: row?.returningHolders ?? 0,
      totalHolders: row?.totalHolders ?? 0,
      snapshotPeak: row?.snapshotPeak ?? null,
    };
  });
}

export function PayingLivesMonthlyBarChart({ monthlyHistory = [] }) {
  const anchor = currentMonthKey();
  const defaults = useMemo(
    () => monthRangeFromHistory(monthlyHistory, anchor),
    [monthlyHistory, anchor],
  );
  const [fromMonth, setFromMonth] = useState(defaults.from);
  const [toMonth, setToMonth] = useState(defaults.to);
  const autoPeriodRef = useRef(false);

  useEffect(() => {
    const withData = (monthlyHistory ?? []).some(
      (r) => (r.totalHolders ?? 0) > 0 || (r.snapshotPeak ?? 0) > 0,
    );
    if (!withData) {
      autoPeriodRef.current = false;
      return;
    }
    if (autoPeriodRef.current) return;
    autoPeriodRef.current = true;
    const next = monthRangeFromHistory(monthlyHistory, anchor);
    setFromMonth(next.from);
    setToMonth(next.to);
  }, [monthlyHistory, anchor]);

  const from = fromMonth > toMonth ? toMonth : fromMonth;
  const to = fromMonth > toMonth ? fromMonth : toMonth;

  const rows = useMemo(
    () => mergeHistoryForRange(monthlyHistory, from, to),
    [monthlyHistory, from, to],
  );

  const hasAnyInPeriod = rows.some((r) => r.totalHolders > 0 || (r.snapshotPeak ?? 0) > 0);
  const hasAnyEver = (monthlyHistory ?? []).some(
    (r) => (r.totalHolders ?? 0) > 0 || (r.snapshotPeak ?? 0) > 0,
  );
  const showCompactChart = rows.length > 12;
  const chartRows = useMemo(() => {
    if (!showCompactChart) return rows;
    const active = rows.filter((r) => r.totalHolders > 0 || (r.snapshotPeak ?? 0) > 0);
    if (active.length) return active;
    return rows.slice(-6);
  }, [rows, showCompactChart]);

  const chart = useMemo(() => {
    if (!chartRows.length) return null;

    const yMax = Math.max(
      1,
      ...chartRows.map((r) => Math.max(r.totalHolders, r.snapshotPeak ?? 0)),
    );
    const innerW = CHART_W - PAD.left - PAD.right;
    const innerH = CHART_H - PAD.top - PAD.bottom;
    const slot = innerW / Math.max(1, chartRows.length);
    const barW = Math.min(48, slot * 0.62);

    const yAt = (v) => PAD.top + innerH - (v / yMax) * innerH;

    const bars = chartRows.map((row, i) => {
      const cx = PAD.left + slot * i + slot / 2;
      const ret = row.returningHolders;
      const neu = row.newHolders;
      let retH = (ret / yMax) * innerH;
      let neuH = (neu / yMax) * innerH;
      if (ret > 0 && retH < 3) retH = 3;
      if (neu > 0 && neuH < 3) neuH = 3;
      const baseY = PAD.top + innerH;
      return {
        monthKey: row.monthKey,
        cx,
        barW,
        retY: baseY - retH,
        retH,
        neuY: baseY - retH - neuH,
        neuH,
        total: row.totalHolders,
        ret,
        neu,
        snapshotPeak: row.snapshotPeak,
        peakY: row.snapshotPeak != null ? yAt(row.snapshotPeak) : null,
      };
    });

    const yTicks = 4;
    const yTickValues = Array.from({ length: yTicks + 1 }, (_, i) =>
      Math.round((yMax * i) / yTicks),
    );

    return { bars, yMax, yTickValues, yAt, innerH };
  }, [chartRows]);

  return (
    <div className="acaf-lives-chart acaf-lives-chart--monthly-bars">
      <div className="acaf-lives-chart__toolbar">
        <div className="acaf-lives-chart__head">
          <h3 className="acaf-lives-chart__title">Evolução das vidas</h3>
          <p className="acaf-lives-chart__subtitle">
            Barras empilhadas por mês civil (Brasília).{' '}
            <span className="acaf-lives-chart__legend-inline">
              <span className="acaf-lives-chart__swatch acaf-lives-chart__swatch--new" /> Novos (1º check-in){' '}
              <span className="acaf-lives-chart__swatch acaf-lives-chart__swatch--returning" /> Recorrentes
            </span>
          </p>
        </div>
        <div className="acaf-lives-chart__controls-row">
          <div className="acaf-lives-chart__period">
            <input
              type="month"
              className="acaf-lives-chart__period-input"
              value={fromMonth}
              onChange={(e) => setFromMonth(e.target.value)}
              aria-label="Mês inicial"
            />
            <span className="acaf-lives-chart__period-sep">—</span>
            <input
              type="month"
              className="acaf-lives-chart__period-input"
              value={toMonth}
              onChange={(e) => setToMonth(e.target.value)}
              aria-label="Mês final"
            />
          </div>
        </div>
      </div>

      {!hasAnyEver ? (
        <p className="muted acaf-lives-chart--empty">
          Sem check-ins de plano no histórico. Os meses passam a aparecer conforme titulares forem registrados no log.
        </p>
      ) : !hasAnyInPeriod ? (
        <p className="muted acaf-lives-chart--empty">
          Nenhuma vida no intervalo selecionado. Ajuste os meses acima — há registros em outros períodos.
        </p>
      ) : null}

      {showCompactChart && hasAnyInPeriod ? (
        <p className="muted acaf-lives-chart__range-hint">
          Intervalo longo: o gráfico mostra só os meses com movimento. Use a tabela abaixo para o período completo.
        </p>
      ) : null}

      {chart && hasAnyInPeriod ? (
        <div className="acaf-lives-chart__plot-wrap">
          <svg
            className="acaf-lives-chart__svg"
            viewBox={`0 0 ${CHART_W} ${CHART_H}`}
            role="img"
            aria-label="Gráfico mensal de vidas pagantes: novos e recorrentes"
          >
            {chart.yTickValues.map((v) => (
              <g key={`y-${v}`}>
                <line
                  x1={PAD.left}
                  x2={CHART_W - PAD.right}
                  y1={chart.yAt(v)}
                  y2={chart.yAt(v)}
                  className="acaf-lives-chart__grid"
                />
                <text
                  x={PAD.left - 8}
                  y={chart.yAt(v) + 4}
                  className="acaf-lives-chart__axis-y"
                  textAnchor="end"
                >
                  {formatPtNumber(v)}
                </text>
              </g>
            ))}

            {chart.bars.map((bar) => (
              <g key={bar.monthKey}>
                {bar.retH > 0 ? (
                  <rect
                    x={bar.cx - bar.barW / 2}
                    y={bar.retY}
                    width={bar.barW}
                    height={bar.retH}
                    className="acaf-lives-chart__bar-returning"
                    rx={3}
                  >
                    <title>
                      {formatMonthLabel(bar.monthKey)} — recorrentes: {formatPtNumber(bar.ret)}
                    </title>
                  </rect>
                ) : null}
                {bar.neuH > 0 ? (
                  <rect
                    x={bar.cx - bar.barW / 2}
                    y={bar.neuY}
                    width={bar.barW}
                    height={bar.neuH}
                    className="acaf-lives-chart__bar-new"
                    rx={3}
                  >
                    <title>
                      {formatMonthLabel(bar.monthKey)} — novos (1º check-in): {formatPtNumber(bar.neu)}
                    </title>
                  </rect>
                ) : null}
                {bar.snapshotPeak != null && bar.snapshotPeak > bar.total && bar.peakY != null ? (
                  <line
                    x1={bar.cx - bar.barW / 2 - 4}
                    x2={bar.cx + bar.barW / 2 + 4}
                    y1={bar.peakY}
                    y2={bar.peakY}
                    className="acaf-lives-chart__snapshot-peak"
                  />
                ) : null}
                {bar.total > 0 ? (
                  <text
                    x={bar.cx}
                    y={Math.min(bar.neuY, bar.retY) - 6}
                    className="acaf-lives-chart__bar-total"
                    textAnchor="middle"
                  >
                    {formatPtNumber(bar.total)}
                  </text>
                ) : null}
                <text
                  x={bar.cx}
                  y={CHART_H - PAD.bottom + 18}
                  className="acaf-lives-chart__axis-x"
                  textAnchor="middle"
                >
                  {formatMonthLabel(bar.monthKey)}
                </text>
              </g>
            ))}
          </svg>
        </div>
      ) : null}

      <div className="acaf-lives-chart__legend">
        <span className="acaf-lives-chart__legend-item">
          <span className="acaf-lives-chart__swatch acaf-lives-chart__swatch--new" />
          Novos — 1º check-in de plano na plataforma naquele mês
        </span>
        <span className="acaf-lives-chart__legend-item">
          <span className="acaf-lives-chart__swatch acaf-lives-chart__swatch--returning" />
          Recorrentes — titular já tinha check-in de plano em meses anteriores
        </span>
        <span className="acaf-lives-chart__legend-item muted">
          Traço fino: pico gravado nos snapshots diários (KPI oficial de repasse), quando maior que a soma do log.
        </span>
      </div>

      {rows.length ? (
        <div className="acaf-lives-month-table-wrap">
          <table className="acaf-lives-month-table">
            <caption className="sr-only">Histórico mensal de vidas pagantes</caption>
            <thead>
              <tr>
                <th scope="col">Mês</th>
                <th scope="col">Novos</th>
                <th scope="col">Recorrentes</th>
                <th scope="col">Total</th>
                <th scope="col">Pico snapshot</th>
              </tr>
            </thead>
            <tbody>
              {[...rows].reverse().filter((row) => row.totalHolders > 0 || (row.snapshotPeak ?? 0) > 0).map((row) => (
                <tr key={row.monthKey}>
                  <td>{formatMonthLabel(row.monthKey)}</td>
                  <td>{formatPtNumber(row.newHolders)}</td>
                  <td>{formatPtNumber(row.returningHolders)}</td>
                  <td>
                    <strong>{formatPtNumber(row.totalHolders)}</strong>
                  </td>
                  <td className="muted">
                    {row.snapshotPeak != null ? formatPtNumber(row.snapshotPeak) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}