import { useEffect, useMemo, useState } from 'react';
import { createUnit } from '../api/admin.js';
import { UnitAddressFields } from '../components/UnitAddressFields.jsx';
import { UnitWeeklyHoursFields } from '../components/UnitWeeklyHoursFields.jsx';
import {
  NdFieldError,
  NdLabelText,
  UnitDetailHeader,
  UnitErrorSummary,
  UnitSaveBar,
} from '../components/units/UnitDetailParts.jsx';
import { appConfirm } from '../components/confirm/appConfirm.js';
import { emptyUnitAddress } from '../utils/address.js';
import { defaultWeeklySchedule } from '../utils/weeklySchedule.js';
import { partnerVerticalCopy } from '../utils/partnerVerticalCopy.js';
import {
  errorsByField,
  unitFieldErrorId,
  unitFieldId,
  validateUnitForm,
} from '../utils/unitFormValidation.js';
import '../styles/network-detail-view.css';
import '../styles/unit-edit-view.css';

const UNIT_CREATE_FORM_ID = 'unit-create-form';

const SECTION_LABEL = {
  dados: 'Identificação',
  endereco: 'Endereço',
  horario: 'Horário',
};

function makeEmptyForm() {
  return {
    unitName: '',
    description: '',
    weeklySchedule: defaultWeeklySchedule(),
    ...emptyUnitAddress,
  };
}

export function UnitCreateScreen({ network, onBack, onCreated }) {
  const isHealthNetwork = network?.movlyVertical === 'health';
  const copy = useMemo(() => partnerVerticalCopy(network?.movlyVertical), [network?.movlyVertical]);
  const unitNoun = isHealthNetwork ? 'ponto' : 'unidade';
  const [initialForm] = useState(makeEmptyForm);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(initialForm), [form, initialForm]);

  useEffect(() => {
    if (!dirty || busy) return undefined;
    const onBeforeUnload = (ev) => {
      ev.preventDefault();
      ev.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty, busy]);

  const validationErrors = useMemo(
    () => (submitAttempted ? validateUnitForm(form, { nameLabel: copy.unitNameLabel }) : []),
    [submitAttempted, form, copy.unitNameLabel],
  );
  const fieldErrors = useMemo(() => errorsByField(validationErrors), [validationErrors]);

  const patchForm = (patch) => {
    setForm((current) => ({
      ...current,
      ...(typeof patch === 'function' ? patch(current) : patch),
    }));
  };

  const goToField = (err) => {
    if (!err) return;
    const el = document.getElementById(unitFieldId(err.field));
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.focus({ preventScroll: true });
  };

  const guardLeave = async (action) => {
    if (dirty) {
      const ok = await appConfirm({
        title: 'Sair sem cadastrar?',
        message: 'Os dados preenchidos nesta ' + unitNoun + ' serão perdidos.',
        confirmLabel: 'Sair sem cadastrar',
        cancelLabel: 'Continuar preenchendo',
        tone: 'danger',
      });
      if (!ok) return;
    }
    action?.();
  };

  const onSubmit = async (ev) => {
    ev.preventDefault();
    if (busy) return;
    setSubmitAttempted(true);
    setError('');
    const errs = validateUnitForm(form, { nameLabel: copy.unitNameLabel });
    if (errs.length) {
      window.requestAnimationFrame(() => goToField(errs[0]));
      return;
    }
    setBusy(true);
    try {
      const payload = { ...form, unitName: form.unitName.trim(), networkId: network.id };
      const units = await createUnit(payload);
      const created = units.find((unit) => unit.unitName === payload.unitName) ?? units[units.length - 1];
      onCreated(created);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const steps = [
    { label: 'Dados, endereço e horário', current: true },
    { label: 'Fotos, acesso e diárias (depois de cadastrar)' },
  ];
  if (isHealthNetwork) steps[1] = { label: 'Fotos e acesso (depois de cadastrar)' };

  return (
    <div className="page-stack nd nd-edit nd-unit nd-unit-create">
      <UnitDetailHeader
        mode="create"
        networkName={network.name}
        isHealth={isHealthNetwork}
        copy={copy}
        chips={[{ key: 'vertical', label: isHealthNetwork ? 'Saúde' : 'Wellness', tone: 'vertical', dot: false }]}
        steps={steps}
        formId={UNIT_CREATE_FORM_ID}
        busy={busy}
        submitLabel={isHealthNetwork ? 'Cadastrar ponto' : 'Cadastrar unidade'}
        backLabel="Cancelar"
        onBackToNetwork={() => void guardLeave(onBack.toNetwork)}
        onBackToList={() => void guardLeave(onBack.toList)}
      />

      <UnitErrorSummary
        errors={validationErrors}
        onGoTo={goToField}
        tabLabelOf={(tab) => SECTION_LABEL[tab] ?? tab}
      />
      {error ? <UnitErrorSummary serverError={error} /> : null}

      <form id={UNIT_CREATE_FORM_ID} className="nd-unit-form nd-create-form" noValidate onSubmit={onSubmit}>
        <section className="nd-card" aria-labelledby="unit-create-id-title">
          <div className="nd-card-head">
            <h2 id="unit-create-id-title" className="nd-card-title">
              Identificação
            </h2>
          </div>
          <div className="nd-card-body">
            <div className="nd-fields nd-fields--single">
              <label>
                <NdLabelText required>{copy.unitNameLabel}</NdLabelText>
                <input
                  id={unitFieldId('unitName')}
                  aria-invalid={fieldErrors.unitName ? 'true' : undefined}
                  aria-describedby={fieldErrors.unitName ? unitFieldErrorId('unitName') : undefined}
                  value={form.unitName}
                  onChange={(e) => patchForm({ unitName: e.target.value })}
                  placeholder={copy.unitNamePlaceholder}
                  autoComplete="off"
                  disabled={busy}
                  autoFocus
                />
                <NdFieldError id={unitFieldErrorId('unitName')} message={fieldErrors.unitName} />
              </label>
            </div>
          </div>
        </section>

        <section className="nd-card" aria-labelledby="unit-create-addr-title">
          <div className="nd-card-head">
            <h2 id="unit-create-addr-title" className="nd-card-title">
              Endereço
            </h2>
          </div>
          <div className="nd-card-body">
            <UnitAddressFields value={form} onChange={patchForm} disabled={busy} layout="nd" errors={fieldErrors} />
          </div>
        </section>

        <section className="nd-card" aria-labelledby="unit-create-hours-title">
          <div className="nd-card-head">
            <h2 id="unit-create-hours-title" className="nd-card-title">
              Horário de funcionamento
            </h2>
            <span className="nd-card-sub">Já vem com um horário padrão. Ajuste o que for diferente.</span>
          </div>
          <div className="nd-card-body">
            <UnitWeeklyHoursFields
              value={form.weeklySchedule}
              onChange={(weeklySchedule) => patchForm({ weeklySchedule })}
              disabled={busy}
              layout="nd"
              errors={fieldErrors}
            />
          </div>
        </section>

        <section className="nd-card" aria-labelledby="unit-create-desc-title">
          <div className="nd-card-head">
            <h2 id="unit-create-desc-title" className="nd-card-title">
              Descrição
            </h2>
            <span className="nd-card-sub">Aparece no app, na página da {unitNoun}.</span>
          </div>
          <div className="nd-card-body">
            <label className="nd-block-label">
              <NdLabelText optional>Descrição</NdLabelText>
              <textarea
                id={unitFieldId('description')}
                rows={4}
                value={form.description}
                onChange={(e) => patchForm({ description: e.target.value })}
                disabled={busy}
              />
            </label>
          </div>
        </section>

        <p className="nd-next-step">
          Depois de cadastrar, você vai para a edição {isHealthNetwork ? 'do ponto' : 'da unidade'} para adicionar
          fotos, liberar o acesso do parceiro{isHealthNetwork ? '' : ' e configurar diárias e taxas'}.
        </p>
      </form>

      <UnitSaveBar
        visible
        className="nd-savebar--create"
        busy={busy}
        busyLabel="Cadastrando…"
        formId={UNIT_CREATE_FORM_ID}
        submitLabel={isHealthNetwork ? 'Cadastrar ponto' : 'Cadastrar unidade'}
        statusText={<>Campos com <span className="nd-req">*</span> são obrigatórios.</>}
        discardLabel="Cancelar"
        onDiscard={() => void guardLeave(onBack.toNetwork)}
      />
    </div>
  );
}
