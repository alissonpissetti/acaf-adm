import { useState } from 'react';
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
};

function actionLabel(action) {
  return ACTION_LABELS[action] ?? action;
}

function actionChipClass(action) {
  if (action === 'api_error') return 'assoc-member-consult-action-chip--err';
  if (action === 'status_only' || action === 'fill_empty') return 'assoc-member-consult-action-chip--status';
  if (action === 'skipped' || action === 'skipped_locked' || action === 'no_change') {
    return 'assoc-member-consult-action-chip--skip';
  }
  return '';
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
    try {
      const result = await testAssociationMemberConsult(associationId, raw);
      const trace = result.apiTrace;
      const traceLine = trace
        ? `HTTP ${trace.httpStatus} · ${trace.requestUrl} · Resposta: ${trace.responsePreview}`
        : '';
      setTestMessage(
        (result.encontrado
          ? `Conexão OK · ${result.status ? 'Ativo' : 'Inativo'} · ${result.nomeFantasia ?? result.razaoSocial ?? '—'}`
          : 'Conexão OK · A API respondeu «encontrado: false» para este CNPJ.') + (traceLine ? `\n${traceLine}` : ''),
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
          Credenciais ficam só neste cadastro. A sincronização respeita parceiros com onboarding: dados operacionais
          não são sobrescritos — apenas o status no catálogo, quando aplicável.
        </p>
        <div className="assoc-member-consult-callout">
          Parceiros com usuário no portal, fotos, horários ou diárias configurados são tratados como{' '}
          <strong>protegidos</strong>. Use a prévia antes de aplicar alterações em lote.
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
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState(null);
  const [createMissing, setCreateMissing] = useState(false);
  const [deactivateNotFound, setDeactivateNotFound] = useState(false);

  const canRun = Boolean(associationId && apiKeySet && canRunOps);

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
      });
      if (dryRun) {
        setPreview(result);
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
        <h2>Sincronizar parceiros por CNPJ</h2>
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
            {preview?.diagnostics ? (
              <p className="form-hint">
                Base: <code>{preview.diagnostics.apiBaseUrl}</code> · {preview.diagnostics.unitsScanned}{' '}
                unidade(s) consultada(s) · API encontrou {preview.diagnostics.apiFound} · não encontrou{' '}
                {preview.diagnostics.apiNotFound}
              </p>
            ) : null}
            {stats ? (
              <div className="assoc-member-consult-stats">
                <div className="assoc-member-consult-stat">
                  <strong>{stats.apiFound}</strong>
                  <span>Na API ACAF</span>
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
            {preview?.rows?.length ? (
              <div className="assoc-member-consult-table-wrap table-wrap">
                <table className="data-table data-table--compact">
                  <thead>
                    <tr>
                      <th>CNPJ</th>
                      <th>Unidade</th>
                      <th>Protegido</th>
                      <th>Resultado</th>
                      <th>Detalhe API</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((row) => (
                      <tr key={`${row.cnpj}-${row.unitId ?? 'new'}`}>
                        <td>{formatCnpjDisplay(row.cnpj)}</td>
                        <td>{row.unitName ?? '—'}</td>
                        <td>{row.protected ? 'Sim' : 'Não'}</td>
                        <td>
                          <span
                            className={`assoc-member-consult-action-chip ${actionChipClass(row.action)}`}
                          >
                            {actionLabel(row.action)}
                          </span>
                          {row.error ? (
                            <span className="muted" title={row.error}>
                              {' '}
                              · {row.error.length > 48 ? `${row.error.slice(0, 48)}…` : row.error}
                            </span>
                          ) : null}
                        </td>
                        <td className="assoc-member-consult-trace-cell">
                          {row.apiTrace ? (
                            <>
                              <span className="muted">HTTP {row.apiTrace.httpStatus}</span>
                              <code className="assoc-member-consult-trace-url" title={row.apiTrace.requestUrl}>
                                {row.apiTrace.requestUrl}
                              </code>
                              <code className="assoc-member-consult-trace-body">
                                {row.apiTrace.responsePreview}
                              </code>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
      />
    </div>
  );
}