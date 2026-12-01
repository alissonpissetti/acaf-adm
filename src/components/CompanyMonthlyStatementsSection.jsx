import { useEffect, useState } from 'react';
import { getCompanyMonthlyStatement, listCompanyMonthlyStatements } from '../api/admin.js';
import { formatMoney } from '../utils/finance.js';
import { CompanyStatementMonthDetail } from './CompanyStatementMonthDetail.jsx';

const INVOICE_STATUS_LABEL = {
  paid: 'Paga',
  open: 'Em aberto',
};

function formatMonthKey(monthKey) {
  const [year, month] = String(monthKey ?? '').split('-');
  if (!year || !month) return monthKey ?? '—';
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

function invoiceStatusClass(status) {
  return status === 'paid' ? 'badge badge-success' : 'badge badge-muted';
}

export function CompanyMonthlyStatementsSection({ companyId }) {
  const [months, setMonths] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState('');
  const [selectedMonthKey, setSelectedMonthKey] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoadingList(true);
    setError('');
    setSelected(null);
    setSelectedMonthKey('');
    listCompanyMonthlyStatements(companyId)
      .then((rows) => {
        if (cancelled) return;
        setMonths(rows);
        if (rows[0]) {
          setSelectedMonthKey(rows[0].monthKey);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setMonths([]);
          setError(err.message || 'Não foi possível carregar o extrato mensal.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });
    return () => {
      cancelled = true;
    };
  }, [companyId]);

  useEffect(() => {
    if (!selectedMonthKey) {
      setSelected(null);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    setError('');
    getCompanyMonthlyStatement(companyId, selectedMonthKey)
      .then((detail) => {
        if (!cancelled) setSelected(detail);
      })
      .catch((err) => {
        if (!cancelled) {
          setSelected(null);
          setError(err.message || 'Não foi possível carregar o detalhe do mês.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [companyId, selectedMonthKey]);

  const reloadDetail = () => {
    const key = selectedMonthKey;
    if (!key) return;
    getCompanyMonthlyStatement(companyId, key)
      .then(setSelected)
      .catch(() => {});
  };

  return (
    <section className="panel company-monthly-statements-panel">
      <div className="panel-header">
        <div>
          <h2>Fatura e uso mensal</h2>
          <p className="panel-subtitle">
            Meses encerrados: cobrança do benefício (fatura) e uso no app. A fatura usa colaboradores{' '}
            <strong>ativos no RH</strong>; o uso lista todos os cadastrados no mês.
          </p>
        </div>
      </div>
      <div className="panel-body">
        {error ? <div className="alert-banner alert-banner-error">{error}</div> : null}

        {loadingList ? (
          <p className="muted">Carregando meses disponíveis…</p>
        ) : months.length === 0 ? (
          <p className="empty-state">
            Nenhum mês encerrado com fatura registrada. O mês em curso aparece aqui após o encerramento.
          </p>
        ) : (
          <div className="company-monthly-statements-layout company-monthly-statements-layout--stack">
            <div className="company-statement-month-picker">
              <h3 className="company-statement-month-picker-title">Meses</h3>
              <div className="table-wrap">
                <table className="data-table data-table-compact data-table-enterprise company-monthly-statements-table">
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th className="col-count" title="Colaboradores ativos na fatura">
                        Ativos
                      </th>
                      <th className="col-money">Fatura</th>
                      <th className="col-status">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {months.map((row) => (
                      <tr
                        key={row.monthKey}
                        className={
                          selectedMonthKey === row.monthKey
                            ? 'company-monthly-statements-row-selected data-table-row-clickable'
                            : 'data-table-row-clickable'
                        }
                        onClick={() => setSelectedMonthKey(row.monthKey)}
                      >
                        <td>{formatMonthKey(row.monthKey)}</td>
                        <td className="col-count">{row.activeEmployees}</td>
                        <td className="col-money">{formatMoney(row.totalAmount)}</td>
                        <td className="col-status">
                          <span className={invoiceStatusClass(row.status)}>
                            {INVOICE_STATUS_LABEL[row.status] ?? row.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {loadingDetail && !selected ? (
              <p className="muted">Carregando detalhe do mês…</p>
            ) : null}

            {selected ? (
              <CompanyStatementMonthDetail
                companyId={companyId}
                detail={selected}
                onRefresh={reloadDetail}
              />
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}