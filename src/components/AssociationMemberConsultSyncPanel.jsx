import { useEffect, useMemo, useState } from 'react';
import { syncAssociationMembers, testAssociationMemberConsult } from '../api/admin.js';
import { CrudAlerts } from './crud/CrudAlerts.jsx';
import { normalizeCnpjInput } from '../utils/acafAssociateForm.js';
import '../styles/association-member-consult.css';

const DEFAULT_BASE = 'https://www.acafbrasil.com.br/api/associados/consulta';

const ACTION_LABELS = {
  skipped: 'Ignorado',
  skipped_locked: 'Bloqueado manualmente',
  not_found_report: 'Não encontrado na API',
  api_error: 'Erro na consulta',
  no_change: 'Sem alteração',
  status_only: 'Só status no catálogo',
  fill_empty: 'Preencher vazios',
  would_create: 'Criaria unidade',
  created: 'Unidade criada',
  catalog_only_api: 'Novo na API (não no Movly)',
  catalog_only_api_detail: 'Novo na API (prévia de cadastro)',
};

const COMPARE_STATUS_LABELS = {
  only_movly: 'Só no Movly',
  only_api: 'Só na API',
  in_both: 'Nos dois',
};

function actionLabel(action) {
  return ACTION_LABELS[action] ?? action;
}

function actionChipClass(action) {
  if (action === 'api_error') return 'assoc-member-consult-action-chip--err';
  if (action === 'catalog_only_api' || action === 'catalog_only_api_detail' || action === 'would_create') {
    return 'assoc-member-consult-action-chip--status';
  }
  if (action === 'status_only' || action === 'fill_empty') return 'assoc-member-consult-action-chip--status';
  if (action === 'skipped' || action === 'skipped_locked' || action === 'no_change') {
    return 'assoc-member-consult-action-chip--skip';
  }
  return '';
}

const COMPARE_STATUS_UI = {
  match: 'Igual',
  empty_movly: 'Vazio no Movly',
  will_fill: 'Será preenchido',
  diff: 'Diferente',
  empty_both: 'Vazio nos dois',
  blocked: 'Bloqueio manual',
};

const PORTAL_ACCESS_LABELS = {
  invite_pending: 'Convite pendente',
  without_access: 'Sem acesso ao portal',
};

function portalAccessBadgeClass(access) {
  if (access === 'invite_pending') return 'assoc-member-consult-badge--warn';
  return 'assoc-member-consult-badge--muted';
}

function JsonDebugPanel({ title, json, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  if (!json?.trim()) return null;
  return (
    <details
      className="assoc-member-consult-json"
      open={defaultOpen || open}
      onToggle={(ev) => setOpen(ev.currentTarget.open)}
    >
      <summary>{title}</summary>
      <pre className="assoc-member-consult-json-pre">{json}</pre>
    </details>
  );
}

const COMPARE_FIELD_ORDER = [
  'acafAssociate.contactPhone',
  'acafAssociate.contactEmail',
  'unitName',
  'acafAssociate.legalName',
  'acafAssociate.listed',
  'city',
  'zip',
];

function compareFieldRank(field) {
  const idx = COMPARE_FIELD_ORDER.indexOf(field);
  return idx === -1 ? 99 : idx;
}

function rowChangeSummary(row) {
  const n = row.changes?.length ?? 0;
  if (n > 0) return `${n} alteração(ões) ao aplicar`;
  if (row.action === 'catalog_only_api_detail' || row.action === 'would_create') {
    const fills = (row.compareFields ?? []).filter((f) => f.status === 'empty_movly' || f.status === 'will_fill').length;
    if (fills > 0) return `${fills} campo(s) a preencher no cadastro novo`;
  }
  if (row.action === 'no_change') return 'Cadastro alinhado com a API';
  return null;
}

function notableCompareFields(fields) {
  if (!fields?.length) return [];
  const sorted = [...fields].sort((a, b) => compareFieldRank(a.field) - compareFieldRank(b.field));
  return sorted.filter((f) => f.status !== 'match' && f.status !== 'empty_both');
}

function truncatePreviewValue(value, max = 28) {
  const text = String(value ?? '').trim();
  if (!text) return '—';
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

function CompareFieldsPanel({ fields, defaultShowMatches = false, dense = true }) {
  const [showMatches, setShowMatches] = useState(defaultShowMatches);
  if (!fields?.length) {
    return <p className="assoc-preview-muted">Sem comparação por CNPJ nesta linha.</p>;
  }

  const sorted = [...fields].sort((a, b) => compareFieldRank(a.field) - compareFieldRank(b.field));
  const notable = notableCompareFields(fields);
  const matched = sorted.filter((f) => f.status === 'match' || f.status === 'empty_both');
  const visible = showMatches ? sorted : notable.length ? notable : sorted.slice(0, 4);

  if (dense) {
    return (
      <div className="assoc-compare-compact">
        <ul className="assoc-compare-compact__list">
          {visible.map((f) => (
            <li key={f.field} className={`assoc-compare-compact__row assoc-compare-compact__row--${f.status}`}>
              <span className="assoc-compare-compact__label">{f.label}</span>
              <span className="assoc-compare-compact__vals" title={`Movly: ${f.movly || '—'} · API: ${f.api || '—'}`}>
                <span className="assoc-compare-compact__movly">{f.movly?.trim() ? truncatePreviewValue(f.movly, 36) : '—'}</span>
                <span className="assoc-compare-compact__arrow" aria-hidden>
                  →
                </span>
                <span className="assoc-compare-compact__api">{f.api?.trim() ? truncatePreviewValue(f.api, 36) : '—'}</span>
              </span>
              <span className={`assoc-compare-pill assoc-compare-pill--${f.status}`}>
                {COMPARE_STATUS_UI[f.status] ?? f.status}
              </span>
            </li>
          ))}
        </ul>
        {matched.length > 0 && notable.length > 0 ? (
          <button
            type="button"
            className="assoc-compare-board__toggle"
            onClick={() => setShowMatches((v) => !v)}
          >
            {showMatches ? 'Ocultar iguais' : `+${matched.length} iguais/vazios`}
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="assoc-compare-board">
      <div className="assoc-compare-board__head" aria-hidden>
        <span>Campo</span>
        <span>No Movly</span>
        <span>Na API</span>
        <span>Situação</span>
      </div>
      {visible.map((f) => (
        <div key={f.field} className={`assoc-compare-board__row assoc-compare-board__row--${f.status}`}>
          <div className="assoc-compare-board__label">{f.label}</div>
          <div className="assoc-compare-board__value">{f.movly?.trim() ? f.movly : '—'}</div>
          <div className="assoc-compare-board__value">{f.api?.trim() ? f.api : '—'}</div>
          <div className="assoc-compare-board__status">
            <span className={`assoc-compare-pill assoc-compare-pill--${f.status}`}>
              {COMPARE_STATUS_UI[f.status] ?? f.status}
            </span>
          </div>
        </div>
      ))}
      {matched.length > 0 && notable.length > 0 ? (
        <button type="button" className="assoc-compare-board__toggle" onClick={() => setShowMatches((v) => !v)}>
          {showMatches ? 'Ocultar campos iguais' : `Mostrar ${matched.length} campo(s) iguais ou vazios`}
        </button>
      ) : null}
    </div>
  );
}

function PreviewRowHighlights({ notable }) {
  if (!notable.length) return null;
  return (
    <ul className="assoc-preview-card__highlights">
      {notable.slice(0, 4).map((f) => (
        <li key={f.field} className={`assoc-preview-card__highlight assoc-preview-card__highlight--${f.status}`}>
          <span className="assoc-preview-card__highlight-label">{f.label.replace(/\s*\([^)]*\)\s*$/, '')}</span>
          <span className="assoc-preview-card__highlight-delta">
            {f.movly?.trim() ? truncatePreviewValue(f.movly, 18) : '—'}
            <span aria-hidden> → </span>
            {f.api?.trim() ? truncatePreviewValue(f.api, 18) : '—'}
          </span>
        </li>
      ))}
      {notable.length > 4 ? (
        <li className="assoc-preview-card__highlight assoc-preview-card__highlight--more">
          +{notable.length - 4} campo(s)
        </li>
      ) : null}
    </ul>
  );
}

function PreviewRowCard({ row, showCatalog, detailsOpen }) {
  const notable = notableCompareFields(row.compareFields);
  const portalLabel = row.portalAccess ? PORTAL_ACCESS_LABELS[row.portalAccess] : null;
  const summary = rowChangeSummary(row);
  const forcedOpen = detailsOpen === null ? undefined : detailsOpen;
  const hasBody =
    notable.length > 0 ||
    row.changes?.length > 0 ||
    row.error ||
    row.apiTrace ||
    (row.compareFields?.length && row.action === 'no_change');

  return (
    <details
      className={`assoc-preview-card assoc-preview-card--${row.action}${hasBody ? '' : ' assoc-preview-card--static'}`}
      {...(forcedOpen === undefined
        ? { defaultOpen: row.action === 'api_error' }
        : { open: forcedOpen })}
    >
      <summary className="assoc-preview-card__summary">
        <span className="assoc-preview-card__chevron" aria-hidden />
        <span className="assoc-preview-card__summary-main">
          <span className="assoc-preview-card__titleline">
            <strong className="assoc-preview-card__name">{row.unitName?.trim() || 'Sem nome no Movly'}</strong>
            <span className="assoc-preview-card__cnpj">{formatCnpjDisplay(row.cnpj)}</span>
          </span>
          <span className="assoc-preview-card__subline">
            {summary ? <span className="assoc-preview-card__summary-text">{summary}</span> : null}
            {showCatalog && row.compareStatus ? (
              <span className="assoc-preview-card__catalog">{COMPARE_STATUS_LABELS[row.compareStatus] ?? row.compareStatus}</span>
            ) : null}
            {row.syncLocked ? <span className="assoc-preview-card__lock">Bloqueio manual</span> : null}
          </span>
          <PreviewRowHighlights notable={notable} />
        </span>
        <span className="assoc-preview-card__actions">
          {portalLabel ? (
            <span className={`assoc-member-consult-badge ${portalAccessBadgeClass(row.portalAccess)}`}>
              {portalLabel}
            </span>
          ) : null}
          <span className={`assoc-member-consult-action-chip ${actionChipClass(row.action)}`}>
            {actionLabel(row.action)}
          </span>
        </span>
      </summary>

      {hasBody ? (
        <div className="assoc-preview-card__body">
          <CompareFieldsPanel
            fields={row.compareFields}
            defaultShowMatches={row.action === 'no_change'}
            dense
          />
          {row.changes?.length > 0 && !notable.length ? (
            <ul className="assoc-preview-patch-list">
              {row.changes.map((ch) => (
                <li key={ch.field}>
                  <code>{ch.field}</code>
                  <span className="muted">{String(ch.from ?? '—')}</span>
                  <span aria-hidden>→</span>
                  <span>{String(ch.to ?? '—')}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {row.error ? <p className="error-text assoc-preview-card__error">{row.error}</p> : null}
          {row.apiTrace ? (
            <footer className="assoc-preview-card__footer">
              <p className="assoc-preview-card__http muted">
                HTTP {row.apiTrace.httpStatus}
                {row.apiTrace.requestUrl ? (
                  <>
                    {' '}
                    ·{' '}
                    <a href={row.apiTrace.requestUrl} target="_blank" rel="noreferrer">
                      URL
                    </a>
                  </>
                ) : null}
              </p>
              <JsonDebugPanel
                title="JSON da resposta"
                json={row.apiTrace.responseJson || row.apiTrace.responsePreview}
                defaultOpen={false}
              />
            </footer>
          ) : null}
        </div>
      ) : null}
    </details>
  );
}

function rowHasPhoneGap(row) {
  const phone = row.compareFields?.find((f) => f.field === 'acafAssociate.contactPhone');
  if (!phone) return false;
  return phone.status === 'empty_movly' || phone.status === 'will_fill';
}

function rowHasPendingChanges(row) {
  if (['fill_empty', 'would_create', 'created', 'status_only'].includes(row.action) && row.changes?.length) {
    return true;
  }
  if (row.action === 'catalog_only_api_detail') return rowHasPhoneGap(row) || (row.compareFields ?? []).some((f) => f.status === 'empty_movly' || f.status === 'will_fill');
  return false;
}

function ExcludedWithAccessPanel({ rows }) {
  const [open, setOpen] = useState(false);
  if (!rows?.length) return null;
  const shown = open ? rows : rows.slice(0, 8);
  return (
    <details className="assoc-preview-excluded" open={rows.length <= 5}>
      <summary>
        <strong>{rows.length}</strong> academia(s) com <em>Com acesso</em> em Parceiros — fora desta sincronização
      </summary>
      <ul className="assoc-preview-excluded__list">
        {shown.map((r) => (
          <li key={r.unitId}>
            <span>{r.unitName?.trim() || 'Sem nome'}</span>
            <span className="muted">{formatCnpjDisplay(r.cnpj)}</span>
          </li>
        ))}
      </ul>
      {rows.length > 8 ? (
        <button type="button" className="assoc-preview-excluded__toggle" onClick={() => setOpen((v) => !v)}>
          {open ? 'Mostrar menos' : `Ver todas (${rows.length})`}
        </button>
      ) : null}
    </details>
  );
}

function PreviewToolbar({
  counts,
  filter,
  onFilterChange,
  phoneGapsOnly,
  onPhoneGapsOnly,
  phoneGapCount,
  onDetailsOpenChange,
}) {
  if (!counts) return null;
  const items = [
    { id: 'changes', label: 'Com alterações', n: counts.withChanges },
    { id: 'all', label: 'Todas', n: counts.totalRows },
    { id: 'no_change', label: 'Sem alteração', n: counts.noChange },
    { id: 'new_api', label: 'Novos na API', n: counts.newApi },
  ];
  return (
    <div className="assoc-preview-toolbar">
      <div className="assoc-preview-toolbar__filters" role="tablist" aria-label="Filtrar prévia">
        {items.map((it) => (
          <button
            key={it.id}
            type="button"
            role="tab"
            aria-selected={filter === it.id}
            className={`assoc-preview-toolbar__btn${filter === it.id ? ' assoc-preview-toolbar__btn--active' : ''}`}
            onClick={() => onFilterChange(it.id)}
          >
            {it.label} <span className="assoc-preview-toolbar__count">{it.n}</span>
          </button>
        ))}
      </div>
      <div className="assoc-preview-toolbar__extras">
        <label className="checkbox-inline assoc-preview-toolbar__phone">
          <input type="checkbox" checked={phoneGapsOnly} onChange={(ev) => onPhoneGapsOnly(ev.target.checked)} />
          Só telefone pendente ({phoneGapCount})
        </label>
        <span className="assoc-preview-toolbar__expand">
          <button
            type="button"
            className="assoc-preview-toolbar__link"
            onClick={() => onDetailsOpenChange(true)}
          >
            Expandir
          </button>
          <span aria-hidden>·</span>
          <button
            type="button"
            className="assoc-preview-toolbar__link"
            onClick={() => onDetailsOpenChange(false)}
          >
            Recolher
          </button>
          <span aria-hidden>·</span>
          <button type="button" className="assoc-preview-toolbar__link" onClick={() => onDetailsOpenChange(null)}>
            Auto
          </button>
        </span>
      </div>
    </div>
  );
}

function formatCnpjDisplay(digits) {
  const d = String(digits ?? '').replace(/\D/g, '');
  if (d.length !== 14) return d || '—';
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

function IntegrationStatusBadges({ form }) {
  const keyOk = form.memberConsultApiKeySet || Boolean(form.memberConsultApiKey?.trim());
  const autoOn = form.memberConsultAutoSyncEnabled === true;
  return (
    <div className="assoc-member-consult-status-row">
      <span
        className={`assoc-member-consult-badge ${keyOk ? 'assoc-member-consult-badge--ok' : 'assoc-member-consult-badge--warn'}`}
      >
        {keyOk ? 'Chave configurada' : 'Chave pendente'}
      </span>
      <span
        className={`assoc-member-consult-badge ${
          autoOn ? 'assoc-member-consult-badge--ok' : 'assoc-member-consult-badge--muted'
        }`}
      >
        Sync noturna: {autoOn ? 'ativa' : 'desativada'}
      </span>
    </div>
  );
}

function LastAutoSyncBlock({ form }) {
  if (!form.memberConsultAutoSyncLastRunAt) {
    return (
      <p className="assoc-member-consult-view-hint">Nenhuma sincronização automática registrada ainda.</p>
    );
  }
  const summary = form.memberConsultAutoSyncLastSummary;
  return (
    <div className="assoc-member-consult-last-run">
      <strong>Última sync automática</strong>
      {new Date(form.memberConsultAutoSyncLastRunAt).toLocaleString('pt-BR')}
      {summary ? (
        <span>
          {' '}
          · {summary.processed ?? 0} CNPJ(s) · {summary.updated ?? 0} atualizado(s) · {summary.errors ?? 0}{' '}
          erro(s)
        </span>
      ) : null}
    </div>
  );
}

export function AssociationMemberConsultConfigPanel({
  form,
  setForm,
  configEditable,
  associationId,
  canRunOps,
}) {
  const [testBusy, setTestBusy] = useState(false);
  const [testError, setTestError] = useState('');
  const [testMessage, setTestMessage] = useState('');
  const [testTrace, setTestTrace] = useState('');
  const keyOk = form.memberConsultApiKeySet || Boolean(form.memberConsultApiKey?.trim());

  const runTest = async () => {
    const raw = form.memberConsultTestCnpj?.trim();
    if (!associationId || !raw) {
      setTestError('Informe um CNPJ para testar.');
      return;
    }
    setTestBusy(true);
    setTestError('');
    setTestMessage('');
    setTestTrace('');
    try {
      const result = await testAssociationMemberConsult(associationId, raw);
      const trace = result.apiTrace;
      const remote = result.remote;
      const phoneCount =
        remote?.encontrado === true && Array.isArray(remote.telefones) ? remote.telefones.length : 0;
      const hasAddress = remote?.encontrado === true && remote.endereco && typeof remote.endereco === 'object';
      setTestMessage(
        result.encontrado
          ? `Conexão OK · ${result.status ? 'Ativo' : 'Inativo'} · ${result.nomeFantasia ?? result.razaoSocial ?? '—'} · ${phoneCount} telefone(s) · endereço: ${hasAddress ? 'sim' : 'não'}`
          : 'Conexão OK · A API respondeu «encontrado: false» para este CNPJ.',
      );
      setTestTrace(
        trace?.responseJson ||
          (remote ? JSON.stringify(remote, null, 2) : '') ||
          trace?.responsePreview ||
          '',
      );
    } catch (err) {
      setTestError(err.message);
    } finally {
      setTestBusy(false);
    }
  };

  return (
    <section className="panel assoc-member-consult-config">
      <div className="panel-header">
        <h2>Consulta de associados (API)</h2>
      </div>
      <div className="panel-body">
        <p className="assoc-member-consult-lead">
          Credenciais ficam só neste cadastro. Redes com badge <strong>Com acesso</strong> em Parceiros (onboarding
          concluído) ficam fora da sincronização. Demais situações — convite pendente ou sem acesso — podem ser
          atualizadas pela API conforme a prévia.
        </p>
        <div className="assoc-member-consult-callout">
          O critério é o mesmo da coluna Portal em Parceiros: só <strong>Com acesso</strong> não é alterado aqui.
          Bloqueio manual por unidade (`syncLocked`) continua valendo. Use a prévia antes de aplicar em lote.
        </div>

        <IntegrationStatusBadges form={form} />
        <LastAutoSyncBlock form={form} />

        {configEditable ? (
          <div className="assoc-member-consult-form-grid form-grid">
            <label className="field-span-2">
              <span>URL da API</span>
              <input
                className="input"
                value={form.memberConsultApiBaseUrl ?? ''}
                onChange={(ev) => setForm({ ...form, memberConsultApiBaseUrl: ev.target.value })}
                placeholder={DEFAULT_BASE}
              />
            </label>
            <label className="field-span-2">
              <span>Chave de acesso (header x-api-key)</span>
              <input
                className="input"
                type="password"
                autoComplete="new-password"
                value={form.memberConsultApiKey ?? ''}
                onChange={(ev) => setForm({ ...form, memberConsultApiKey: ev.target.value })}
                placeholder={
                  form.memberConsultApiKeySet
                    ? 'Deixe em branco para manter a chave atual'
                    : 'Cole a chave fornecida pela associação'
                }
              />
            </label>
            <label className="checkbox-inline field-span-2">
              <input
                type="checkbox"
                checked={Boolean(form.memberConsultAutoSyncEnabled)}
                disabled={!keyOk}
                onChange={(ev) => setForm({ ...form, memberConsultAutoSyncEnabled: ev.target.checked })}
              />
              Sincronização automática diária (22h–24h, horário de Brasília)
            </label>
            <p className="field-span-2 form-hint">
              Salve o formulário principal acima para persistir URL, chave e sync noturna.
            </p>
          </div>
        ) : (
          <>
            <dl className="assoc-member-consult-dl">
              <dt>URL da API</dt>
              <dd>
                <code>{form.memberConsultApiBaseUrl?.trim() || DEFAULT_BASE}</code>
              </dd>
              <dt>Chave</dt>
              <dd>{form.memberConsultApiKeySet ? '•••••••• (configurada)' : 'Não configurada'}</dd>
              <dt>Sync noturna</dt>
              <dd>{form.memberConsultAutoSyncEnabled ? 'Ativa' : 'Desativada'}</dd>
            </dl>
            {canRunOps ? (
              <p className="assoc-member-consult-view-hint">
                Use <strong>Editar</strong> no cadastro acima para alterar credenciais e sync noturna. Teste e
                sincronização em lote ficam disponíveis aqui.
              </p>
            ) : null}
          </>
        )}

        {canRunOps && keyOk ? (
          <div className="assoc-member-consult-test-block">
            <CrudAlerts error={testError} message={testMessage} />
            {testTrace ? <JsonDebugPanel title="JSON da API (teste de conexão)" json={testTrace} defaultOpen /> : null}
            <div className="assoc-member-consult-test-row">
              <label>
                <span>Testar conexão com CNPJ</span>
                <input
                  className="input"
                  inputMode="numeric"
                  value={form.memberConsultTestCnpj ?? ''}
                  onChange={(ev) =>
                    setForm({ ...form, memberConsultTestCnpj: normalizeCnpjInput(ev.target.value) })
                  }
                  placeholder="00.000.000/0000-00"
                />
              </label>
              <button type="button" className="btn-secondary" disabled={testBusy} onClick={() => void runTest()}>
                {testBusy ? 'Testando…' : 'Testar conexão'}
              </button>
            </div>
          </div>
        ) : null}

        {!keyOk && !configEditable ? (
          <p className="form-hint">Configure a chave no modo edição para testar e sincronizar.</p>
        ) : null}
      </div>
    </section>
  );
}

export function AssociationMemberConsultSyncPanel({
  associationId,
  apiKeySet,
  canRunOps,
  catalogListDesdeInitial,
  onCatalogListDesdeChange,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState(null);
  const [createMissing, setCreateMissing] = useState(false);
  const [deactivateNotFound, setDeactivateNotFound] = useState(false);
  const [catalogCompare, setCatalogCompare] = useState(true);
  const [listDesde, setListDesde] = useState('');
  const [phoneGapsOnly, setPhoneGapsOnly] = useState(false);
  const [previewFilter, setPreviewFilter] = useState('changes');
  /** `null` = cada card recolhível (só erros abertos); `true`/`false` = expandir/recolher todos */
  const [detailsOpen, setDetailsOpen] = useState(null);

  useEffect(() => {
    setListDesde(catalogListDesdeInitial?.trim() || '');
  }, [associationId, catalogListDesdeInitial]);

  const canRun = Boolean(associationId && apiKeySet && canRunOps);

  const phoneGapCount = useMemo(() => {
    if (!preview?.rows?.length) return 0;
    return preview.rows.filter(rowHasPhoneGap).length;
  }, [preview]);

  const visibleRows = useMemo(() => {
    let rows = preview?.rows ?? [];
    if (previewFilter === 'changes') {
      rows = rows.filter((r) => rowHasPendingChanges(r));
    } else if (previewFilter === 'no_change') {
      rows = rows.filter((r) => r.action === 'no_change');
    } else if (previewFilter === 'new_api') {
      rows = rows.filter((r) => r.compareStatus === 'only_api');
    }
    if (phoneGapsOnly) rows = rows.filter(rowHasPhoneGap);
    return rows;
  }, [preview, phoneGapsOnly, previewFilter]);

  const run = async (dryRun) => {
    if (!canRun || busy) return;
    setBusy(true);
    setError('');
    if (dryRun) setMessage('');
    try {
      const result = await syncAssociationMembers(associationId, {
        dryRun,
        createMissing,
        deactivateNotFound,
        catalogCompare,
        listDesde: listDesde.trim() || undefined,
      });
      if (result.catalogListDesde) {
        setListDesde(result.catalogListDesde);
        onCatalogListDesdeChange?.(result.catalogListDesde);
      }
      if (dryRun) {
        setPreview(result);
        setDetailsOpen(null);
        setPreviewFilter((result.previewCounts?.withChanges ?? 0) > 0 ? 'changes' : 'all');
        const d = result.diagnostics;
        const hint =
          d && d.apiNotFound > 0 && d.apiFound === 0
            ? ' Todas as consultas retornaram «não encontrado» — confira URL, chave e os detalhes HTTP abaixo.'
            : '';
        setMessage(`Prévia gerada.${hint} Revise a tabela e clique em «Aplicar alterações» se estiver de acordo.`);
      } else {
        setPreview(null);
        setMessage(
          `Alterações aplicadas: ${result.updated} unidade(s) atualizada(s), ${result.errors} erro(s) na consulta.`,
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const catalogSummary = preview?.summary ?? null;
  const stats = preview
    ? {
        updated: preview.updated,
        unchanged: preview.unchanged,
        errors: preview.errors,
        skipped: preview.skipped ?? 0,
        apiFound: preview.diagnostics?.apiFound ?? 0,
        apiNotFound: preview.diagnostics?.apiNotFound ?? 0,
      }
    : null;

  return (
    <section className="panel assoc-member-consult-sync" aria-busy={busy}>
      <div className="panel-header">
        <h2>Sincronizar parceiros com a API</h2>
      </div>
      <div className="panel-body">
        <CrudAlerts error={error} message={message} />
        {!canRunOps ? (
          <p className="assoc-member-consult-view-hint">
            Você não tem permissão para executar a sincronização.
          </p>
        ) : !apiKeySet ? (
          <p className="assoc-member-consult-view-hint">
            Configure a chave na seção acima para habilitar a sincronização em lote.
          </p>
        ) : (
          <>
            <div className="assoc-member-consult-options">
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={catalogCompare}
                  disabled={!canRun || busy}
                  onChange={(ev) => setCatalogCompare(ev.target.checked)}
                />
                Comparar catálogo completo (listagem sem CNPJ na API, até 200 registros)
              </label>
              {catalogCompare ? (
                <label>
                  <span>Filtrar API desde (última execução do catálogo)</span>
                  <input
                    className="input"
                    type="date"
                    value={listDesde}
                    disabled={!canRun || busy}
                    onChange={(ev) => setListDesde(ev.target.value)}
                  />
                  <span className="form-hint">
                    Preenchido automaticamente com o dia da última prévia ou aplicação. Na próxima
                    visita, usamos essa data como ponto de partida na API.
                  </span>
                </label>
              ) : null}
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={createMissing}
                  disabled={!canRun || busy}
                  onChange={(ev) => setCreateMissing(ev.target.checked)}
                />
                Criar unidade quando o CNPJ existir na API e ainda não estiver no Movly
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={deactivateNotFound}
                  disabled={!canRun || busy}
                  onChange={(ev) => setDeactivateNotFound(ev.target.checked)}
                />
                Ocultar do catálogo CNPJs não encontrados na API (use com cautela)
              </label>
            </div>
            <div className="assoc-member-consult-actions">
              <button type="button" className="btn-secondary" disabled={!canRun || busy} onClick={() => void run(true)}>
                {busy ? 'Processando…' : 'Gerar prévia'}
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={!canRun || busy || !preview}
                onClick={() => void run(false)}
              >
                Aplicar alterações
              </button>
            </div>
            {preview?.diagnostics?.catalogListResponseJson ? (
              <JsonDebugPanel
                title={`JSON da listagem API (HTTP ${preview.diagnostics.catalogListHttpStatus ?? '—'})`}
                json={preview.diagnostics.catalogListResponseJson}
              />
            ) : null}
            {preview?.diagnostics ? (
              <p className="form-hint">
                Base: <code>{preview.diagnostics.apiBaseUrl}</code>
                {preview.diagnostics.catalogListRequestUrl ? (
                  <>
                    {' '}
                    · Listagem: <code>{preview.diagnostics.catalogListRequestUrl}</code>
                  </>
                ) : null}{' '}
                · {preview.diagnostics.unitsScanned} unidade(s) no Movly
                {preview.diagnostics.skippedOnboarding > 0 ? (
                  <>
                    {' '}
                    · {preview.diagnostics.skippedOnboarding} ignorada(s) (onboarding concluído)
                  </>
                ) : null}
                {preview.diagnostics.apiListTotal != null ? (
                  <>
                    {' '}
                    · {preview.diagnostics.apiListTotal} na listagem API
                    {preview.diagnostics.apiListLimited ? ' (limite 200)' : ''}
                  </>
                ) : (
                  <>
                    {' '}
                    · API encontrou {preview.diagnostics.apiFound} · não encontrou{' '}
                    {preview.diagnostics.apiNotFound}
                  </>
                )}
              </p>
            ) : null}
            {catalogSummary ? (
              <div
                className="assoc-member-consult-stats assoc-member-consult-stats--catalog"
                aria-label="Resumo da comparação com a API"
              >
                <div className="assoc-member-consult-stat assoc-member-consult-stat--warn">
                  <strong>{catalogSummary.onlyMovly}</strong>
                  <span>Constam na Movly e não na API</span>
                </div>
                <div className="assoc-member-consult-stat assoc-member-consult-stat--new">
                  <strong>{catalogSummary.onlyApi}</strong>
                  <span>Constam na API e não na Movly</span>
                </div>
                <div className="assoc-member-consult-stat assoc-member-consult-stat--update">
                  <strong>{catalogSummary.pendingUpdates}</strong>
                  <span>Terão atualizações</span>
                </div>
                {phoneGapCount > 0 ? (
                  <div className="assoc-member-consult-stat assoc-member-consult-stat--phone">
                    <strong>{phoneGapCount}</strong>
                    <span>Telefone vazio no Movly (API tem dado)</span>
                  </div>
                ) : null}
                <div className="assoc-member-consult-stat">
                  <strong>{catalogSummary.inBoth}</strong>
                  <span>Em ambos (consulta detalhada)</span>
                </div>
                {catalogSummary.skippedOnboarding > 0 ? (
                  <div className="assoc-member-consult-stat assoc-member-consult-stat--skip">
                    <strong>{catalogSummary.skippedOnboarding}</strong>
                    <span>Fora da sync (onboarding concluído)</span>
                  </div>
                ) : null}
              </div>
            ) : null}
            {stats && !catalogSummary ? (
              <div className="assoc-member-consult-stats">
                <div className="assoc-member-consult-stat">
                  <strong>{stats.apiFound}</strong>
                  <span>Na API</span>
                </div>
                <div className="assoc-member-consult-stat">
                  <strong>{stats.apiNotFound}</strong>
                  <span>Não na API</span>
                </div>
                <div className="assoc-member-consult-stat">
                  <strong>{stats.updated}</strong>
                  <span>Com mudança</span>
                </div>
                <div className="assoc-member-consult-stat">
                  <strong>{stats.errors}</strong>
                  <span>Erros HTTP</span>
                </div>
              </div>
            ) : null}
            <ExcludedWithAccessPanel rows={preview?.excludedRows} />
            {preview?.previewCounts ? (
              <PreviewToolbar
                counts={preview.previewCounts}
                filter={previewFilter}
                onFilterChange={setPreviewFilter}
                phoneGapsOnly={phoneGapsOnly}
                onPhoneGapsOnly={setPhoneGapsOnly}
                phoneGapCount={phoneGapCount}
                onDetailsOpenChange={setDetailsOpen}
              />
            ) : null}
            {visibleRows.length ? (
              <div className="assoc-preview-list" role="list">
                {visibleRows.map((row) => (
                  <PreviewRowCard
                    key={`${row.cnpj}-${row.unitId ?? 'new'}-${detailsOpen === null ? 'a' : detailsOpen ? 'o' : 'c'}`}
                    row={row}
                    showCatalog={Boolean(catalogSummary)}
                    detailsOpen={detailsOpen}
                  />
                ))}
              </div>
            ) : preview?.rows?.length ? (
              <p className="form-hint">
                {previewFilter === 'changes'
                  ? 'Nenhuma alteração pendente neste filtro — use «Todas» ou «Sem alteração», ou confira as academias «Com acesso» acima.'
                  : phoneGapsOnly
                    ? 'Nenhuma linha com telefone pendente nesta prévia.'
                    : 'Nenhuma linha neste filtro.'}
              </p>
            ) : preview?.excludedRows?.length && !preview?.rows?.length ? (
              <p className="form-hint">
                Todas as unidades desta associação estão com <strong>Com acesso</strong> em Parceiros — nada a
                sincronizar aqui.
              </p>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}

export function AssociationMemberConsultSection({
  associationId,
  form,
  setForm,
  configEditable,
  canRunOps,
}) {
  if (!associationId) return null;
  const apiKeySet = form.memberConsultApiKeySet || Boolean(form.memberConsultApiKey?.trim());
  return (
    <div className="assoc-member-consult-stack field-span-full">
      <AssociationMemberConsultConfigPanel
        form={form}
        setForm={setForm}
        configEditable={configEditable}
        associationId={associationId}
        canRunOps={canRunOps}
      />
      <AssociationMemberConsultSyncPanel
        associationId={associationId}
        apiKeySet={apiKeySet}
        canRunOps={canRunOps}
        catalogListDesdeInitial={form.memberConsultCatalogListDesde}
        onCatalogListDesdeChange={(day) =>
          setForm((prev) => ({ ...prev, memberConsultCatalogListDesde: day }))
        }
      />
    </div>
  );
}