import { useEffect, useState } from 'react';
import { fetchUserSavedPaymentMethods } from '../api/users.js';
import { formatDate } from '../utils/finance.js';
import { NdChip, NdCount } from './networks/NetworkDetailParts.jsx';

function expiryLabel(row) {
  const month = String(row.expiryMonth ?? '').padStart(2, '0');
  const year = String(row.expiryYear ?? '');
  if (!row.expiryMonth && !year) return '—';
  return month + '/' + (year.length >= 4 ? year.slice(-2) : year);
}

/** Bloco "Cartões salvos" da aba Pagamentos (somente leitura). */
export function UserSavedPaymentMethodsSection({ userId }) {
  const [holderName, setHolderName] = useState('');
  const [methods, setMethods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchUserSavedPaymentMethods(userId)
      .then((data) => {
        if (cancelled) return;
        setHolderName(data?.holderName ?? '');
        setMethods(Array.isArray(data?.methods) ? data.methods : []);
      })
      .catch((err) => {
        if (!cancelled) {
          setMethods([]);
          setError(err.message || 'Não foi possível carregar os cartões.');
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
    <section className="nd-sub nd-pay-block" aria-labelledby="user-pay-cards-title">
      <div className="nd-pay-head">
        <h3 id="user-pay-cards-title" className="nd-sub-title nd-sub-title--inline">
          Cartões salvos
          {!loading && !error ? (
            <NdCount total={methods.length} nounSingular="cartão" nounPlural="cartões" />
          ) : null}
        </h3>
        {holderName && methods.length ? (
          <span className="nd-row-sub">
            Titular Movly: <strong>{holderName}</strong>
          </span>
        ) : null}
      </div>
      {loading ? <p className="nd-empty-inline">Carregando cartões…</p> : null}
      {error ? <p className="nd-empty-inline nd-empty-inline--error">{error}</p> : null}
      {!loading && !error && methods.length === 0 ? (
        <p className="nd-empty-inline">Nenhum cartão salvo.</p>
      ) : null}
      {!loading && !error && methods.length > 0 ? (
        <div className="nd-table-wrap">
          <table className="nd-table">
            <thead>
              <tr>
                <th scope="col">Cartão</th>
                <th scope="col">Nome no cartão</th>
                <th scope="col">Validade</th>
                <th scope="col">Uso</th>
                <th scope="col">Cadastrado em</th>
              </tr>
            </thead>
            <tbody>
              {methods.map((row) => (
                <tr key={row.id}>
                  <td className="nd-td-main">
                    <strong>
                      {[row.brand, row.lastFour ? '···· ' + row.lastFour : ''].filter(Boolean).join(' ') || '—'}
                    </strong>
                  </td>
                  <td data-label="Nome no cartão">{row.holderName || '—'}</td>
                  <td data-label="Validade">{expiryLabel(row)}</td>
                  <td data-label="Uso">
                    {row.isDefault || row.usedForSubscription ? (
                      <span className="nd-chips nd-chips--inline">
                        {row.isDefault ? (
                          <NdChip tone="muted" dot={false}>
                            Principal
                          </NdChip>
                        ) : null}
                        {row.usedForSubscription ? (
                          <NdChip tone="muted" dot={false}>
                            Mensalidade
                          </NdChip>
                        ) : null}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td data-label="Cadastrado em">{formatDate(row.addedAt?.slice(0, 10))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
