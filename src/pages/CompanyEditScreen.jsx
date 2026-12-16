import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Building2,
  Calendar,
  ChevronRight,
  Copy,
  Mail,
  Phone,
  Search,
  Trash2,
  UserCog,
  Users,
} from 'lucide-react';
import { CrudRowMenu } from '../components/crud/CrudRowMenu.jsx';
import { CrudAlerts } from '../components/crud/CrudAlerts.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { CrudPagination } from '../components/crud/CrudListToolbar.jsx';
import { CompanyManagersField } from '../components/CompanyManagersField.jsx';
import { PayerMembershipFeesSection } from '../components/PayerMembershipFeesSection.jsx';
import { CompanyUsageSection } from '../components/companies/CompanyUsageSection.jsx';
import { CompanyManagerOnboardingPanel } from '../components/companies/CompanyManagerOnboardingPanel.jsx';
import {
  getCompany,
  updateCompanyStatus,
  deleteCompany,
  forceDeleteCompany,
  removeCompanyEmployee,
  patchCompanyBenefitBounds,
} from '../api/admin.js';
import { appConfirm } from '../components/confirm/appConfirm.js';
import {
  companyDisplayName,
  companyInitials,
  companySecondaryName,
  paginateItems,
  personInitials,
  sortPeopleByName,
} from '../utils/companiesList.js';

const EMPLOYEE_PAGE_SIZE = 20;

const COMPANY_TABS = [
  { id: 'cadastral', label: 'Cadastral', shortLabel: 'Cadastro' },
  { id: 'extrato', label: 'Extrato', shortLabel: 'Extrato' },
  { id: 'uso', label: 'Check-ins / uso', shortLabel: 'Uso' },
  { id: 'gestores', label: 'Gestores', shortLabel: 'Gestores' },
  { id: 'colaboradores', label: 'Colaboradores', shortLabel: 'Time' },
];

const COMPANY_TAB_IDS = new Set(COMPANY_TABS.map((tab) => tab.id));

const STATUS_LABEL = {
  pending: 'Pendente',
  active: 'Ativa',
  suspended: 'Suspensa',
};

const STATUS_CLASS = {
  pending: 'badge badge-warning',
  active: 'badge badge-success',
  suspended: 'badge badge-muted',
};

const EMPLOYEE_STATUS_LABEL = {
  pending: 'Pendente',
  invited: 'Convite enviado',
  active: 'Ativo',
  inactive: 'Inativo',
};

const EMPLOYEE_STATUS_CLASS = {
  pending: 'badge badge-warning',
  invited: 'badge badge-muted',
  active: 'badge badge-success',
  inactive: 'badge badge-muted',
};

function countManagers(company) {
  if (!company) return 0;
  if (Array.isArray(company.managers)) return company.managers.length;
  return company.managers ?? 0;
}

function countEmployees(company) {
  if (!company) return 0;
  if (Array.isArray(company.employees)) return company.employees.length;
  return company.employees ?? 0;
}

function formatDate(value) {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(value));
  } catch {
    return '—';
  }
}

function formatPhoneDisplay(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function employeeMatchesSearch(employee, query) {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return true;
  return (
    employee.name.toLowerCase().includes(trimmed) ||
    employee.email.toLowerCase().includes(trimmed) ||
    (employee.mobilePhone ?? '').toLowerCase().includes(trimmed)
  );
}

function CompanyDetailFact({ icon: Icon, label, children }) {
  if (children == null || children === '') return null;
  return (
    <div className="company-detail-fact">
      <dt className="company-detail-fact-dt">
        <Icon size={14} aria-hidden="true" />
        {label}
      </dt>
      <dd className="company-detail-fact-dd">{children}</dd>
    </div>
  );
}

function CompanyEmployeeCard({
  employee,
  busy,
  canRemove,
  menuOpen,
  onMenuToggle,
  onMenuClose,
  onView,
  onRemove,
}) {
  const rowClickable = Boolean(onView);

  return (
    <li
      className="company-employee-row"
      onClick={rowClickable ? onView : undefined}
      onKeyDown={(ev) => {
        if (!rowClickable) return;
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          onView();
        }
      }}
      role={rowClickable ? 'button' : undefined}
      tabIndex={rowClickable ? 0 : undefined}
    >
      <div className="company-employee-row-main">
        <div className="company-employee-avatar" aria-hidden="true">
          {personInitials(employee.name)}
        </div>
        <div className="company-employee-main">
          <div className="company-employee-title-row">
            <strong className="company-employee-name">{employee.name}</strong>
            <span
              className={`company-employee-status-inline ${EMPLOYEE_STATUS_CLASS[employee.status] ?? 'badge badge-muted'}`}
            >
              {EMPLOYEE_STATUS_LABEL[employee.status] ?? employee.status}
            </span>
          </div>
          <span className="company-employee-meta">
            <span className="company-employee-meta-line">{employee.email}</span>
            {employee.mobilePhone ? (
              <span className="company-employee-meta-line">
                {formatPhoneDisplay(employee.mobilePhone)}
              </span>
            ) : null}
          </span>
        </div>
      </div>

      <div className="company-employee-row-side">
        <span
          className={`company-employee-status-badge ${EMPLOYEE_STATUS_CLASS[employee.status] ?? 'badge badge-muted'}`}
        >
          {EMPLOYEE_STATUS_LABEL[employee.status] ?? employee.status}
        </span>
        <div className="company-employee-actions company-employee-actions--desktop">
          {onView ? (
            <button
              type="button"
              className="btn-ghost btn-sm company-employee-profile-btn"
              onClick={(ev) => {
                ev.stopPropagation();
                onView();
              }}
            >
              Ver perfil
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          ) : null}
          {canRemove ? (
            <button
              type="button"
              className="btn-ghost btn-sm btn-danger"
              disabled={busy}
              onClick={(ev) => {
                ev.stopPropagation();
                onRemove();
              }}
            >
              Desvincular
            </button>
          ) : null}
        </div>
        <div className="company-employee-row-menu company-employee-row-menu--mobile">
          <CrudRowMenu
            isOpen={menuOpen}
            onToggle={onMenuToggle}
            onClose={onMenuClose}
            onView={onView}
            extraItems={
              canRemove
                ? [
                    {
                      key: 'remove',
                      label: 'Desvincular da empresa',
                      icon: Trash2,
                      onClick: onRemove,
                      disabled: busy,
                      danger: true,
                    },
                  ]
                : []
            }
          />
        </div>
      </div>
    </li>
  );
}

export function CompanyEditScreen({
  companyId,
  readOnly = false,
  onBack,
  onEdit,
  onViewEmployee,
  onUpdated,
  onDeleted,
}) {
  const [company, setCompany] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [employeePage, setEmployeePage] = useState(1);
  const [openEmployeeMenuId, setOpenEmployeeMenuId] = useState(null);
  const [enrollmentCopied, setEnrollmentCopied] = useState(false);
  const [benefitMin, setBenefitMin] = useState('');
  const [benefitMax, setBenefitMax] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = searchParams.get('tab');
  const activeTab = COMPANY_TAB_IDS.has(tabFromUrl) ? tabFromUrl : 'cadastral';

  const setActiveTab = (tabId) => {
    const next = new URLSearchParams(searchParams);
    if (tabId === 'cadastral') next.delete('tab');
    else next.set('tab', tabId);
    setSearchParams(next, { replace: true });
  };

  const load = () => {
    getCompany(companyId)
      .then((row) => {
        setCompany(row);
        setBenefitMin(row.benefitSubsidyMin != null ? String(row.benefitSubsidyMin) : '');
        setBenefitMax(row.benefitSubsidyMax != null ? String(row.benefitSubsidyMax) : '');
      })
      .catch((err) => setError(err.message));
  };

  const saveBenefitBounds = async () => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const body = {
        benefitSubsidyMin: benefitMin.trim() === '' ? null : Number(benefitMin.replace(',', '.')),
        benefitSubsidyMax: benefitMax.trim() === '' ? null : Number(benefitMax.replace(',', '.')),
      };
      const updated = await patchCompanyBenefitBounds(companyId, body);
      setCompany((prev) => ({ ...prev, ...updated }));
      setMessage('Faixa de repasse corporativo atualizada.');
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    setCompany(null);
    setError('');
    setMessage('');
    setEmployeeSearch('');
    setEmployeePage(1);
    setOpenEmployeeMenuId(null);
    load();
  }, [companyId]);

  const setStatus = async (status) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const updated = await updateCompanyStatus(companyId, status);
      setCompany((prev) => ({ ...prev, ...updated }));
      if (status === 'active' && updated.enrollmentCode) {
        setMessage(`Empresa aprovada. Código de adesão para o app: ${updated.enrollmentCode}`);
      } else {
        setMessage(`Status atualizado para ${STATUS_LABEL[status] ?? status}.`);
      }
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeCompany = async ({ force = false } = {}) => {
    if (!force && company?.canDelete === false) {
      setError(company.deleteBlockedReason || 'Não é possível excluir esta empresa.');
      return;
    }
    const label = companyDisplayName(company);
    const headcount = countManagers(company) + countEmployees(company);
    const unlinkNote =
      headcount > 0
        ? ' Colaboradores e gestores serão desvinculados e o uso no app será limpo.'
        : '';
    const forceNote = force
      ? ' Esta exclusão FORÇADA também remove faturas corporativas (pagas ou em aberto), contas a receber/pagar no financeiro e o histórico de extrato desta empresa.'
      : ' Faturas em aberto sem pagamento serão removidas com o cadastro.';
    const confirmed = await appConfirm({
      title: force ? 'Exclusão forçada da empresa' : 'Excluir empresa',
      message: force
        ? `Remover "${label}" e todo o histórico financeiro vinculado?${unlinkNote}${forceNote} Esta ação não pode ser desfeita.`
        : `Excluir "${label}"? Esta ação não pode ser desfeita.${unlinkNote}${forceNote}`,
      confirmLabel: force ? 'Excluir com força' : 'Excluir empresa',
      cancelLabel: 'Cancelar',
      tone: 'danger',
    });
    if (!confirmed) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (force) {
        await forceDeleteCompany(companyId);
      } else {
        await deleteCompany(companyId);
      }
      onDeleted?.();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const removeEmployee = async (employee) => {
    if (
      !(await appConfirm({
        title: 'Desvincular colaborador',
        message: `Remover ${employee.name} desta empresa? O vínculo com a empresa será encerrado; o cadastro da pessoa na plataforma (CPF/e-mail) é mantido.`,
        confirmLabel: 'Desvincular',
        cancelLabel: 'Cancelar',
        tone: 'danger',
      }))
    ) {
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await removeCompanyEmployee(companyId, employee.id);
      setMessage(`${employee.name} desvinculado(a) da empresa.`);
      load();
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const employees = Array.isArray(company?.employees) ? company.employees : [];
  const filteredEmployees = useMemo(
    () =>
      sortPeopleByName(
        employees.filter((emp) => employeeMatchesSearch(emp, employeeSearch)),
      ),
    [employees, employeeSearch],
  );
  const employeePagination = useMemo(
    () => paginateItems(filteredEmployees, employeePage, EMPLOYEE_PAGE_SIZE),
    [filteredEmployees, employeePage],
  );

  if (!company && !error) {
    return (
      <div className="page-stack">
        <PageHeader
          breadcrumbs={[{ label: 'Empresas', onClick: onBack }]}
          title="Carregando empresa…"
          actions={
            <button type="button" className="btn-ghost" onClick={onBack}>
              Voltar para lista
            </button>
          }
        />
        <div className="panel">
          <div className="panel-body">Buscando dados cadastrais, gestores e colaboradores.</div>
        </div>
      </div>
    );
  }

  if (!company) {
    return (
      <div className="page-stack">
        <PageHeader
          breadcrumbs={[{ label: 'Empresas', onClick: onBack }]}
          title="Empresa não encontrada"
          actions={
            <button type="button" className="btn-ghost" onClick={onBack}>
              Voltar para lista
            </button>
          }
        />
        <CrudAlerts
          error={error || 'Não foi possível localizar este cadastro.'}
          onDismissError={() => setError('')}
        />
      </div>
    );
  }

  const managerCount = countManagers(company);
  const employeeCount = countEmployees(company);
  const displayName = companyDisplayName(company);
  const secondaryName = companySecondaryName(company);
  const phone = formatPhoneDisplay(company.phone);

  const copyEnrollmentCode = async () => {
    const code = company.enrollmentCode;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setEnrollmentCopied(true);
      window.setTimeout(() => setEnrollmentCopied(false), 2000);
    } catch {
      /* noop */
    }
  };

  return (
    <div
      className={`page-stack company-detail-page${readOnly ? ' company-detail-page--view' : ''}`}
    >
      <PageHeader
        breadcrumbs={[
          { label: 'Empresas', onClick: onBack },
          ...(readOnly ? [{ label: displayName }] : []),
        ]}
        title={readOnly ? undefined : displayName}
        subtitle={readOnly ? undefined : secondaryName || company.legalName}
        actions={
          <>
            {readOnly && onEdit ? (
              <button type="button" className="btn-primary" onClick={onEdit}>
                Editar
              </button>
            ) : null}
            <button type="button" className="btn-ghost" onClick={onBack}>
              Voltar para lista
            </button>
          </>
        }
      />

      <CrudAlerts
        error={error}
        message={message}
        onDismissError={() => setError('')}
        onDismissMessage={() => setMessage('')}
      />

      <section className="panel company-detail-hero">
        <div className="company-detail-hero-inner">
          <div className="company-detail-identity">
            <div className="company-detail-avatar" aria-hidden="true">
              {companyInitials(company)}
            </div>
            <div className="company-detail-copy">
              <div className="company-detail-title-row">
                <h2 className="company-detail-title">{displayName}</h2>
                <span className={STATUS_CLASS[company.status] ?? 'badge badge-muted'}>
                  {STATUS_LABEL[company.status] ?? company.status}
                </span>
              </div>
              {secondaryName ? <p className="company-detail-legal">{secondaryName}</p> : null}
            </div>
          </div>

          <dl className="company-detail-facts">
            <CompanyDetailFact icon={Building2} label="CNPJ">
              {company.cnpj}
            </CompanyDetailFact>
            <CompanyDetailFact icon={Mail} label="E-mail">
              {company.email}
            </CompanyDetailFact>
            <CompanyDetailFact icon={Phone} label="Telefone">
              {phone}
            </CompanyDetailFact>
            <CompanyDetailFact icon={Calendar} label="Cadastro">
              {formatDate(company.createdAt)}
            </CompanyDetailFact>
            <CompanyDetailFact icon={UserCog} label="Resp. comercial">
              {company.commercialOwnerName}
            </CompanyDetailFact>
          </dl>

          <div className="company-detail-stats company-detail-stats--hero">
            <button
              type="button"
              className="company-detail-stat company-detail-stat-link"
              onClick={() => setActiveTab('gestores')}
            >
              <Users size={18} aria-hidden="true" />
              <span>Gestores RH</span>
              <strong>{managerCount}</strong>
              <ChevronRight size={16} className="company-detail-stat-chevron" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="company-detail-stat company-detail-stat-link"
              onClick={() => setActiveTab('colaboradores')}
            >
              <UserCog size={18} aria-hidden="true" />
              <span>Colaboradores</span>
              <strong>{employeeCount}</strong>
              <ChevronRight size={16} className="company-detail-stat-chevron" aria-hidden="true" />
            </button>
          </div>
        </div>

        {company.status === 'active' && company.enrollmentCode ? (
          <div className="company-detail-enrollment">
            <div className="company-detail-enrollment-copy">
              <span className="company-detail-enrollment-label">Código de adesão no app</span>
              <p className="company-detail-enrollment-hint">
                Colaboradores informam este código em Minha conta no app para vincular o benefício
                corporativo.
              </p>
            </div>
            <div className="company-detail-enrollment-code-row">
              <code className="enrollment-code-admin company-detail-enrollment-code">
                {company.enrollmentCode}
              </code>
              <button
                type="button"
                className="btn-ghost btn-sm company-detail-enrollment-copy-btn"
                onClick={() => void copyEnrollmentCode()}
              >
                <Copy size={16} aria-hidden="true" />
                {enrollmentCopied ? 'Copiado' : 'Copiar'}
              </button>
            </div>
          </div>
        ) : null}

        {company.status === 'active' ? (
          <div className="company-detail-enrollment">
            <div className="company-detail-enrollment-copy">
              <span className="company-detail-enrollment-label">Faixa de repasse (por colaborador/mês)</span>
              <p className="company-detail-enrollment-hint">
                O gestor da empresa só pode agendar valores entre o mínimo e o máximo abaixo. Deixe em branco
                para usar os limites padrão da plataforma.
              </p>
            </div>
            {!readOnly ? (
              <div className="form-grid form-grid-2" style={{ marginTop: '0.75rem' }}>
                <label>
                  Mínimo (R$)
                  <input
                    type="text"
                    inputMode="decimal"
                    value={benefitMin}
                    onChange={(e) => setBenefitMin(e.target.value)}
                    disabled={busy}
                  />
                </label>
                <label>
                  Máximo (R$)
                  <input
                    type="text"
                    inputMode="decimal"
                    value={benefitMax}
                    onChange={(e) => setBenefitMax(e.target.value)}
                    disabled={busy}
                  />
                </label>
              </div>
            ) : null}
            {!readOnly ? (
              <button
                type="button"
                className="btn-primary btn-sm"
                style={{ marginTop: '0.75rem' }}
                disabled={busy}
                onClick={() => void saveBenefitBounds()}
              >
                Salvar faixa
              </button>
            ) : null}
          </div>
        ) : null}

        {company.status === 'pending' ? (
          <div className="company-detail-alert alert-banner alert-banner-warning">
            Empresa aguardando aprovação. Após aprovar, o código de adesão será gerado automaticamente.
          </div>
        ) : null}

        {managerCount === 0 ? (
          <CompanyManagerOnboardingPanel
            companyId={companyId}
            companyEmail={company.email}
            managerCount={managerCount}
            inviteMeta={company.managerOnboardingInvite}
            disabled={busy}
            autoEnsureLink
            variant="hero"
            onChanged={load}
          />
        ) : null}
      </section>

      <section className="panel company-detail-workspace">
        <div className="company-detail-tabs-shell">
        <div
          className="unit-edit-tabs company-detail-tabs"
          role="tablist"
          aria-label="Seções da empresa"
        >
          {COMPANY_TABS.map((tab) => {
            const count =
              tab.id === 'gestores'
                ? managerCount
                : tab.id === 'colaboradores'
                  ? employeeCount
                  : null;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={
                  activeTab === tab.id
                    ? 'unit-edit-tab company-detail-tab active'
                    : 'unit-edit-tab company-detail-tab'
                }
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id === 'colaboradores') setEmployeePage(1);
                }}
              >
                <span className="company-detail-tab-label-full">{tab.label}</span>
                <span className="company-detail-tab-label-short">{tab.shortLabel}</span>
                {count != null ? <span className="company-detail-tab-badge">{count}</span> : null}
              </button>
            );
          })}
        </div>
        </div>

        {activeTab === 'cadastral' ? (
          <div
            className="company-detail-tab-body company-detail-tab-body--padded"
            role="tabpanel"
            aria-label="Cadastral"
          >
            <dl className="detail-grid detail-grid-dl">
              <div>
                <dt>Razão social</dt>
                <dd>{company.legalName || '—'}</dd>
              </div>
              <div>
                <dt>Nome fantasia</dt>
                <dd>{company.tradeName || '—'}</dd>
              </div>
              <div>
                <dt>CNPJ</dt>
                <dd>{company.cnpj || '—'}</dd>
              </div>
              <div>
                <dt>E-mail</dt>
                <dd>{company.email || '—'}</dd>
              </div>
              <div>
                <dt>Telefone</dt>
                <dd>{phone || '—'}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{STATUS_LABEL[company.status] ?? company.status}</dd>
              </div>
              <div>
                <dt>Responsável comercial</dt>
                <dd>{company.commercialOwnerName || '—'}</dd>
              </div>
              <div>
                <dt>Cadastro em</dt>
                <dd>{formatDate(company.createdAt)}</dd>
              </div>
            </dl>

            {company.canDelete === false && company.deleteBlockedReason ? (
              <div className="alert-banner alert-banner-warning company-detail-delete-hint">
                <p>{company.deleteBlockedReason}</p>
                {!readOnly ? (
                  <p>
                    Se precisar apagar mesmo assim, use <strong>Exclusão forçada</strong> abaixo — remove
                    faturas e lançamentos no financeiro ligados a esta empresa.
                  </p>
                ) : null}
              </div>
            ) : !readOnly && (company.employees?.length || managerCount > 0) ? (
              <div className="alert-banner company-detail-delete-hint">
                <p>
                  Ao excluir, colaboradores e gestores são desvinculados automaticamente. Não é permitido
                  remover empresas com faturas pagas acima de R$ 0 ou com contas a pagar/receber no financeiro.
                </p>
              </div>
            ) : null}

            {!readOnly ? (
              <div className="company-detail-actions company-detail-actions--tab">
                <div className="company-detail-actions-primary">
                  {company.status === 'pending' ? (
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={busy}
                      onClick={() => setStatus('active')}
                    >
                      Aprovar empresa
                    </button>
                  ) : null}
                  {company.status === 'active' ? (
                    <button
                      type="button"
                      className="btn-ghost btn-danger"
                      disabled={busy}
                      onClick={() => setStatus('suspended')}
                    >
                      Suspender empresa
                    </button>
                  ) : null}
                  {company.status === 'suspended' ? (
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={busy}
                      onClick={() => setStatus('active')}
                    >
                      Reativar empresa
                    </button>
                  ) : null}
                </div>
                {company.canDelete !== false ? (
                  <button
                    type="button"
                    className="btn-ghost btn-danger"
                    disabled={busy}
                    onClick={() => void removeCompany()}
                  >
                    Excluir empresa
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-ghost btn-danger"
                    disabled={busy}
                    title="Remove faturas, financeiro e histórico antes de apagar o cadastro"
                    onClick={() => void removeCompany({ force: true })}
                  >
                    Exclusão forçada
                  </button>
                )}
              </div>
            ) : null}
          </div>
        ) : null}

        {activeTab === 'extrato' ? (
          <div className="company-detail-tab-body company-detail-tab-stack" role="tabpanel" aria-label="Extrato">
            <PayerMembershipFeesSection
              payerKind="company"
              payerId={companyId}
              showInvoice
              includeUsageDetail
            />
          </div>
        ) : null}

        {activeTab === 'uso' ? (
          <div role="tabpanel" aria-label="Check-ins e uso">
            <CompanyUsageSection
              companyId={companyId}
              active
              onViewEmployee={onViewEmployee ? (employeeId) => onViewEmployee(employeeId) : undefined}
            />
          </div>
        ) : null}

        {activeTab === 'gestores' ? (
          <div
            className="company-detail-tab-body company-detail-tab-body--padded"
            role="tabpanel"
            aria-label="Gestores"
          >
            <p className="muted company-detail-tab-lead">
              Usuários com acesso ao portal corporativo desta empresa ({managerCount} vinculado(s)).
            </p>
            <CompanyManagersField companyId={companyId} disabled={busy || readOnly} onChanged={load} />
          </div>
        ) : null}

        {activeTab === 'colaboradores' ? (
          <div className="company-detail-employees-panel" role="tabpanel" aria-label="Colaboradores">
            <div className="company-detail-employees-body">
          {employees.length > 0 ? (
            <div className="company-detail-employees-toolbar">
              <label className="company-detail-employees-search">
                <Search size={16} aria-hidden="true" />
                <span className="sr-only">Buscar colaborador</span>
                <input
                  type="search"
                  className="company-detail-employees-search-input"
                  placeholder="Buscar por nome ou e-mail…"
                  value={employeeSearch}
                  onChange={(ev) => {
                    setEmployeeSearch(ev.target.value);
                    setEmployeePage(1);
                  }}
                />
                {employeeSearch ? (
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={() => {
                      setEmployeeSearch('');
                      setEmployeePage(1);
                    }}
                  >
                    Limpar
                  </button>
                ) : null}
              </label>
            </div>
          ) : null}

          {employees.length === 0 ? (
            <div className="company-detail-employees-empty empty-state">
              Nenhum colaborador cadastrado nesta empresa.
            </div>
          ) : filteredEmployees.length === 0 ? (
            <div className="company-detail-employees-empty empty-state">
              Nenhum colaborador corresponde à busca.
            </div>
          ) : (
            <ul className="company-employee-list">
              {employeePagination.items.map((emp) => (
                <CompanyEmployeeCard
                  key={emp.id}
                  employee={emp}
                  busy={busy}
                  canRemove
                  menuOpen={openEmployeeMenuId === emp.id}
                  onMenuToggle={() =>
                    setOpenEmployeeMenuId((prev) => (prev === emp.id ? null : emp.id))
                  }
                  onMenuClose={() => setOpenEmployeeMenuId(null)}
                  onView={onViewEmployee ? () => onViewEmployee(emp.id) : undefined}
                  onRemove={() => removeEmployee(emp)}
                />
              ))}
            </ul>
          )}

          {filteredEmployees.length > 0 ? (
            <div className="company-detail-employees-footer">
              <CrudPagination
                page={employeePagination.page}
                pageSize={EMPLOYEE_PAGE_SIZE}
                totalItems={employeePagination.totalItems}
                totalPages={employeePagination.totalPages}
                onPageChange={setEmployeePage}
              />
            </div>
          ) : null}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
