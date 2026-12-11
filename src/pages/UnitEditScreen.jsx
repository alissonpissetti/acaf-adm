import { useEffect, useMemo, useState } from 'react';
import {
  deleteUnit,
  fetchAssociations,
  getPlatformFeeDefaults,
  getUnits,
  syncAssociationMembers,
  updateUnit,
} from '../api/admin.js';
import { CrudFormActions } from '../components/crud/CrudFormActions.jsx';
import { confirmCrudDelete } from '../crud/crudUtils.js';
import { PageHeader } from '../components/PageHeader.jsx';
import { SuccessFlashEffect } from '../components/flash/FlashMessageProvider.jsx';
import { UnitAddressFields } from '../components/UnitAddressFields.jsx';
import { UnitCheckInsField } from '../components/UnitCheckInsField.jsx';
import { UnitPrimaryMembersField } from '../components/UnitPrimaryMembersField.jsx';
import { UnitPartnerUsersField } from '../components/UnitPartnerUsersField.jsx';
import { NetworkContactSummary } from '../components/NetworkContactSummary.jsx';
import { UnitPhotosField } from '../components/UnitPhotosField.jsx';
import { UnitWeeklyHoursFields } from '../components/UnitWeeklyHoursFields.jsx';
import { formatUnitLocation, unitToAddressForm } from '../utils/address.js';
import { weeklyScheduleFromUnit } from '../utils/weeklySchedule.js';
import { formatCnpjFromDigits } from '../utils/cnpj.js';
import {
  acafAssociateFormFromUnit,
  normalizeCnpjInput,
  payloadFromAcafForm,
} from '../utils/acafAssociateForm.js';
import { formatPercentPtBr, parseOptionalPercent } from '../utils/parsePercentInput.js';
import { partnerVerticalCopy } from '../utils/partnerVerticalCopy.js';

const TABS = [
  { id: 'dados', label: 'Dados da unidade' },
  { id: 'endereco', label: 'Endereço' },
  { id: 'horario', label: 'Horário' },
  { id: 'fotos', label: 'Fotos' },
  { id: 'acesso', label: 'Acesso parceiro' },
  { id: 'checkins', label: 'Check-ins' },
  { id: 'clientes', label: 'Clientes' },
  { id: 'diarias', label: 'Diárias' },
];

const FORM_TABS = new Set(['dados', 'endereco', 'horario', 'diarias']);

export function UnitEditScreen({ network, unitId, onBack, onUpdated }) {
  const isHealthNetwork = network?.movlyVertical === 'health';
  const copy = useMemo(() => partnerVerticalCopy(network?.movlyVertical), [network?.movlyVertical]);
  const tabs = useMemo(() => {
    const labeled = TABS.map((tab) =>
      tab.id === 'dados' ? { ...tab, label: copy.unitTabDados } : tab,
    );
    if (!isHealthNetwork) return labeled;
    return labeled.filter(
      (tab) => tab.id !== 'checkins' && tab.id !== 'clientes' && tab.id !== 'diarias',
    );
  }, [copy.unitTabDados, isHealthNetwork]);
  const [unit, setUnit] = useState(null);
  const [form, setForm] = useState(null);
  const [activeTab, setActiveTab] = useState('dados');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [platformDefaults, setPlatformDefaults] = useState({
    connectFeePercent: 20,
    dailyFeePercent: 20,
    healthFeePercent: 20,
  });
  const [connectOverrideInput, setConnectOverrideInput] = useState('');
  const [dailyOverrideInput, setDailyOverrideInput] = useState('');
  const [associationOptions, setAssociationOptions] = useState([]);
  const [consultBusy, setConsultBusy] = useState(false);

  const healthRepasseClinicDefault = useMemo(() => {
    if (network?.dailyFeePercentOverride != null && network.dailyFeePercentOverride !== '') {
      return Number(network.dailyFeePercentOverride);
    }
    return platformDefaults.healthFeePercent;
  }, [network?.dailyFeePercentOverride, platformDefaults.healthFeePercent]);

  useEffect(() => {
    getPlatformFeeDefaults()
      .then(setPlatformDefaults)
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchAssociations()
      .then((rows) => {
        if (!cancelled) {
          setAssociationOptions(Array.isArray(rows) ? rows.filter((r) => r.active) : []);
        }
      })
      .catch(() => {
        if (!cancelled) setAssociationOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    getUnits(network.id)
      .then((units) => {
        const found = units.find((item) => item.id === unitId);
        if (!found) {
          throw new Error(copy.unitNotFound);
        }
        setUnit(found);
        const address = unitToAddressForm(found);
        setForm({
          unitName: found.unitName,
          weeklySchedule: weeklyScheduleFromUnit(found),
          description: found.description ?? '',
          dailyPassActive: found.dailyPassActive ?? false,
          ...address,
          acafAssociate: acafAssociateFormFromUnit(found),
        });
        setConnectOverrideInput(
          found.connectFeePercentOverride != null ? String(found.connectFeePercentOverride) : '',
        );
        setDailyOverrideInput(
          found.dailyFeePercentOverride != null ? String(found.dailyFeePercentOverride) : '',
        );
      })
      .catch((err) => setError(err.message));
  }, [network.id, unitId]);

  const patchForm = (patch) => {
    setForm((current) => ({
      ...current,
      ...(typeof patch === 'function' ? patch(current) : patch),
    }));
  };

  const consultAcafPreview = async () => {
    const associationId = form?.acafAssociate?.associationId?.trim();
    const cnpjDigits = String(form?.acafAssociate?.cnpj ?? '').replace(/\D/g, '');
    if (!associationId || cnpjDigits.length !== 14) {
      setError('Vincule a unidade a uma associação e informe o CNPJ para consultar a API.');
      return;
    }
    setConsultBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await syncAssociationMembers(associationId, {
        dryRun: true,
        cnpjs: [cnpjDigits],
      });
      const row = result.rows?.[0];
      if (!row) {
        setMessage('Nenhum resultado para este CNPJ.');
        return;
      }
      setMessage(
        `Prévia da API: ação «${row.action}»${row.protected ? ' (unidade protegida — só status)' : ''}` +
          (row.changes?.length ? ` — ${row.changes.length} campo(s) na API.` : '.'),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setConsultBusy(false);
    }
  };

  const saveUnit = async (ev) => {
    ev.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const dailyParsed = parseOptionalPercent(dailyOverrideInput);
      let connectParsed;
      if (!isHealthNetwork) {
        connectParsed = parseOptionalPercent(connectOverrideInput);
        if (connectParsed === undefined || dailyParsed === undefined) {
          setError(
            'Informe percentuais válidos (0–100), com vírgula ou ponto nas decimais, ou deixe em branco para usar rede/padrão global.',
          );
          setBusy(false);
          return;
        }
      } else if (dailyParsed === undefined) {
        setError(
          'Informe um percentual válido (0–100), com vírgula ou ponto nas decimais, ou deixe em branco para herdar da clínica / padrão global.',
        );
        setBusy(false);
        return;
      }
      const patch = {
        unitName: form.unitName,
        zip: form.zip,
        address: form.address,
        number: form.number,
        complement: form.complement,
        neighborhood: form.neighborhood,
        city: form.city,
        state: form.state,
        weeklySchedule: form.weeklySchedule,
        description: form.description,
        dailyPassActive: form.dailyPassActive,
        ...(isHealthNetwork
          ? { dailyFeePercentOverride: dailyParsed }
          : {
              connectFeePercentOverride: connectParsed,
              dailyFeePercentOverride: dailyParsed,
            }),
      };
      if (form.acafAssociate) {
        patch.acafAssociate = payloadFromAcafForm(form.acafAssociate);
      }
      const units = await updateUnit(unitId, patch);
      const refreshed = Array.isArray(units) ? units.find((u) => u.id === unitId) : null;
      if (refreshed) {
        setUnit(refreshed);
        const address = unitToAddressForm(refreshed);
        setForm({
          unitName: refreshed.unitName,
          weeklySchedule: weeklyScheduleFromUnit(refreshed),
          description: refreshed.description ?? '',
          dailyPassActive: refreshed.dailyPassActive ?? false,
          ...address,
          acafAssociate: acafAssociateFormFromUnit(refreshed),
        });
        setConnectOverrideInput(
          refreshed.connectFeePercentOverride != null ? String(refreshed.connectFeePercentOverride) : '',
        );
        setDailyOverrideInput(
          refreshed.dailyFeePercentOverride != null ? String(refreshed.dailyFeePercentOverride) : '',
        );
      }
      setMessage('Unidade atualizada.');
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeUnit = async () => {
    if (!unit) return;
    if (!(await confirmCrudDelete(form?.unitName ?? unit.unitName))) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await deleteUnit(unitId);
      onUpdated?.();
      onBack.toNetwork();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!unit && !error) {
    return (
      <div className="page-stack">
        <section className="panel">
          <div className="panel-body">{copy.unitLoading}</div>
        </section>
      </div>
    );
  }

  if (!unit || !form) {
    return (
      <div className="page-stack">
        <p className="error-text">{error || copy.unitNotFound}</p>
        <button type="button" className="btn-ghost" onClick={onBack.toNetwork}>
          {copy.unitEditBack}
        </button>
      </div>
    );
  }

  const unitPanel = (
    <section className="panel">
        <div className="unit-edit-tabs" role="tablist" aria-label="Seções do cadastro">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={activeTab === tab.id ? 'unit-edit-tab active' : 'unit-edit-tab'}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="panel-body">
          {FORM_TABS.has(activeTab) ? (
            <form className="form-grid" onSubmit={saveUnit}>
              {activeTab === 'dados' ? (
                <div className="unit-edit-tab-panel field-span-full" role="tabpanel">
                  <label>
                    <span>{copy.unitNameLabel}</span>
                    <input
                      value={form.unitName}
                      onChange={(e) => setForm({ ...form, unitName: e.target.value })}
                      required
                    />
                  </label>

                  <NetworkContactSummary network={network} />

                  {form.acafAssociate ? (
                    <section className="form-section field-span-full acaf-fiscal-panel">
                      <h3 className="form-section-title">{copy.unitFiscalTitle}</h3>
                      <p className="muted unit-tab-help">
                        CNPJ e razão social por {isHealthNetwork ? 'ponto' : 'unidade'}. Contato da{' '}
                        {isHealthNetwork ? 'clínica' : 'rede'} e contatos da API aparecem acima; abaixo ficam
                        vínculo com associações e dados fiscais.
                      </p>
                      <h3 className="section-subtitle">
                        {form.acafAssociate.cadastralMode === 'spreadsheet'
                          ? 'Dados da importação movly.'
                          : copy.unitFiscalSubtitle}
                      </h3>
                      <p className="muted">
                        {form.acafAssociate.cadastralMode === 'spreadsheet' ? (
                          <>
                            Edite os dados abaixo quando precisar corrigir a base; o{' '}
                            <strong>CNPJ</strong> não pode ser alterado aqui (veio da planilha). Uma nova
                            importação pode sobrescrever estes campos, exceto quando você só ajustar o que a
                            planilha não traz.
                          </>
                        ) : (
                          <>
                            Preencha ou corrija os dados fiscais desta unidade. O CNPJ pode ser informado
                            manualmente quando a unidade não veio de planilha.
                          </>
                        )}
                      </p>
                      <div className="acaf-meta-form-grid">
                        <label>
                          <span>CNPJ</span>
                          <input
                            value={
                              form.acafAssociate.cadastralMode === 'spreadsheet'
                                ? formatCnpjFromDigits(unit.acafAssociate?.cnpj)
                                : form.acafAssociate.cnpj
                            }
                            onChange={
                              form.acafAssociate.cadastralMode === 'spreadsheet'
                                ? undefined
                                : (e) =>
                                    setForm({
                                      ...form,
                                      acafAssociate: {
                                        ...form.acafAssociate,
                                        cnpj: normalizeCnpjInput(e.target.value),
                                      },
                                    })
                            }
                            disabled={busy || form.acafAssociate.cadastralMode === 'spreadsheet'}
                            readOnly={form.acafAssociate.cadastralMode === 'spreadsheet'}
                            className={
                              form.acafAssociate.cadastralMode === 'spreadsheet' ? 'input-disabled' : undefined
                            }
                            inputMode="numeric"
                            autoComplete="off"
                            placeholder="00.000.000/0000-00"
                          />
                        </label>
                        <label className="field-span-2">
                          <span>Razão social</span>
                          <input
                            value={form.acafAssociate.legalName}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                acafAssociate: { ...form.acafAssociate, legalName: e.target.value },
                              })
                            }
                            disabled={busy}
                          />
                        </label>
                        <label className="select-field">
                          <span>Agrupador comercial (opcional)</span>
                          <select
                            value={form.acafAssociate.associationId ?? ''}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                acafAssociate: {
                                  ...form.acafAssociate,
                                  associationId: e.target.value,
                                },
                              })
                            }
                            disabled={busy}
                          >
                            <option value="">Nenhum</option>
                            {associationOptions.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.name} ({a.slug})
                              </option>
                            ))}
                          </select>
                          <p className="muted unit-tab-help">
                            Vínculo ao cadastro de associações; define em qual portal o parceiro aparece.
                          </p>
                        </label>
                        <label>
                          <span>
                            {form.acafAssociate.cadastralMode === 'spreadsheet'
                              ? 'Associação (planilha)'
                              : 'Associação (texto livre)'}
                          </span>
                          <input
                            value={form.acafAssociate.association}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                acafAssociate: { ...form.acafAssociate, association: e.target.value },
                              })
                            }
                            disabled={busy}
                          />
                        </label>
                        <label>
                          <span>Data de assinatura</span>
                          <input
                            type="date"
                            value={form.acafAssociate.signedAt}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                acafAssociate: { ...form.acafAssociate, signedAt: e.target.value },
                              })
                            }
                            disabled={busy}
                          />
                        </label>
                        {form.acafAssociate.contactEmail ? (
                          <label>
                            <span>E-mail fiscal (planilha / cadastro interno)</span>
                            <input
                              type="email"
                              value={form.acafAssociate.contactEmail}
                              readOnly
                              disabled
                              className="input-disabled"
                            />
                          </label>
                        ) : null}
                        {form.acafAssociate.contactPhone ? (
                          <label>
                            <span>Telefone fiscal (planilha / cadastro interno)</span>
                            <input
                              value={form.acafAssociate.contactPhone}
                              readOnly
                              disabled
                              className="input-disabled"
                            />
                          </label>
                        ) : null}
                        <label className="field-span-2">
                          <span>Complemento (cadastro fiscal)</span>
                          <input
                            value={form.acafAssociate.complement ?? ''}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                acafAssociate: { ...form.acafAssociate, complement: e.target.value },
                              })
                            }
                            disabled={busy}
                          />
                        </label>
                        <label className="checkbox-inline field-span-2">
                          <input
                            type="checkbox"
                            checked={Boolean(form.acafAssociate.externalSyncLocked)}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                acafAssociate: {
                                  ...form.acafAssociate,
                                  externalSyncLocked: e.target.checked,
                                },
                              })
                            }
                            disabled={busy}
                          />
                          Bloquear sincronização via API da associação (automática e em lote)
                        </label>
                        {form.acafAssociate.associationId ? (
                          <div className="field-span-2 form-actions">
                            <button
                              type="button"
                              className="btn-secondary"
                              disabled={busy || consultBusy}
                              onClick={() => void consultAcafPreview()}
                            >
                              Consultar na API da associação (prévia)
                            </button>
                          </div>
                        ) : null}
                        <div className="field-span-2">
                          <span className="field-label-block">Catálogo do app</span>
                          <p className="muted unit-tab-help">
                            {form.acafAssociate.cadastralMode === 'spreadsheet'
                              ? 'Desligar só oculta no app; o cadastro interno permanece (útil após remoção na planilha).'
                              : 'Desligar só oculta no app; o cadastro interno permanece.'}
                          </p>
                          <div className="toggle-row">
                            <button
                              type="button"
                              className={form.acafAssociate.listed ? 'btn-primary btn-sm' : 'btn-ghost btn-sm'}
                              onClick={() =>
                                setForm({
                                  ...form,
                                  acafAssociate: { ...form.acafAssociate, listed: true },
                                })
                              }
                              disabled={busy}
                            >
                              No app
                            </button>
                            <button
                              type="button"
                              className={!form.acafAssociate.listed ? 'btn-primary btn-sm' : 'btn-ghost btn-sm'}
                              onClick={() =>
                                setForm({
                                  ...form,
                                  acafAssociate: { ...form.acafAssociate, listed: false },
                                })
                              }
                              disabled={busy}
                            >
                              Fora do app
                            </button>
                          </div>
                        </div>
                        {form.acafAssociate.cadastralMode === 'spreadsheet' ? (
                          <p className="muted field-span-2 acaf-import-foot">
                            Última importação do arquivo:{' '}
                            {unit.acafAssociate?.importedAt
                              ? new Date(unit.acafAssociate.importedAt).toLocaleString('pt-BR')
                              : '—'}
                          </p>
                        ) : null}
                      </div>
                    </section>
                  ) : null}
                  {isHealthNetwork ? (
                    <div className="field-span-full network-platform-fees" style={{ marginTop: 8 }}>
                      <h3 className="section-subtitle">Taxa de repasse (Saúde)</h3>
                      <div className="network-platform-fees-layout">
                        <p className="network-platform-fees-intro muted unit-tab-help">
                          Ordem: <strong>ponto</strong> → <strong>clínica</strong> → padrão global Saúde (
                          {formatPercentPtBr(platformDefaults.healthFeePercent)}
                          {network?.dailyFeePercentOverride != null
                            ? ` · nesta clínica ${formatPercentPtBr(network.dailyFeePercentOverride)}`
                            : ''}
                          ). Deixe em branco para herdar. O preço da consulta é definido no cadastro do profissional.
                        </p>
                        <div className="network-platform-fees-cards">
                          <div className="network-platform-fee-card">
                            <div className="network-platform-fee-card-head">
                              <span className="network-platform-fee-card-title">Taxa de repasse (Saúde)</span>
                              <span
                                className={`network-platform-fee-badge ${
                                  String(dailyOverrideInput).trim() ? 'network-platform-fee-badge--fixed' : ''
                                }`}
                              >
                                {String(dailyOverrideInput).trim() ? 'Só este ponto' : 'Herdando'}
                              </span>
                            </div>
                            <label className="network-platform-fee-field">
                              <span>Percentual (opcional)</span>
                              <input
                                className="input"
                                type="text"
                                inputMode="decimal"
                                autoComplete="off"
                                spellCheck={false}
                                placeholder={`Clínica / padrão ${formatPercentPtBr(healthRepasseClinicDefault)}`}
                                value={dailyOverrideInput}
                                onChange={(e) => setDailyOverrideInput(e.target.value)}
                                disabled={busy}
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : null}
                  <label className="field-span-2">
                    <span>Descrição</span>
                    <textarea
                      rows={4}
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                    />
                  </label>
                </div>
              ) : null}

              {activeTab === 'endereco' ? (
                <div className="unit-edit-tab-panel field-span-full" role="tabpanel">
                  <UnitAddressFields
                    value={form}
                    onChange={patchForm}
                    disabled={busy}
                    embedded
                  />
                </div>
              ) : null}

              {activeTab === 'horario' ? (
                <div className="unit-edit-tab-panel field-span-full" role="tabpanel">
                  <UnitWeeklyHoursFields
                    value={form.weeklySchedule}
                    onChange={(weeklySchedule) => setForm({ ...form, weeklySchedule })}
                    disabled={busy}
                    embedded
                  />
                </div>
              ) : null}

              {activeTab === 'diarias' ? (
                <div className="unit-edit-tab-panel field-span-full" role="tabpanel">
                  <label>
                    <span>Diária avulsa</span>
                    <p className="muted unit-tab-help">
                      {isHealthNetwork
                        ? 'Consultas agendadas são cobradas como diária por horário (configurada no portal movly.saúde).'
                        : 'Define se a unidade aceita venda de diárias avulsas pelo app.'}
                    </p>
                    <div className="toggle-row">
                      <button
                        type="button"
                        className={form.dailyPassActive ? 'btn-primary btn-sm' : 'btn-ghost btn-sm'}
                        onClick={() => setForm({ ...form, dailyPassActive: true })}
                      >
                        Ativa
                      </button>
                      <button
                        type="button"
                        className={!form.dailyPassActive ? 'btn-primary btn-sm' : 'btn-ghost btn-sm'}
                        onClick={() => setForm({ ...form, dailyPassActive: false })}
                      >
                        Inativa
                      </button>
                    </div>
                  </label>
                  <div className="field-span-full network-platform-fees" style={{ marginTop: 16 }}>
                    <h3 className="section-subtitle">
                      {isHealthNetwork ? 'Taxa de repasse (Saúde)' : 'Taxa da plataforma (unidade)'}
                    </h3>
                    <div className="network-platform-fees-layout">
                      {isHealthNetwork ? (
                        <p className="network-platform-fees-intro muted unit-tab-help">
                          Ordem: <strong>ponto</strong> → <strong>clínica</strong> → padrão global Saúde (
                          {formatPercentPtBr(platformDefaults.healthFeePercent)}
                          {network?.dailyFeePercentOverride != null
                            ? ` · nesta clínica ${formatPercentPtBr(network.dailyFeePercentOverride)}`
                            : ''}
                          ). Deixe em branco para herdar.
                        </p>
                      ) : (
                        <p className="network-platform-fees-intro muted unit-tab-help">
                          Ordem de aplicação: <strong>unidade</strong> → <strong>rede</strong> → padrão global (
                          <strong>Sistema → Configurações</strong>
                          : planos {formatPercentPtBr(platformDefaults.connectFeePercent)} · diárias{' '}
                          {formatPercentPtBr(platformDefaults.dailyFeePercent)}). Deixe em branco para herdar da rede /
                          global. Use vírgula ou ponto nas decimais.
                        </p>
                      )}
                      <div className="network-platform-fees-cards">
                        {!isHealthNetwork ? (
                        <div className="network-platform-fee-card">
                          <div className="network-platform-fee-card-head">
                            <span className="network-platform-fee-card-title">Planos de assinatura</span>
                            <span
                              className={`network-platform-fee-badge ${
                                String(connectOverrideInput).trim() ? 'network-platform-fee-badge--fixed' : ''
                              }`}
                            >
                              {String(connectOverrideInput).trim() ? 'Só esta unidade' : 'Herdando'}
                            </span>
                          </div>
                          <label className="network-platform-fee-field">
                            <span>Percentual (opcional)</span>
                            <input
                              className="input"
                              type="text"
                              inputMode="decimal"
                              autoComplete="off"
                              spellCheck={false}
                              placeholder={`Rede / padrão ${formatPercentPtBr(platformDefaults.connectFeePercent)}`}
                              value={connectOverrideInput}
                              onChange={(e) => setConnectOverrideInput(e.target.value)}
                              disabled={busy}
                            />
                          </label>
                        </div>
                        ) : null}
                        <div className="network-platform-fee-card">
                          <div className="network-platform-fee-card-head">
                            <span className="network-platform-fee-card-title">
                              {isHealthNetwork ? 'Taxa de repasse (Saúde)' : 'Diárias avulsas'}
                            </span>
                            <span
                              className={`network-platform-fee-badge ${
                                String(dailyOverrideInput).trim() ? 'network-platform-fee-badge--fixed' : ''
                              }`}
                            >
                              {String(dailyOverrideInput).trim() ? 'Só esta unidade' : 'Herdando'}
                            </span>
                          </div>
                          <label className="network-platform-fee-field">
                            <span>Percentual (opcional)</span>
                            <input
                              className="input"
                              type="text"
                              inputMode="decimal"
                              autoComplete="off"
                              spellCheck={false}
                              placeholder={`Clínica / padrão ${formatPercentPtBr(
                                isHealthNetwork ? healthRepasseClinicDefault : platformDefaults.dailyFeePercent,
                              )}`}
                              value={dailyOverrideInput}
                              onChange={(e) => setDailyOverrideInput(e.target.value)}
                              disabled={busy}
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="field-span-full form-actions panel-actions">
                <CrudFormActions
                  busy={busy}
                  onCancel={onBack.toNetwork}
                  submitLabel="Salvar alterações"
                  onDelete={removeUnit}
                  showDelete
                  deleteLabel="Excluir unidade"
                />
              </div>
            </form>
          ) : null}

          {activeTab === 'fotos' ? (
            <div className="unit-edit-tab-panel" role="tabpanel">
              <UnitPhotosField
                unitId={unitId}
                heroPhoto={unit.heroPhotoDataUrl}
                galleryPhotos={unit.galleryPhotoDataUrls}
                onChange={(photos) => {
                  setUnit((current) => ({ ...current, ...photos }));
                }}
                disabled={busy}
                embedded
              />
            </div>
          ) : null}

          {activeTab === 'acesso' ? (
            <div className="unit-edit-tab-panel" role="tabpanel">
              <UnitPartnerUsersField unitId={unitId} disabled={busy} embedded />
            </div>
          ) : null}

          {activeTab === 'checkins' ? (
            <div className="unit-edit-tab-panel" role="tabpanel">
              <UnitCheckInsField unitId={unitId} disabled={busy} />
            </div>
          ) : null}

          {activeTab === 'clientes' ? (
            <div className="unit-edit-tab-panel" role="tabpanel">
              <UnitPrimaryMembersField unitId={unitId} />
            </div>
          ) : null}
        </div>
    </section>
  );

  return (
    <div className="page-stack">
      <PageHeader
        breadcrumbs={[
          { label: 'Parceiros', onClick: onBack.toList },
          { label: network.name, onClick: onBack.toNetwork },
          { label: form.unitName },
        ]}
        title={form.unitName}
        subtitle={`${network.name} · ${formatUnitLocation(form)}`}
        actions={
          <button type="button" className="btn-ghost" onClick={onBack.toNetwork}>
            {copy.unitEditBack}
          </button>
        }
      />
      {unitPanel}
      <SuccessFlashEffect message={message} />
      {error ? <p className="error-text">{error}</p> : null}
    </div>
  );
}
