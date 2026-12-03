import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCompanyMonthlyStatement, listCompanyMembershipFees, listNetworkMembershipFees } from '../api/admin.js';
import { formatDate, formatDateTime, formatMoney, statusClass, statusLabel } from '../utils/finance.js';
import { CompanyStatementMonthDetail } from './CompanyStatementMonthDetail.jsx';
import { InvoiceMonthChipRail } from './InvoiceMonthChipRail.jsx';

const INVOICE_STATUS_LABEL = {
  paid: 'Fechada',
  open: 'Em aberto',
};

function formatMonthKey(monthKey) {
  const [year, month] = String(monthKey ?? '').split('-');
  if (!year || !month) return monthKey ?? '—';
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

function loadFees(payerKind, payerId) {
  if (payerKind === 'company') return listCompanyMembershipFees(payerId);
  return listNetworkMembershipFees(payerId);
}

function isZeroCostInvoice(invoice) {
  if (!invoice) return false;
  return Number(invoice.totalAmount) <= 0 || Number(invoice.activeEmployees) <= 0;
}

function chipStatusForGroup(group) {
  const invoice = group.invoice;
  const receivables = group.receivables ?? [];
  const financeOk =
    receivables.length > 0 && group.totalPaidAmount >= group.totalReceivableAmount - 0.01;

  if (financeOk) return { statusLabel: 'Quitado', isPaid: true };
  if (invoice?.status === 'paid' && isZeroCostInvoice(invoice)) {
    return { statusLabel: 'Sem custos', isPaid: true };
  }
  if (invoice?.status === 'paid') return { statusLabel: 'Fechada', isPaid: true };
  if (invoice) {
    return {
      statusLabel: INVOICE_STATUS_LABEL[invoice.status] ?? invoice.status,
      isPaid: invoice.status === 'paid',
    };
  }
  if (receivables.length > 0) {
    return { statusLabel: statusLabel(receivables[0].status), isPaid: false };
  }
  return { statusLabel: 'Sem fatura', isPaid: false };
}

function chipAmountForGroup(group, showInvoice) {
  const invoice = group.invoice;
  if (showInvoice && invoice) return formatMoney(invoice.totalAmount);
  if (group.totalReceivableAmount > 0) return formatMoney(group.totalReceivableAmount);
  if (invoice) return formatMoney(invoice.totalAmount);
  return '—';
}

export function PayerMembershipFeesSection({
  payerKind,
  payerId,
  showInvoice = false,
  includeUsageDetail = false,
}) {
  const [months, setMonths] = useState([]);
  const [selectedMonthKey, setSelectedMonthKey] = useState('');
  const [usageDetail, setUsageDetail] = useState(null);
  const [loadingUsage, setLoadingUsage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const selectedGroup = useMemo(
    () => months.find((g) => g.monthKey === selectedMonthKey) ?? null,
    [months, selectedMonthKey],
  );

  const chipItems = useMemo(
    () =>
      months.map((group) => {
        const { statusLabel: chipStatus, isPaid } = chipStatusForGroup(group);
        return {
          monthKey: group.monthKey,
          amountLabel: chipAmountForGroup(group, showInvoice),
          statusLabel: chipStatus,
          isPaid,
        };
      }),
    [months, showInvoice],
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setSelectedMonthKey('');
    setUsageDetail(null);
    loadFees(payerKind, payerId)
      .then((rows) => {
        if (cancelled) return;
        const list = Array.isArray(rows) ? rows : [];
        setMonths(list);
        if (list[0]) setSelectedMonthKey(list[0].monthKey);
      })
      .catch((err) => {
        if (!cancelled) {
          setMonths([]);
          setError(err.message || 'Não foi possível carregar o extrato de mensalidades.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [payerKind, payerId]);

  useEffect(() => {
    if (!includeUsageDetail || payerKind !== 'company' || !selectedMonthKey) {
      setUsageDetail(null);
      return;
    }
    let cancelled = false;
    setLoadingUsage(true);
    getCompanyMonthlyStatement(payerId, selectedMonthKey)
      .then((detail) => {
        if (!cancelled) setUsageDetail(detail);
      })
      .catch(() => {
        if (!cancelled) setUsageDetail(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingUsage(false);
      });
    return () => {
      cancelled = true;
    };
  }, [includeUsageDetail, payerKind, payerId, selectedMonthKey]);

  const reloadUsageDetail = () => {
    if (!includeUsageDetail || payerKind !== 'company' || !selectedMonthKey) return;
    getCompanyMonthlyStatement(payerId, selectedMonthKey)
      .then(setUsageDetail)
      .catch(() => {});
  };

  return (
    <section className="panel payer-membership-fees-panel payer-membership-fees-panel--portal">
      <div className="panel-header payer-membership-fees-panel__head">
        <div>
          <h2>Extrato de mensalidades</h2>
          <p className="panel-subtitle muted">
            Navegue pelos meses acima; o detalhe financeiro ocupa a largura abaixo.
          </p>
        </div>
        <Link to="/m/financeiro/contas-receber" className="panel-meta payer-membership-fees-panel__link">
          Contas a receber →
        </Link>
      </div>
      <div className="panel-body panel-body-flush payer-membership-fees-panel__body">
        {error ? <div className="alert-banner alert-banner-error">{error}</div> : null}
        {loading ? <p className="muted payer-membership-fees-loading">Carregando extrato…</p> : null}
        {!loading && !error && months.length === 0 ? (
          <p className="empty-state payer-membership-fees-empty">Nenhum lançamento para este cadastro.</p>
        ) : null}
        {!loading && months.length > 0 ? (
          <>
            <div className="payer-membership-fees-rail-wrap">
              <InvoiceMonthChipRail
                items={chipItems}
                selectedMonthKey={selectedMonthKey}
                onSelect={setSelectedMonthKey}
              />
            </div>
            {selectedGroup ? (
              <PayerMembershipFeeMonthDetail group={selectedGroup} showInvoice={showInvoice} />
            ) : (
              <p className="empty-state payer-membership-fees-empty">Selecione um mês acima.</p>
            )}
            {includeUsageDetail && payerKind === 'company' && selectedMonthKey ? (
              <div className="payer-membership-fees-usage-wrap">
                {loadingUsage && !usageDetail ? (
                  <p className="muted payer-membership-fees-loading">Carregando fatura e uso…</p>
                ) : null}
                {usageDetail ? (
                  <CompanyStatementMonthDetail
                    companyId={payerId}
                    detail={usageDetail}
                    onRefresh={reloadUsageDetail}
                  />
                ) : !loadingUsage ? (
                  <p className="muted payer-membership-fees-empty">
                    Sem detalhe de uso para este mês.
                  </p>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </section>
  );
}

function PayerMembershipFeeMonthDetail({ group, showInvoice }) {
  const invoice = group.invoice;
  const receivables = group.receivables ?? [];
  const primary = receivables[0];
  const invoicePaid = invoice?.status === 'paid';
  const financeOk =
    receivables.length > 0 && group.totalPaidAmount >= group.totalReceivableAmount - 0.01;

  let headlineStatus;
  const zeroCost = invoice && isZeroCostInvoice(invoice);

  if (financeOk) {
    headlineStatus = <span className="badge badge-success">Quitado no financeiro</span>;
  } else if (invoicePaid && zeroCost) {
    headlineStatus = <span className="badge badge-success">Sem custos — quitada</span>;
  } else if (invoicePaid && receivables.length === 0) {
    headlineStatus = <span className="badge badge-muted">Fatura paga — sem recebível</span>;
  } else if (invoice) {
    headlineStatus = (
      <span className={`badge ${invoice.status === 'paid' ? 'badge-success' : 'badge-muted'}`}>
        Fatura {INVOICE_STATUS_LABEL[invoice.status] ?? invoice.status}
      </span>
    );
  } else if (primary) {
    headlineStatus = (
      <span className={statusClass(primary.status)}>{statusLabel(primary.status)}</span>
    );
  } else {
    headlineStatus = <span className="muted">Sem lançamentos</span>;
  }

  return (
    <section
      className={`payer-membership-fee-detail${financeOk ? ' payer-membership-fee-detail--settled' : ''}`}
      aria-label={`Detalhe ${formatMonthKey(group.monthKey)}`}
    >
      <div className="payer-membership-fee-detail__head">
        <div>
          <p className="payer-membership-fee-detail__eyebrow">Mês de referência</p>
          <h3 className="payer-membership-fee-detail__title">{formatMonthKey(group.monthKey)}</h3>
          {invoice ? (
            <p className="muted payer-membership-fee-detail__sub">
              {invoice.activeEmployees} colaborador(es) na fatura
            </p>
          ) : null}
        </div>
        <div className="payer-membership-fee-detail__badges">{headlineStatus}</div>
      </div>

      <dl className="payer-membership-fee-detail__kpis">
        {showInvoice ? (
          <div>
            <dt>Fatura benefício</dt>
            <dd>{invoice ? formatMoney(invoice.totalAmount) : '—'}</dd>
          </div>
        ) : null}
        <div>
          <dt>A receber</dt>
          <dd>{group.totalReceivableAmount > 0 ? formatMoney(group.totalReceivableAmount) : '—'}</dd>
        </div>
        <div>
          <dt>Liquidado</dt>
          <dd>{group.totalPaidAmount > 0 ? formatMoney(group.totalPaidAmount) : '—'}</dd>
        </div>
        {invoice && !receivables.length && !invoicePaid ? (
          <div className="payer-membership-fee-detail__hint-cell">
            <dt>Financeiro</dt>
            <dd className="muted">Recebível ao concluir o pagamento</dd>
          </div>
        ) : null}
      </dl>

      {receivables.length > 0 ? (
        <div className="table-wrap payer-membership-fee-detail__table-wrap">
          <table className="data-table data-table-enterprise data-table-compact payer-membership-fees-table">
            <thead>
              <tr>
                <th>Status</th>
                <th className="col-money">Valor</th>
                <th>Vencimento</th>
                <th>Liquidação</th>
                <th>Descrição</th>
              </tr>
            </thead>
            <tbody>
              {receivables.map((row) => (
                <tr key={row.id}>
                  <td>
                    <span className={statusClass(row.status)}>{statusLabel(row.status)}</span>
                  </td>
                  <td className="col-money">{formatMoney(row.amount)}</td>
                  <td>{formatDate(row.dueDate)}</td>
                  <td>{row.settledAt ? formatDateTime(row.settledAt) : '—'}</td>
                  <td>{row.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : invoicePaid && zeroCost ? (
        <p className="muted payer-membership-fee-detail__foot-note">
          Nenhum colaborador faturável neste mês — registro encerrado automaticamente, sem cobrança.
        </p>
      ) : invoicePaid ? (
        <p className="muted payer-membership-fee-detail__foot-note">
          Fatura quitada — conferir sincronização em contas a receber se o valor não aparecer acima.
        </p>
      ) : invoice ? (
        <p className="muted payer-membership-fee-detail__foot-note">
          Fatura em aberto — o recebível será gerado ao concluir o pagamento.
        </p>
      ) : null}
    </section>
  );
}