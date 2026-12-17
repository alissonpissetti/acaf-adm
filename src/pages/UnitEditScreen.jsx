import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  deleteUnit,
  fetchAssociations,
  getPlatformFeeDefaults,
  getUnits,
  syncAssociationMembers,
  updateUnit,
} from '../api/admin.js';
import { confirmCrudDelete } from '../crud/crudUtils.js';
import { appConfirm } from '../components/confirm/appConfirm.js';
import { SuccessFlashEffect } from '../components/flash/FlashMessageProvider.jsx';
import { UnitAddressFields } from '../components/UnitAddressFields.jsx';
import { UnitCheckInsField } from '../components/UnitCheckInsField.jsx';
import { UnitPrimaryMembersField } from '../components/UnitPrimaryMembersField.jsx';
import { UnitPartnerUsersField } from '../components/UnitPartnerUsersField.jsx';
import { UnitPhotosField } from '../components/UnitPhotosField.jsx';
import { UnitWeeklyHoursFields } from '../components/UnitWeeklyHoursFields.jsx';
import {
  NdChip,
  NdFieldError,
  NdInstantBadge,
  NdLabelText,
  NdSwitch,
  UnitDangerZone,
  UnitDetailHeader,
  UnitErrorSummary,
  UnitSaveBar,
} from '../components/units/UnitDetailParts.jsx';
import { unitToAddressForm } from '../utils/address.js';
import { formatTodayHours, weeklyScheduleFromUnit } from '../utils/weeklySchedule.js';
import { formatCnpjFromDigits } from '../utils/cnpj.js';
import {
  acafAssociateFormFromUnit,
  normalizeCnpjInput,
  payloadFromAcafForm,
} from '../utils/acafAssociateForm.js';
import { formatPercentPtBr, parseOptionalPercent } from '../utils/parsePercentInput.js';
import { partnerVerticalCopy } from '../utils/partnerVerticalCopy.js';
import { resolveStoragePublicUrl } from '../utils/storagePublicUrl.js';
import { resolveUnitPhotoSrc } from '../utils/unitPhotoSrc.js';
import {
  errorsByField,
  unitFieldErrorId,
  unitFieldId,
  validateUnitForm,
} from '../utils/unitFormValidation.js';
import '../styles/network-detail-view.css';
import '../styles/unit-edit-view.css';

const UNIT_FORM_ID = 'unit-edit-form';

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

function formFromUnit(found) {
  return {
    unitName: found.unitName ?? '',
    weeklySchedule: weeklyScheduleFromUnit(found),
    description: found.description ?? '',
    dailyPassActive: found.dailyPassActive ?? false,
    ...unitToAddressForm(found),
    acafAssociate: acafAssociateFormFromUnit(found),
  };
}

function snapshotOf(form, connectInput, dailyInput) {
  return JSON.stringify({ form, connectInput, dailyInput });
}

function coverSrcOf(unitId, ref) {
  const resolved = resolveUnitPhotoSrc(unitId, ref, 'hero');
  if (!resolved) return null;
  return resolved.startsWith('/api/') ? resolved : resolveStoragePublicUrl(resolved) ?? resolved;
}

export function UnitEditScreen({ network, unitId, onBack, onUpdated }) {
  const isHealthNetwork = network?.movlyVertical === 'health';
  const copy = useMemo(() => partnerVerticalCopy(network?.movlyVertical), [network?.movlyVertical]);
  const unitNoun = isHealthNetwork ? 'ponto' : 'unidade';
  const tabs = useMemo(() => {
    const labeled = TABS.map((tab) => (tab.id === 'dados' ? { ...tab, label: copy.unitTabDados } : tab));
    if (!isHealthNetwork) return labeled;
    return labeled.filter((tab) => tab.id !== 'checkins' && tab.id !== 'clientes' && tab.id !== 'diarias');
  }, [copy.unitTabDados, isHealthNetwork]);
  const tabIds = useMemo(() => tabs.map((tab) => tab.id), [tabs]);

  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab = tabParam && tabIds.includes(tabParam) ? tabParam : 'dados';
  const setActiveTab = useCallback(
    (id) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (id === 'dados') next.delete('tab');
          else next.set('tab', id);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const [unit, setUnit] = useState(null);
  const [form, setForm] = useState(null);
  const [baseline, setBaseline] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [partnerUsersCount, setPartnerUsersCount] = useState(null);
  // Check-ins e Clientes (sem campos do formulário) montam na primeira visita e depois só ficam escondidos.
  const [visitedTabs, setVisitedTabs] = useState(() => new Set([activeTab]));
  const [platformDefaults, setPlatformDefaults] = useState({
    connectFeePercent: 20,
    dailyFeePercent: 20,
    healthFeePercent: 20,
  });
  const [connectOverrideInput, setConnectOverrideInput] = useState('');
  const [dailyOverrideInput, setDailyOverrideInput] = useState('');
  const [associationOptions, setAssociationOptions] = useState([]);
  const [consultBusy, setConsultBusy] = useState(false);
  const fiscalRef = useRef(null);
  const tabListRef = useRef(null);
  const tabRefs = useRef({});

  const healthRepasseClinicDefault = useMemo(() => {
    if (network?.dailyFeePercentOverride != null && network.dailyFeePercentOverride !== '') {
      return Number(network.dailyFeePercentOverride);
    }
    return platformDefaults.healthFeePercent;
  }, [network?.dailyFeePercentOverride, platformDefaults.healthFeePercent]);

  const applyUnit = useCallback((found) => {
    const nextForm = formFromUnit(found);
    const connect = found.connectFeePercentOverride != null ? String(found.connectFeePercentOverride) : '';
    const daily = found.dailyFeePercentOverride != null ? String(found.dailyFeePercentOverride) : '';
    setUnit(found);
    setForm(nextForm);
    setConnectOverrideInput(connect);
    setDailyOverrideInput(daily);
    setBaseline(snapshotOf(nextForm, connect, daily));
  }, []);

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
        applyUnit(found);
      })
      .catch((err) => setError(err.message));
  }, [network.id, unitId, applyUnit, copy.unitNotFound]);

  // Marca a aba como visitada (painéis "lazy" ficam montados depois da primeira visita).
  useEffect(() => {
    setVisitedTabs((current) => (current.has(activeTab) ? current : new Set([...current, activeTab])));
  }, [activeTab]);

  // Mantém a aba ativa visível na barra rolável (celular), sem rolar a página.
  useEffect(() => {
    const list = tabListRef.current;
    const el = tabRefs.current[activeTab];
    if (!list || !el || list.scrollWidth <= list.clientWidth) return;
    const left = el.offsetLeft;
    const right = left + el.offsetWidth;
    if (left < list.scrollLeft) {
      list.scrollTo({ left: Math.max(0, left - 16), behavior: 'smooth' });
    } else if (right > list.scrollLeft + list.clientWidth) {
      list.scrollTo({ left: right - list.clientWidth + 16, behavior: 'smooth' });
    }
  }, [activeTab, unit]);

  const snapshot = form ? snapshotOf(form, connectOverrideInput, dailyOverrideInput) : '';
  const dirty = Boolean(form) && Boolean(baseline) && snapshot !== baseline;

  // Aviso ao sair (recarregar/fechar) com alterações não salvas.
  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (ev) => {
      ev.preventDefault();
      ev.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const validationErrors = useMemo(
    () =>
      submitAttempted
        ? validateUnitForm(form, {
            connectOverrideInput,
            dailyOverrideInput,
            isHealthNetwork,
            withFees: true,
            nameLabel: copy.unitNameLabel,
          })
        : [],
    [submitAttempted, form, connectOverrideInput, dailyOverrideInput, isHealthNetwork, copy.unitNameLabel],
  );
  const fieldErrors = useMemo(() => errorsByField(validationErrors), [validationErrors]);
  const errorCountByTab = useMemo(() => {
    const counts = {};
    for (const err of validationErrors) counts[err.tab] = (counts[err.tab] ?? 0) + 1;
    return counts;
  }, [validationErrors]);
  const tabLabelOf = useCallback((id) => tabs.find((tab) => tab.id === id)?.label ?? id, [tabs]);

  const patchForm = (patch) => {
    setForm((current) => ({
      ...current,
      ...(typeof patch === 'function' ? patch(current) : patch),
    }));
  };

  const patchAcaf = (patch) => {
    setForm((current) => ({ ...current, acafAssociate: { ...current.acafAssociate, ...patch } }));
  };

  const goToField = useCallback(
    (err) => {
      if (!err) return;
      setActiveTab(err.tab);
      if (err.fiscal && fiscalRef.current) fiscalRef.current.open = true;
      requestAnimationFrame(() => {
        window.setTimeout(() => {
          const el = document.getElementById(unitFieldId(err.field));
          if (!el) return;
          el.scrollIntoView({ block: 'center', behavior: 'smooth' });
          el.focus({ preventScroll: true });
        }, 0);
      });
    },
    [setActiveTab],
  );

  const guardLeave = async (action) => {
    if (dirty) {
      const ok = await appConfirm({
        title: 'Sair sem salvar?',
        message: 'Há alterações não salvas nesta ' + unitNoun + '. Se sair agora, elas serão perdidas.',
        confirmLabel: 'Sair sem salvar',
        cancelLabel: 'Continuar editando',
        tone: 'danger',
      });
      if (!ok) return;
    }
    action?.();
  };

  const discardChanges = async () => {
    const ok = await appConfirm({
      title: 'Descartar alterações?',
      message: 'Os campos voltam para o que está salvo. Fotos e acessos já gravados não mudam.',
      confirmLabel: 'Descartar',
      cancelLabel: 'Continuar editando',
      tone: 'danger',
    });
    if (!ok || !baseline) return;
    const saved = JSON.parse(baseline);
    setForm(saved.form);
    setConnectOverrideInput(saved.connectInput);
    setDailyOverrideInput(saved.dailyInput);
    setSubmitAttempted(false);
    setError('');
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
        'Prévia da API: ação «' +
          row.action +
          '»' +
          (row.protected ? ' (unidade protegida — só status)' : '') +
          (row.changes?.length ? ' — ' + row.changes.length + ' campo(s) na API.' : '.'),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setConsultBusy(false);
    }
  };

  const saveUnit = async (ev) => {
    ev.preventDefault();
    if (busy) return;
    setSubmitAttempted(true);
    setError('');
    setMessage('');
    const errs = validateUnitForm(form, {
      connectOverrideInput,
      dailyOverrideInput,
      isHealthNetwork,
      withFees: true,
      nameLabel: copy.unitNameLabel,
    });
    if (errs.length) {
      goToField(errs[0]);
      return;
    }
    setBusy(true);
    try {
      const dailyParsed = parseOptionalPercent(dailyOverrideInput);
      const connectParsed = isHealthNetwork ? undefined : parseOptionalPercent(connectOverrideInput);
      const patch = {
        unitName: form.unitName.trim(),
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
        applyUnit(refreshed);
      } else {
        setBaseline(snapshotOf(form, connectOverrideInput, dailyOverrideInput));
      }
      setSubmitAttempted(false);
      setMessage(isHealthNetwork ? 'Ponto atualizado.' : 'Unidade atualizada.');
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeUnit = async () => {
    if (!unit) return;
    if (!(await confirmCrudDelete(unit.unitName))) return;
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

  const onTabKeyDown = (ev) => {
    const index = tabIds.indexOf(activeTab);
    let next = null;
    if (ev.key === 'ArrowRight') next = tabIds[(index + 1) % tabIds.length];
    else if (ev.key === 'ArrowLeft') next = tabIds[(index - 1 + tabIds.length) % tabIds.length];
    else if (ev.key === 'Home') next = tabIds[0];
    else if (ev.key === 'End') next = tabIds[tabIds.length - 1];
    if (!next) return;
    ev.preventDefault();
    setActiveTab(next);
    tabRefs.current[next]?.focus();
  };

  if (!unit && !error) {
    return (
      <div className="page-stack nd nd-unit">
        <section className="nd-card">
          <div className="nd-card-body">{copy.unitLoading}</div>
        </section>
      </div>
    );
  }

  if (!unit || !form) {
    return (
      <div className="page-stack nd nd-unit">
        <section className="nd-card">
          <div className="nd-card-body nd-unit-notfound">
            <p className="nd-field-error" role="alert">
              {error || copy.unitNotFound}
            </p>
            <button type="button" className="btn-ghost" onClick={onBack.toNetwork}>
              {copy.unitEditBack}
            </button>
          </div>
        </section>
      </div>
    );
  }

  // ----- Cabeçalho (valores salvos) -----
  const savedAddress = unitToAddressForm(unit);
  const savedListed = unit.acafAssociate ? unit.acafAssociate.listed !== false : true;
  const galleryCount = unit.galleryPhotoDataUrls?.length ?? 0;
  const photosLabel = unit.heroPhotoDataUrl
    ? galleryCount
      ? 'Capa + ' + galleryCount + ' na galeria'
      : 'Só capa'
    : galleryCount
      ? galleryCount + ' na galeria, sem capa'
      : 'Sem fotos';
  const cityState = [savedAddress.city, savedAddress.state].filter(Boolean).join(' – ');
  const headerStats = [
    {
      label: 'Endereço',
      value: [cityState, savedAddress.neighborhood].filter(Boolean).join(' · ') || 'Não informado',
    },
    { label: 'Hoje', value: formatTodayHours(unit) },
    { label: 'Fotos', value: photosLabel },
    {
      label: isHealthNetwork ? 'Acesso ao portal' : 'Acesso parceiro',
      value:
        partnerUsersCount == null
          ? 'Carregando…'
          : partnerUsersCount === 0
            ? 'Nenhum'
            : partnerUsersCount === 1
              ? '1 usuário'
              : partnerUsersCount + ' usuários',
    },
  ];
  const headerChips = [
    { key: 'vertical', label: isHealthNetwork ? 'Saúde' : 'Wellness', tone: 'vertical', dot: false },
    { key: 'listed', label: savedListed ? 'No app' : 'Fora do app', tone: savedListed ? 'success' : 'muted' },
    ...(!isHealthNetwork
      ? [
          {
            key: 'daily',
            label: unit.dailyPassActive ? 'Diária ativa' : 'Diária inativa',
            tone: unit.dailyPassActive ? 'success' : 'muted',
          },
        ]
      : []),
  ];

  // ----- Cadastro fiscal -----
  const acaf = form.acafAssociate;
  const isSpreadsheet = acaf?.cadastralMode === 'spreadsheet';
  const cnpjDisplay = isSpreadsheet ? formatCnpjFromDigits(unit.acafAssociate?.cnpj) : acaf?.cnpj;
  const associationName =
    associationOptions.find((a) => a.id === acaf?.associationId)?.name || acaf?.association || '';
  const fiscalSummary =
    [
      cnpjDisplay ? 'CNPJ ' + cnpjDisplay : '',
      associationName,
      isSpreadsheet ? 'importado da planilha' : acaf?.cadastralMode === 'manual' ? 'cadastro manual' : '',
      isHealthNetwork && String(dailyOverrideInput).trim() ? 'repasse ' + dailyOverrideInput + '%' : '',
    ]
      .filter(Boolean)
      .join(' · ') || 'Não preenchido';
  const fiscalErrorCount = validationErrors.filter((err) => err.fiscal).length;

  const inputA11y = (field) => ({
    id: unitFieldId(field),
    'aria-invalid': fieldErrors[field] ? 'true' : undefined,
    'aria-describedby': fieldErrors[field] ? unitFieldErrorId(field) : undefined,
  });

  const feeChip = (raw, fixedLabel) => (
    <NdChip tone={String(raw).trim() ? 'success' : 'muted'} dot={false}>
      {String(raw).trim() ? fixedLabel : 'Herdando'}
    </NdChip>
  );

  const panelProps = (id) => ({
    className: 'nd-card-body nd-tabpanel',
    role: 'tabpanel',
    id: 'unit-panel-' + id,
    'aria-labelledby': 'unit-tab-' + id,
    hidden: activeTab !== id,
    tabIndex: 0,
  });

  return (
    <div className="page-stack nd nd-edit nd-unit">
      <UnitDetailHeader
        mode="edit"
        name={unit.unitName}
        networkName={network.name}
        isHealth={isHealthNetwork}
        copy={copy}
        coverSrc={coverSrcOf(unitId, unit.heroPhotoDataUrl)}
        chips={headerChips}
        stats={headerStats}
        formId={UNIT_FORM_ID}
        busy={busy}
        submitLabel="Salvar alterações"
        backLabel={copy.unitEditBack}
        onBackToNetwork={() => void guardLeave(onBack.toNetwork)}
        onBackToList={() => void guardLeave(onBack.toList)}
      />

      <UnitErrorSummary errors={validationErrors} onGoTo={goToField} tabLabelOf={tabLabelOf} />
      {error ? <UnitErrorSummary serverError={error} /> : null}

      <section className="nd-card nd-tabs-card">
        <div
          className="nd-tabs"
          role="tablist"
          aria-label="Seções do cadastro"
          ref={tabListRef}
          onKeyDown={onTabKeyDown}
        >
          {tabs.map((tab) => {
            const n = errorCountByTab[tab.id] ?? 0;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                id={'unit-tab-' + tab.id}
                aria-controls={'unit-panel-' + tab.id}
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                className={selected ? 'nd-tab active' : 'nd-tab'}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
                {n ? (
                  <span className="nd-tab-err" aria-label={n === 1 ? '1 erro' : n + ' erros'}>
                    {n}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <form id={UNIT_FORM_ID} className="nd-unit-form" noValidate onSubmit={saveUnit}>
          {/* Dados */}
          <div {...panelProps('dados')}>
            <div className="nd-sub">
              <div className="nd-fields nd-fields--single">
                <label>
                  <NdLabelText required>{copy.unitNameLabel}</NdLabelText>
                  <input
                    {...inputA11y('unitName')}
                    value={form.unitName}
                    onChange={(e) => patchForm({ unitName: e.target.value })}
                    disabled={busy}
                    autoComplete="off"
                  />
                  <NdFieldError id={unitFieldErrorId('unitName')} message={fieldErrors.unitName} />
                </label>
                <label>
                  <NdLabelText optional>Descrição</NdLabelText>
                  <textarea
                    id={unitFieldId('description')}
                    rows={4}
                    value={form.description}
                    onChange={(e) => patchForm({ description: e.target.value })}
                    disabled={busy}
                  />
                  <small className="nd-field-hint">Aparece no app, na página da {unitNoun}.</small>
                </label>
              </div>
            </div>

            <div className="nd-sub">
              <h3 className="nd-sub-title">Catálogo do app</h3>
              <NdSwitch
                id={unitFieldId('listed')}
                checked={acaf?.listed !== false}
                onChange={(listed) => patchAcaf({ listed })}
                disabled={busy}
                label="Visível no app"
                onLabel="No app"
                offLabel="Fora do app"
                hint={
                  isSpreadsheet
                    ? 'Desligar só oculta a ' + unitNoun + ' no app; o cadastro continua salvo (útil após remoção na planilha).'
                    : 'Desligar só oculta a ' + unitNoun + ' no app; o cadastro continua salvo.'
                }
              />
            </div>

            <div className="nd-sub nd-sub--fiscal">
              <details className="nd-fiscal" ref={fiscalRef}>
                <summary>
                  <span className="nd-sub-title nd-sub-title--inline">Cadastro fiscal</span>
                  <span className="nd-summary-meta">{fiscalSummary}</span>
                  {fiscalErrorCount ? (
                    <span
                      className="nd-tab-err"
                      aria-label={fiscalErrorCount === 1 ? '1 erro' : fiscalErrorCount + ' erros'}
                    >
                      {fiscalErrorCount}
                    </span>
                  ) : null}
                  <span className="nd-caret" aria-hidden="true">
                    <span className="nd-caret-show">Mostrar ▾</span>
                    <span className="nd-caret-hide">Ocultar ▴</span>
                  </span>
                </summary>
                <div className="nd-fiscal-body">
                  <p className="nd-row-sub">
                    {isSpreadsheet
                      ? 'Dados da importação movly. O CNPJ veio da planilha e não pode ser alterado aqui; uma nova importação pode sobrescrever os demais campos.'
                      : 'Preencha ou corrija os dados fiscais. O CNPJ pode ser informado manualmente quando a ' +
                        unitNoun +
                        ' não veio de planilha.'}
                  </p>
                  <div className="nd-fields">
                    <label>
                      <span>CNPJ</span>
                      <input
                        id={unitFieldId('cnpj')}
                        value={cnpjDisplay ?? ''}
                        onChange={isSpreadsheet ? undefined : (e) => patchAcaf({ cnpj: normalizeCnpjInput(e.target.value) })}
                        disabled={busy || isSpreadsheet}
                        readOnly={isSpreadsheet}
                        className={isSpreadsheet ? 'input-disabled' : undefined}
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="00.000.000/0000-00"
                      />
                    </label>
                    <label>
                      <span>Razão social</span>
                      <input
                        id={unitFieldId('legalName')}
                        value={acaf.legalName}
                        onChange={(e) => patchAcaf({ legalName: e.target.value })}
                        disabled={busy}
                      />
                    </label>
                    <label className="select-field">
                      <NdLabelText optional>Agrupador comercial</NdLabelText>
                      <select
                        id={unitFieldId('associationId')}
                        value={acaf.associationId ?? ''}
                        onChange={(e) => patchAcaf({ associationId: e.target.value })}
                        disabled={busy}
                      >
                        <option value="">Nenhum</option>
                        {associationOptions.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} ({a.slug})
                          </option>
                        ))}
                      </select>
                      <small className="nd-field-hint">Define em qual portal de associação o parceiro aparece.</small>
                    </label>
                    <label>
                      <span>{isSpreadsheet ? 'Associação (planilha)' : 'Associação (texto livre)'}</span>
                      <input
                        id={unitFieldId('association')}
                        value={acaf.association}
                        onChange={(e) => patchAcaf({ association: e.target.value })}
                        disabled={busy}
                      />
                    </label>
                    <label>
                      <span>Data de assinatura</span>
                      <input
                        id={unitFieldId('signedAt')}
                        type="date"
                        value={acaf.signedAt}
                        onChange={(e) => patchAcaf({ signedAt: e.target.value })}
                        disabled={busy}
                      />
                    </label>
                    <label>
                      <NdLabelText optional>Complemento fiscal</NdLabelText>
                      <input
                        id={unitFieldId('fiscalComplement')}
                        value={acaf.complement ?? ''}
                        onChange={(e) => patchAcaf({ complement: e.target.value })}
                        disabled={busy}
                      />
                    </label>
                  </div>

                  {acaf.contactEmail || acaf.contactPhone ? (
                    <dl className="nd-dl nd-fiscal-contacts">
                      {acaf.contactEmail ? (
                        <div>
                          <dt>E-mail fiscal</dt>
                          <dd>{acaf.contactEmail}</dd>
                        </div>
                      ) : null}
                      {acaf.contactPhone ? (
                        <div>
                          <dt>Telefone fiscal</dt>
                          <dd>{acaf.contactPhone}</dd>
                        </div>
                      ) : null}
                    </dl>
                  ) : null}

                  <div className="nd-fiscal-sync">
                    <label className="checkbox-inline">
                      <input
                        type="checkbox"
                        checked={Boolean(acaf.externalSyncLocked)}
                        onChange={(e) => patchAcaf({ externalSyncLocked: e.target.checked })}
                        disabled={busy}
                      />
                      Bloquear sincronização via API da associação (automática e em lote)
                    </label>
                    {acaf.associationId ? (
                      <button
                        type="button"
                        className="btn-ghost btn-sm"
                        disabled={busy || consultBusy}
                        onClick={() => void consultAcafPreview()}
                      >
                        {consultBusy ? 'Consultando…' : 'Consultar na API da associação (prévia)'}
                      </button>
                    ) : null}
                  </div>

                  {isSpreadsheet ? (
                    <p className="nd-row-sub">
                      Última importação do arquivo:{' '}
                      {unit.acafAssociate?.importedAt
                        ? new Date(unit.acafAssociate.importedAt).toLocaleString('pt-BR')
                        : '—'}
                    </p>
                  ) : null}

                  {isHealthNetwork ? (
                    <div className="nd-fiscal-fee">
                      <h4 className="nd-sub-title">Taxa de repasse (Saúde)</h4>
                      <p className="nd-row-sub">
                        Vale a taxa do ponto; se ficar em branco, vale a da clínica e depois o padrão global Saúde (
                        {formatPercentPtBr(platformDefaults.healthFeePercent)}
                        {network?.dailyFeePercentOverride != null
                          ? ' · nesta clínica ' + formatPercentPtBr(network.dailyFeePercentOverride)
                          : ''}
                        ). O preço da consulta é definido no cadastro do profissional.
                      </p>
                      <div className="nd-fee-row">
                        <label>
                          <NdLabelText optional>Percentual</NdLabelText>
                          <input
                            {...inputA11y('dailyFeePercentOverride')}
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            spellCheck={false}
                            placeholder={'Clínica / padrão ' + formatPercentPtBr(healthRepasseClinicDefault)}
                            value={dailyOverrideInput}
                            onChange={(e) => setDailyOverrideInput(e.target.value)}
                            disabled={busy}
                          />
                          <NdFieldError
                            id={unitFieldErrorId('dailyFeePercentOverride')}
                            message={fieldErrors.dailyFeePercentOverride}
                          />
                        </label>
                        {feeChip(dailyOverrideInput, 'Só este ponto')}
                      </div>
                    </div>
                  ) : null}
                </div>
              </details>
            </div>
          </div>

          {/* Endereço */}
          <div {...panelProps('endereco')}>
            <UnitAddressFields value={form} onChange={patchForm} disabled={busy} layout="nd" errors={fieldErrors} />
          </div>

          {/* Horário */}
          <div {...panelProps('horario')}>
            <UnitWeeklyHoursFields
              value={form.weeklySchedule}
              onChange={(weeklySchedule) => patchForm({ weeklySchedule })}
              disabled={busy}
              layout="nd"
              errors={fieldErrors}
            />
          </div>

          {/* Diárias (Wellness) */}
          {!isHealthNetwork ? (
            <div {...panelProps('diarias')}>
              <div className="nd-sub">
                <NdSwitch
                  id={unitFieldId('dailyPassActive')}
                  checked={Boolean(form.dailyPassActive)}
                  onChange={(dailyPassActive) => patchForm({ dailyPassActive })}
                  disabled={busy}
                  label="Diária avulsa"
                  onLabel="Ativa"
                  offLabel="Inativa"
                  hint="A unidade aceita venda de diárias avulsas pelo app."
                />
              </div>
              <div className="nd-sub">
                <h3 className="nd-sub-title">Taxa da plataforma</h3>
                <p className="nd-row-sub nd-fee-intro">
                  Vale a taxa da unidade; se ficar em branco, vale a da rede e depois o padrão global (planos{' '}
                  {formatPercentPtBr(platformDefaults.connectFeePercent)} · diárias{' '}
                  {formatPercentPtBr(platformDefaults.dailyFeePercent)}). Deixe em branco para herdar.
                </p>
                <div className="nd-fields">
                  <div className="nd-fee">
                    <div className="nd-fee-head">
                      <span className="nd-fee-title">Planos de assinatura</span>
                      {feeChip(connectOverrideInput, 'Só esta unidade')}
                    </div>
                    <label>
                      <NdLabelText optional>Percentual</NdLabelText>
                      <input
                        {...inputA11y('connectFeePercentOverride')}
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder={'Rede / padrão ' + formatPercentPtBr(platformDefaults.connectFeePercent)}
                        value={connectOverrideInput}
                        onChange={(e) => setConnectOverrideInput(e.target.value)}
                        disabled={busy}
                      />
                      <NdFieldError
                        id={unitFieldErrorId('connectFeePercentOverride')}
                        message={fieldErrors.connectFeePercentOverride}
                      />
                    </label>
                  </div>
                  <div className="nd-fee">
                    <div className="nd-fee-head">
                      <span className="nd-fee-title">Diárias avulsas</span>
                      {feeChip(dailyOverrideInput, 'Só esta unidade')}
                    </div>
                    <label>
                      <NdLabelText optional>Percentual</NdLabelText>
                      <input
                        {...inputA11y('dailyFeePercentOverride')}
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder={'Rede / padrão ' + formatPercentPtBr(platformDefaults.dailyFeePercent)}
                        value={dailyOverrideInput}
                        onChange={(e) => setDailyOverrideInput(e.target.value)}
                        disabled={busy}
                      />
                      <NdFieldError
                        id={unitFieldErrorId('dailyFeePercentOverride')}
                        message={fieldErrors.dailyFeePercentOverride}
                      />
                    </label>
                  </div>
                </div>
                <small className="nd-field-hint">Use vírgula ou ponto nas decimais (ex.: 22,5).</small>
              </div>
            </div>
          ) : null}
        </form>

        {/* Painéis com gravação própria (fora do formulário) */}
        <div {...panelProps('fotos')}>
          <NdInstantBadge text="Envio, remoção e troca de capa são gravados na hora, sem precisar de “Salvar”." />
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

        <div {...panelProps('acesso')}>
          <NdInstantBadge text="Adicionar ou remover pessoas vale na hora, sem precisar de “Salvar”." />
          <UnitPartnerUsersField
            unitId={unitId}
            disabled={busy}
            embedded
            layout="nd"
            onUsersChange={(rows) => setPartnerUsersCount(Array.isArray(rows) ? rows.length : 0)}
          />
        </div>

        {!isHealthNetwork ? (
          <>
            <div {...panelProps('checkins')}>
              <NdInstantBadge text="Cancelar um check-in vale na hora." />
              {visitedTabs.has('checkins') ? <UnitCheckInsField unitId={unitId} disabled={busy} /> : null}
            </div>
            <div {...panelProps('clientes')}>
              {visitedTabs.has('clientes') ? <UnitPrimaryMembersField unitId={unitId} /> : null}
            </div>
          </>
        ) : null}
      </section>

      <UnitDangerZone
        title={isHealthNetwork ? 'Excluir ponto' : 'Excluir unidade'}
        text={(isHealthNetwork ? 'Remove o ponto' : 'Remove a unidade') + ' e seus vínculos. Esta ação não pode ser desfeita.'}
        buttonLabel={isHealthNetwork ? 'Excluir ponto' : 'Excluir unidade'}
        onDelete={() => void removeUnit()}
        busy={busy}
      />

      <UnitSaveBar
        visible={dirty}
        busy={busy}
        formId={UNIT_FORM_ID}
        onDiscard={() => void discardChanges()}
      />

      <SuccessFlashEffect message={message} />
    </div>
  );
}
