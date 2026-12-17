import { useEffect, useState } from 'react';
import { fetchUserTransactions } from '../api/users.js';
import { formatDate, formatMoney } from '../utils/finance.js';
import { NdChip } from './networks/NetworkDetailParts.jsx';

const STATUS = {
  pending: { label: 'Pendente', tone: 'warning' },
  in_progress: { label: 'Em andamento', tone: 'warning' },
  completed: { label: 'Concluída', tone: 'success' },
  failed: { label: 'Falhou', tone: 'danger' },
  cancelled: { label: 'Cancelada', tone: 'muted' },
};

const KIND_LABELS = {
  connect_subscription: 'Assinatura Movly',
  connect_plan_upgrade: 'Upgrade de plano',
  connect_plan_downgrade: 'Downgrade de plano',
  connect_one_off: 'Cobrança avulsa',
  product_sale: 'Venda',
};

function displayProductCopy(text) {
  if (!text) return text;
  return String(text)
    .replaceAll('Movly Connect', 'Movly')
    .replaceAll('Assinatura Connect', 'Assinatura Movly')
    .replaceAll('Upgrade Connect', 'Upgrade Movly');
}

/** Bloco "Transações" (recolhido) da aba Pagamentos — detalhes técnicos do gateway. */
export function UserTransactionsSection({ userId }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchUserTransactions(userId)
      .then((list) => {
        if (!cancelled) setRows(Array.isArray(list) ? list : []);
      })
      .catch((err) => {
        if (!cancelled) {
          setRows([]);
          setError(err.message || 'Não foi possível carregar as transações.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const summary = loading
    ? 'Carregando…'
    : error
      ? 'Erro ao carregar'
      : (rows.length === 1 ? '1 transação' : rows.length + ' transações') + ' · detalhes técnicos do gateway';

  return (
    <section className="nd-sub nd-pay-block" aria-labelledby="user-pay-tx-title">
      <details className="nd-details nd-inline-details">
        <summary>
          <span id="user-pay-tx-title" className="nd-sub-title nd-sub-title--inline">
            Transações
          </span>
          <span className="nd-summary-meta">{summary}</span>
          <span className="nd-caret" aria-hidden="true">
            <span className="nd-caret-show">Mostrar ▾</span>
            <span className="nd-caret-hide">Ocultar ▴</span>
          </span>
        </summary>
        <div className="nd-inline-details-body">
          {loading ? <p className="nd-empty-inline nd-empty-inline--flush">Carregando transações…</p> : null}
          {error ? <p className="nd-empty-inline nd-empty-inline--flush nd-empty-inline--error">{error}</p> : null}
          {!loading && !error && rows.length === 0 ? (
            <p className="nd-empty-inline nd-empty-inline--flush">Nenhuma transação.</p>
          ) : null}
          {!loading && !error && rows.length > 0 ? (
            <div className="nd-table-wrap">
              <table className="nd-table">
                <thead>
                  <tr>
                    <th scope="col">Criada em</th>
                    <th scope="col">Tipo</th>
                    <th scope="col">Descrição</th>
                    <th scope="col" className="nd-num">
                      Valor
                    </th>
                    <th scope="col">Status</th>
                    <th scope="col" className="nd-num">
                      Tentativas gateway
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const status = STATUS[row.status] ?? { label: row.status ?? '—', tone: 'muted' };
                    return (
                      <tr key={row.id}>
                        <td data-label="Criada em">{formatDate(row.createdAt?.slice?.(0, 10) ?? row.createdAt)}</td>
                        <td data-label="Tipo">{KIND_LABELS[row.kind] ?? row.kind ?? '—'}</td>
                        <td className="nd-td-main">{displayProductCopy(row.description) || '—'}</td>
                        <td data-label="Valor" className="nd-num">
                          {formatMoney(row.amountTotal)}
                        </td>
                        <td data-label="Status">
                          <NdChip tone={status.tone}>{status.label}</NdChip>
                        </td>
                        <td data-label="Tentativas gateway" className="nd-num">
                          {Array.isArray(row.gatewayAttempts) ? row.gatewayAttempts.length : 0}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </details>
    </section>
  );
}
