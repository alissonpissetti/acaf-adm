import { Fragment, useEffect, useState } from 'react';
import {
  forceRemoveCompanyEmployee,
  getCompanyMonthlyStatementEmployeeCheckIns,
} from '../api/admin.js';
import { formatDateTime, formatMoney } from '../utils/finance.js';
import { appConfirm } from './confirm/appConfirm.js';
import { CompanyInvoicePaymentBar } from './CompanyInvoicePaymentBar.jsx';

const INVOICE_STATUS_LABEL = {
  paid: 'Paga',
  open: 'Em aberto',
};

function invoiceStatusLabel(invoice) {
  if (!invoice) return '—';
  if (invoice.status === 'paid') {
    const zero = Number(invoice.totalAmount) <= 0 || Number(invoice.activeEmployees) <= 0;
    return zero ? 'Sem custos' : INVOICE_STATUS_LABEL.paid;
  }
  return INVOICE_STATUS_LABEL[invoice.status] ?? invoice.status;
}

function formatMonthKey(monthKey) {
  const [year, month] = String(monthKey ?? '').split('-');
  if (!year || !month) return monthKey ?? '—';
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

function invoiceStatusClass(status) {
  return status === 'paid' ? 'badge badge-success' : 'badge badge-muted';
}

function checkInTypeLabel(type) {
  if (type === 'connect_member') return 'Plano';
  if (type === 'daily_pass') return 'Diária';
  return type ?? '—';
}

function formatCheckInWhen(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatCard({ label, value, hint }) {
  return (
    <article className="company-statement-stat">
      <span className="company-statement-stat-label">{label}</span>
      <strong className="company-statement-stat-value">{value}</strong>
      {hint ? <span className="company-statement-stat-hint">{hint}</span> : null}
    </article>
  );
}

export function CompanyStatementMonthDetail({ companyId, detail, onRefresh }) {
  const { invoice, billing, usage } = detail;
  const invoiceBilling = usage.invoiceBilling;
  const benefit = billing.corporateBenefitPerMonth;
  const billed = billing.companyTotalAmount;
  const usageEmployeeTotal = usage.byPlan.reduce((s, p) => s + p.employeeCount, 0);
  const usageBenefitProjection = billing.byPlan.reduce((s, p) => s + p.estimatedCompanyAmount, 0);

  const [expandedEmployeeId, setExpandedEmployeeId] = useState(null);
  const [loadingEmployeeId, setLoadingEmployeeId] = useState(null);
  const [checkInsByEmployee, setCheckInsByEmployee] = useState({});
  const [checkInsError, setCheckInsError] = useState('');
  const [forceRemoveBusyId, setForceRemoveBusyId] = useState(null);
  const [forceRemoveMessage, setForceRemoveMessage] = useState('');

  useEffect(() => {
    setExpandedEmployeeId(null);
    setCheckInsByEmployee({});
    setCheckInsError('');
  }, [detail.monthKey]);

  const toggleEmployeeCheckIns = async (employeeId) => {
    if (expandedEmployeeId === employeeId) {
      setExpandedEmployeeId(null);
      return;
    }
    setExpandedEmployeeId(employeeId);
    setCheckInsError('');
    if (checkInsByEmployee[employeeId]) return;

    setLoadingEmployeeId(employeeId);
    try {
      const data = await getCompanyMonthlyStatementEmployeeCheckIns(
        companyId,
        detail.monthKey,
        employeeId,
      );
      setCheckInsByEmployee((prev) => ({ ...prev, [employeeId]: data }));
    } catch (err) {
      setCheckInsError(err.message || 'Não foi possível carregar os check-ins.');
    } finally {
      setLoadingEmployeeId(null);
    }
  };

  const peopleColSpan = 7;

  const handleForceRemove = async (row) => {
    const ok = await appConfirm({
      title: 'Remover conta da empresa (força)',
      message: `Isso remove ${row.name} desta empresa e apaga no Movly app os dados de uso (plano Connect, check-ins e diárias emitidas) vinculados a este cadastro. O usuário na plataforma (CPF/e-mail) permanece para um novo vínculo. Continuar?`,
      confirmLabel: 'Remover em força',
      cancelLabel: 'Cancelar',
      tone: 'danger',
    });
    if (!ok) return;

    setForceRemoveBusyId(row.employeeId);
    setForceRemoveMessage('');
    setCheckInsError('');
    try {
      const result = await forceRemoveCompanyEmployee(companyId, row.employeeId);
      setForceRemoveMessage(
        result?.purgedConnectData
          ? `${row.name} foi desvinculado(a) e os dados de uso no app foram limpos.`
          : `${row.name} foi desvinculado(a) da empresa (não havia dados de uso no app para limpar).`,
      );
      onRefresh?.();
    } catch (err) {
      setCheckInsError(err.message || 'Não foi possível remover o colaborador.');
    } finally {
      setForceRemoveBusyId(null);
    }
  };

  return (
    <div className="company-monthly-statements-detail company-statement-detail">
      <div className="company-monthly-statements-detail-header">
        <h3>{formatMonthKey(detail.monthKey)}</h3>
        <span className={invoiceStatusClass(invoice.status)}>
          {invoiceStatusLabel(invoice)}
        </span>
      </div>

      <CompanyInvoicePaymentBar
        companyId={companyId}
        monthKey={detail.monthKey}
        invoice={invoice}
        onRefresh={onRefresh}
      />

      <section className="company-statement-block" aria-labelledby="stmt-billing-title">
        <header className="company-statement-block-head">
          <h4 id="stmt-billing-title" className="company-statement-block-title">
            Cobrança (fatura)
          </h4>
          <p className="muted company-statement-block-lead">
            Valor fechado para a empresa pagar. Considera apenas colaboradores <strong>ativos</strong> no RH
            na geração da fatura — não é a mesma contagem da tabela de uso abaixo.
          </p>
        </header>
        <div className="company-statement-stats">
          <StatCard label="Colaboradores na fatura" value={invoice.activeEmployees} />
          <StatCard label="Benefício / colaborador" value={formatMoney(benefit)} />
          <StatCard label="Total a pagar" value={formatMoney(billed)} hint={`Gerada em ${formatDateTime(invoice.generatedAt)}`} />
          <StatCard
            label="Parte estimada dos colaboradores (planos)"
            value={formatMoney(billing.estimatedEmployeeSubscriptionTotal)}
            hint="Quem tem plano no app paga plano − benefício (não entra nesta fatura)."
          />
        </div>
        <p className="company-statement-formula" aria-label="Composição da fatura">
          <span className="company-statement-formula-chip">
            {invoice.activeEmployees} ativo(s)
          </span>
          <span className="company-statement-formula-op">×</span>
          <span className="company-statement-formula-chip">{formatMoney(benefit)}</span>
          <span className="company-statement-formula-op">=</span>
          <strong className="company-statement-formula-total">{formatMoney(billed)}</strong>
        </p>
      </section>

      <section className="company-statement-block" aria-labelledby="stmt-usage-title">
        <header className="company-statement-block-head">
          <h4 id="stmt-usage-title" className="company-statement-block-title">
            Uso no aplicativo
          </h4>
          <p className="muted company-statement-block-lead">
            Todos os colaboradores cadastrados neste mês e quantas vezes usaram plano ou diária (dias-distintos
            com check-in).
          </p>
        </header>
        <div className="company-statement-stats">
          <StatCard label="Colaboradores no extrato" value={usage.totals.employees} />
          <StatCard label="Dias com check-in (plano)" value={usage.totals.memberCheckInDaysInMonth} />
          <StatCard label="Dias com diária" value={usage.totals.dailyPassVisitDaysInMonth} />
        </div>
      </section>

      {billing.byPlan.length > 0 ? (
        <section className="company-statement-block" aria-labelledby="stmt-plan-title">
          <header className="company-statement-block-head">
            <h4 id="stmt-plan-title" className="company-statement-block-title">
              Uso agrupado por plano
            </h4>
            <p className="muted company-statement-block-lead">
              Coluna <strong>Projeção benefício</strong> = {formatMoney(benefit)} × colaboradores na linha (
              {usageEmployeeTotal} no total → {formatMoney(usageBenefitProjection)}). Isso{' '}
              <strong>não substitui</strong> o total da fatura ({formatMoney(billed)}), que usa só ativos na
              fatura.
            </p>
          </header>
          <div className="table-wrap company-statement-table-wrap">
            <table className="data-table data-table-enterprise company-statement-plan-table">
              <thead>
                <tr>
                  <th>Plano no app</th>
                  <th className="col-count" title="Colaboradores neste agrupamento">
                    Colab.
                  </th>
                  <th className="col-count" title="Soma de dias-distintos com check-in de plano">
                    Dias plano
                  </th>
                  <th className="col-count" title="Soma de dias-distintos com diária">
                    Dias diária
                  </th>
                  <th className="col-money" title="Valor de referência do plano Connect">
                    Plano ref.
                  </th>
                  <th className="col-money" title="Benefício corporativo × colaboradores da linha (estimativa)">
                    Projeção benefício
                  </th>
                  <th className="col-money" title="Estimativa do que o colaborador pagaria no app">
                    Projeção colab.
                  </th>
                </tr>
              </thead>
              <tbody>
                {billing.byPlan.map((plan) => (
                  <tr key={plan.subscriptionPlanId ?? 'none'}>
                    <td data-label="Plano">{plan.subscriptionPlanName}</td>
                    <td className="col-count" data-label="Colaboradores">
                      {plan.employeeCount}
                    </td>
                    <td className="col-count" data-label="Dias plano">
                      {plan.sumMemberCheckInDays}
                    </td>
                    <td className="col-count" data-label="Dias diária">
                      {plan.sumDailyPassVisitDays}
                    </td>
                    <td className="col-money" data-label="Plano ref.">
                      {plan.planMonthlyAmount != null ? formatMoney(plan.planMonthlyAmount) : '—'}
                    </td>
                    <td className="col-money" data-label="Projeção benefício">
                      {formatMoney(plan.estimatedCompanyAmount)}
                    </td>
                    <td className="col-money" data-label="Projeção colab.">
                      {plan.employeePortionPerMonth != null
                        ? formatMoney(plan.estimatedEmployeeAmount)
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="company-statement-block" aria-labelledby="stmt-people-title">
        <header className="company-statement-block-head">
          <h4 id="stmt-people-title" className="company-statement-block-title">
            Colaboradores — cobrança e uso
          </h4>
          <p className="muted company-statement-block-lead">
            Todos os cadastrados no mês. <strong>Cobrado</strong> = ativo no RH na regra da fatura (
            {formatMoney(invoiceBilling?.unitAmount ?? benefit)} por linha). Total fechado na fatura:{' '}
            <strong>{formatMoney(invoiceBilling?.invoiceTotalAmount ?? billed)}</strong> (
            {invoiceBilling?.billedEmployeeCount ?? invoice.activeEmployees} na fatura). Clique no nome para
            ver os check-ins do mês.
          </p>
        </header>
        {checkInsError ? <div className="alert-banner alert-banner-error">{checkInsError}</div> : null}
        {forceRemoveMessage ? (
          <div className="alert-banner alert-banner-success">{forceRemoveMessage}</div>
        ) : null}
        <div className="table-wrap company-statement-table-wrap">
          <table className="data-table data-table-enterprise company-statement-people-table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Na fatura</th>
                <th className="col-money">Valor benefício</th>
                <th className="col-count">Dias plano</th>
                <th className="col-count">Dias diária</th>
                <th>Plano app</th>
                <th className="col-actions">Ações</th>
              </tr>
            </thead>
            <tbody>
              {usage.rows.map((row) => {
                const hadUsage =
                  row.memberCheckInDaysInMonth > 0 || row.dailyPassVisitDaysInMonth > 0;
                const included = row.includedInMonthlyInvoice;
                const expanded = expandedEmployeeId === row.employeeId;
                const detail = checkInsByEmployee[row.employeeId];
                return (
                  <Fragment key={row.employeeId}>
                    <tr
                      className={[
                        included
                          ? 'company-statement-row--billed'
                          : hadUsage
                            ? 'company-statement-row--active'
                            : '',
                        expanded ? 'company-statement-row-expanded' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      <td data-label="Nome" className="company-statement-people-name">
                        <button
                          type="button"
                          className={`company-statement-employee-name-btn${expanded ? ' is-open' : ''}`}
                          aria-expanded={expanded}
                          onClick={() => void toggleEmployeeCheckIns(row.employeeId)}
                        >
                          {row.name}
                        </button>
                        {row.email ? (
                          <div className="company-statement-employee-email">{row.email}</div>
                        ) : null}
                      </td>
                      <td data-label="Na fatura">
                        <span className={`badge ${included ? 'badge-success' : 'badge-muted'}`}>
                          {included ? 'Sim' : 'Não'}
                        </span>
                      </td>
                      <td className="col-money" data-label="Valor">
                        {included ? formatMoney(row.invoiceLineAmount) : '—'}
                      </td>
                      <td className="col-count" data-label="Dias plano">
                        {row.memberCheckInDaysInMonth}
                      </td>
                      <td className="col-count" data-label="Dias diária">
                        {row.dailyPassVisitDaysInMonth}
                      </td>
                      <td data-label="Plano app">{row.subscriptionPlanName ?? '—'}</td>
                      <td data-label="Ações" className="col-actions">
                        <button
                          type="button"
                          className="btn-danger btn-sm"
                          disabled={forceRemoveBusyId === row.employeeId}
                          onClick={() => void handleForceRemove(row)}
                        >
                          {forceRemoveBusyId === row.employeeId ? 'Removendo…' : 'Remover conta'}
                        </button>
                      </td>
                    </tr>
                    {expanded ? (
                      <tr className="company-statement-checkins-row">
                        <td colSpan={peopleColSpan}>
                          {loadingEmployeeId === row.employeeId ? (
                            <p className="muted company-statement-checkins-empty">Carregando check-ins…</p>
                          ) : detail?.checkIns?.length ? (
                            <div className="table-wrap company-statement-checkins-inner">
                              <table className="data-table data-table-compact company-statement-checkins-table">
                                <tbody>
                                  {detail.checkIns.map((c) => (
                                    <tr key={c.id}>
                                      <td className="company-statement-checkins-col-when">
                                        {formatCheckInWhen(c.validatedAt)}
                                      </td>
                                      <td>{c.unitName}</td>
                                      <td className="company-statement-checkins-col-type">
                                        <span className="company-statement-checkin-type">
                                          {checkInTypeLabel(c.type)}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : detail ? (
                            <p className="muted company-statement-checkins-empty">
                              Nenhum check-in neste mês.
                            </p>
                          ) : null}
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}