import { useEffect, useState } from 'react';
import { fetchUserConnectBillingStatement } from '../api/users.js';
import { formatDate, formatMoney } from '../utils/finance.js';
import { NdChip, NdCount } from './networks/NetworkDetailParts.jsx';

const STATUS = {
  paid: { label: 'Pago', tone: 'success' },
  pending: { label: 'Pendente', tone: 'warning' },
  failed: { label: 'Falhou', tone: 'danger' },
};

function displayProductCopy(text) {
  if (!text) return text;
  return String(text)
    .replaceAll('Movly Connect', 'Movly')
    .replaceAll('Assinatura Connect', 'Assinatura Movly')
    .replaceAll('Upgrade Connect', 'Upgrade Movly');
}

/** Bloco "Extrato de pagamentos" da aba Pagamentos (somente leitura). */
export function UserConnectBillingSection({ userId }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchUserConnectBillingStatement(userId)
      .then((rows) => {
        if (!cancelled) setEntries(Array.isArray(rows) ? rows : []);
      })
      .catch((err) => {
        if (!cancelled) {
          setEntries([]);
          setError(err.message || 'Não foi possível carregar o extrato.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return (
    <section className="nd-sub nd-pay-block" aria-labelledby="user-pay-billing-title">
      <div className="nd-pay-head">
        <h3 id="user-pay-billing-title" className="nd-sub-title nd-sub-title--inline">
          Extrato de pagamentos
          {!loading && !error ? (
            <NdCount total={entries.length} nounSingular="cobrança" nounPlural="cobranças" />
          ) : null}
        </h3>
      </div>
      {loading ? <p className="nd-empty-inline">Carregando extrato…</p> : null}
      {error ? <p className="nd-empty-inline nd-empty-inline--error">{error}</p> : null}
      {!loading && !error && entries.length === 0 ? <p className="nd-empty-inline">Nenhuma cobrança.</p> : null}
      {!loading && !error && entries.length > 0 ? (
        <div className="nd-table-wrap">
          <table className="nd-table">
            <thead>
              <tr>
                <th scope="col">Data</th>
                <th scope="col">Descrição</th>
                <th scope="col" className="nd-num">
                  Valor
                </th>
                <th scope="col">Status</th>
                <th scope="col">Compensação</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((row) => {
                const status = STATUS[row.status] ?? { label: row.status ?? '—', tone: 'muted' };
                return (
                  <tr key={row.id}>
                    <td data-label="Data">{formatDate(row.occurredAt?.slice(0, 10))}</td>
                    <td className="nd-td-main">{displayProductCopy(row.description) || '—'}</td>
                    <td data-label="Valor" className="nd-num">
                      {formatMoney(row.amount)}
                    </td>
                    <td data-label="Status">
                      <NdChip tone={status.tone}>{status.label}</NdChip>
                    </td>
                    <td data-label="Compensação">{formatDate(row.compensationAt?.slice(0, 10))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
