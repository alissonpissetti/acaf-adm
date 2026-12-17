import { useCallback, useMemo, useState } from 'react';
import { createUser } from '../api/users.js';
import { PasswordInput } from '../components/PasswordInput.jsx';
import { NdFieldError, NdLabelText, UnitErrorSummary } from '../components/units/UnitDetailParts.jsx';
import { UserDetailHeader } from '../components/users/UserDetailParts.jsx';
import {
  formatCpfInput,
  formatMobilePhoneInput,
  normalizeCpf,
  normalizeMobilePhone,
} from '../utils/person.js';
import {
  errorsByField,
  mapUserApiError,
  USER_PASSWORD_MIN,
  userFieldErrorId,
  userFieldId,
  validateUserForm,
} from '../utils/userFormValidation.js';
import '../styles/network-detail-view.css';
import '../styles/unit-edit-view.css';
import '../styles/user-detail-view.css';

const USER_CREATE_FORM_ID = 'user-create-form';

const STEPS = [
  { label: 'Identificação e acesso', current: true },
  { label: 'Grupo, cargo e vínculos', current: false },
];

export function UserCreateScreen({ onBack, onCreated }) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    cpf: '',
    mobilePhone: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [serverFieldErrors, setServerFieldErrors] = useState({});

  const validationErrors = useMemo(
    () => (submitAttempted ? validateUserForm(form, { mode: 'create' }) : []),
    [submitAttempted, form],
  );
  const allErrors = useMemo(() => {
    const serverList = Object.values(serverFieldErrors);
    const serverFields = new Set(serverList.map((err) => err.field));
    return [...validationErrors.filter((err) => !serverFields.has(err.field)), ...serverList];
  }, [validationErrors, serverFieldErrors]);
  const fieldErrors = useMemo(() => errorsByField(allErrors), [allErrors]);

  const patchForm = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    if (serverFieldErrors[field]) {
      setServerFieldErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    }
  };

  const inputA11y = (field) => ({
    id: userFieldId(field),
    'aria-invalid': fieldErrors[field] ? 'true' : undefined,
    'aria-describedby': fieldErrors[field] ? userFieldErrorId(field) : undefined,
  });

  const goToField = useCallback((err) => {
    if (!err) return;
    requestAnimationFrame(() => {
      const el = document.getElementById(userFieldId(err.field));
      if (!el) return;
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el.focus({ preventScroll: true });
    });
  }, []);

  const onSubmit = async (ev) => {
    ev.preventDefault();
    setSubmitAttempted(true);
    setServerFieldErrors({});
    setError('');
    const errors = validateUserForm(form, { mode: 'create' });
    if (errors.length) {
      goToField(errors[0]);
      return;
    }
    setBusy(true);
    try {
      const created = await createUser({
        ...form,
        name: form.name.trim(),
        email: form.email.trim(),
        cpf: normalizeCpf(form.cpf),
        mobilePhone: normalizeMobilePhone(form.mobilePhone),
      });
      onCreated(created);
    } catch (err) {
      const mapped = mapUserApiError(err.message, { mode: 'create' });
      if (mapped) {
        setServerFieldErrors({ [mapped.field]: mapped });
        goToField(mapped);
      } else {
        setError(err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-stack nd nd-user nd-unit nd-edit">
      <UserDetailHeader
        mode="create"
        steps={STEPS}
        formId={USER_CREATE_FORM_ID}
        busy={busy}
        onBack={onBack}
      />

      <UnitErrorSummary errors={allErrors} onGoTo={goToField} />
      {error ? <UnitErrorSummary serverError={error} /> : null}

      <form id={USER_CREATE_FORM_ID} className="nd-create-form" noValidate onSubmit={onSubmit}>
        <section className="nd-card" aria-labelledby="user-create-id-title">
          <div className="nd-card-head">
            <h2 id="user-create-id-title" className="nd-card-title">
              Identificação
            </h2>
          </div>
          <div className="nd-card-body">
            <div className="nd-fields">
              <label className="nd-field-full">
                <NdLabelText required>Nome</NdLabelText>
                <input
                  {...inputA11y('name')}
                  value={form.name}
                  onChange={(e) => patchForm('name', e.target.value)}
                  placeholder="Nome completo"
                  autoComplete="off"
                  autoFocus
                  disabled={busy}
                />
                <NdFieldError id={userFieldErrorId('name')} message={fieldErrors.name} />
              </label>
              <label>
                <NdLabelText optional>CPF</NdLabelText>
                <input
                  {...inputA11y('cpf')}
                  value={form.cpf}
                  onChange={(e) => patchForm('cpf', formatCpfInput(e.target.value))}
                  placeholder="000.000.000-00"
                  inputMode="numeric"
                  autoComplete="off"
                  disabled={busy}
                />
                <NdFieldError id={userFieldErrorId('cpf')} message={fieldErrors.cpf} />
              </label>
              <label>
                <NdLabelText optional>Celular</NdLabelText>
                <input
                  {...inputA11y('mobilePhone')}
                  value={form.mobilePhone}
                  onChange={(e) => patchForm('mobilePhone', formatMobilePhoneInput(e.target.value))}
                  placeholder="(00) 00000-0000"
                  type="tel"
                  inputMode="tel"
                  autoComplete="off"
                  disabled={busy}
                />
                <NdFieldError id={userFieldErrorId('mobilePhone')} message={fieldErrors.mobilePhone} />
              </label>
            </div>
          </div>
        </section>

        <section className="nd-card" aria-labelledby="user-create-access-title">
          <div className="nd-card-head">
            <h2 id="user-create-access-title" className="nd-card-title">
              Acesso
            </h2>
          </div>
          <div className="nd-card-body">
            <div className="nd-fields">
              <label>
                <NdLabelText required>E-mail</NdLabelText>
                <input
                  {...inputA11y('email')}
                  aria-describedby={fieldErrors.email ? userFieldErrorId('email') : userFieldId('email') + '-hint'}
                  type="email"
                  value={form.email}
                  onChange={(e) => patchForm('email', e.target.value)}
                  placeholder="usuario@exemplo.com.br"
                  autoComplete="off"
                  disabled={busy}
                />
                {fieldErrors.email ? (
                  <NdFieldError id={userFieldErrorId('email')} message={fieldErrors.email} />
                ) : (
                  <small id={userFieldId('email') + '-hint'} className="nd-field-hint">
                    Será o login. Não pode ser alterado depois pelo admin.
                  </small>
                )}
              </label>
              <label htmlFor={userFieldId('password')}>
                <NdLabelText required>Senha inicial</NdLabelText>
                <PasswordInput
                  id={userFieldId('password')}
                  value={form.password}
                  onChange={(password) => patchForm('password', password)}
                  autoComplete="new-password"
                  disabled={busy}
                  aria-invalid={fieldErrors.password ? 'true' : undefined}
                  aria-describedby={
                    fieldErrors.password ? userFieldErrorId('password') : userFieldId('password') + '-hint'
                  }
                />
                {fieldErrors.password ? (
                  <NdFieldError id={userFieldErrorId('password')} message={fieldErrors.password} />
                ) : (
                  <small id={userFieldId('password') + '-hint'} className="nd-field-hint">
                    Mínimo de {USER_PASSWORD_MIN} caracteres. Combine com a pessoa por um canal seguro.
                  </small>
                )}
              </label>
            </div>
          </div>
        </section>

        <p className="nd-next-step">
          <strong>Próximo passo:</strong> depois de criar, você define grupo de acesso, cargo e associação na
          tela do usuário, na aba “Acesso e vínculos”.
        </p>
      </form>
    </div>
  );
}
