import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { updateMyProfile } from '../api/auth.js';
import { fetchJobPositions, fetchUserGroups } from '../api/access-control.js';
import { fetchAssociations } from '../api/admin.js';
import { deleteUser, updateUser } from '../api/users.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { UserAvatarField } from '../components/UserAvatarField.jsx';
import { appConfirm } from '../components/confirm/appConfirm.js';
import { SuccessFlashEffect } from '../components/flash/FlashMessageProvider.jsx';
import { UserAccessLinks } from '../components/UserAccessContextSection.jsx';
import { UserConnectBillingSection } from '../components/UserConnectBillingSection.jsx';
import { UserSavedPaymentMethodsSection } from '../components/UserSavedPaymentMethodsSection.jsx';
import { UserTransactionsSection } from '../components/UserTransactionsSection.jsx';
import {
  NdChip,
  NdFieldError,
  NdInstantBadge,
  NdLabelText,
  NdSwitch,
  UnitErrorSummary,
  UnitSaveBar,
} from '../components/units/UnitDetailParts.jsx';
import {
  UserDetailHeader,
  UserPasswordDialog,
  UserSecurityZone,
} from '../components/users/UserDetailParts.jsx';
import { formatDateBr } from '../utils/networkDetailFormat.js';
import { summarizeUserLinks, useUserAccessContext } from '../utils/userAccessContext.js';
import { USER_TABS } from '../utils/userDetailTabs.js';
import {
  formatCpfDisplay,
  formatCpfInput,
  formatMobilePhoneDisplay,
  formatMobilePhoneInput,
  normalizeCpf,
  normalizeMobilePhone,
} from '../utils/person.js';
import {
  errorsByField,
  mapUserApiError,
  userFieldErrorId,
  userFieldId,
  validateUserForm,
} from '../utils/userFormValidation.js';
import { buildWhatsAppInboxLink } from '../utils/whatsappInboxNavigation.js';
import '../styles/network-detail-view.css';
import '../styles/unit-edit-view.css';
import '../styles/user-detail-view.css';

const USER_FORM_ID = 'user-edit-form';
const TAB_IDS = USER_TABS.map((tab) => tab.id);
const NOT_INFORMED = 'Não informado';

function formFromUser(user) {
  return {
    name: user.name ?? '',
    cpf: user.cpf ? formatCpfInput(user.cpf) : '',
    mobilePhone: user.mobilePhone ? formatMobilePhoneInput(user.mobilePhone) : '',
    active: user.active !== false,
    userGroupId: user.userGroupId ?? '',
    jobPositionId: user.jobPositionId ?? '',
    associationId: user.associationId ?? '',
  };
}

const snapshotOf = (form) => JSON.stringify(form);

function Kv({ label, children, full = false }) {
  return (
    <div className={full ? 'nd-kv-full' : undefined}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function UserEditScreen({
  user,
  readOnly = false,
  onBack,
  onCancel,
  onEdit,
  onUpdated,
  onDeleted,
}) {
  const { user: currentUser, refreshProfile, bumpAvatarImage, hasPermission } = useAuth();
  const location = useLocation();
  const isSelf = currentUser?.id === user.id;
  const goBack = typeof onBack === 'function' ? onBack : onBack?.toList;
  const goView = onCancel ?? goBack;

  // Aba ativa na URL (&tab=acesso), mantida ao alternar consulta/edição.
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab = tabParam && TAB_IDS.includes(tabParam) ? tabParam : 'dados';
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

  const [form, setForm] = useState(() => formFromUser(user));
  const [baseline, setBaseline] = useState(() => snapshotOf(formFromUser(user)));
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl ?? null);
  const [avatarColor, setAvatarColor] = useState(user.avatarColor ?? null);
  const [avatarBust, setAvatarBust] = useState(0);
  const [groups, setGroups] = useState([]);
  const [positions, setPositions] = useState([]);
  const [associationOptions, setAssociationOptions] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [serverFieldErrors, setServerFieldErrors] = useState({});
  const [passwordOpen, setPasswordOpen] = useState(false);
  const tabListRef = useRef(null);
  const tabRefs = useRef({});

  const access = useUserAccessContext(user.id);

  useEffect(() => {
    const next = formFromUser(user);
    setForm(next);
    setBaseline(snapshotOf(next));
    setAvatarUrl(user.avatarUrl ?? null);
    setAvatarColor(user.avatarColor ?? null);
    setError('');
    setSubmitAttempted(false);
    setServerFieldErrors({});
  }, [user]);

  useEffect(() => {
    if (readOnly) return undefined;
    let cancelled = false;
    Promise.all([fetchUserGroups(), fetchJobPositions(), fetchAssociations()])
      .then(([groupRows, positionRows, associationRows]) => {
        if (cancelled) return;
        setGroups(Array.isArray(groupRows) ? groupRows : []);
        setPositions(Array.isArray(positionRows) ? positionRows : []);
        setAssociationOptions(Array.isArray(associationRows) ? associationRows : []);
      })
      .catch(() => {
        if (cancelled) return;
        setGroups([]);
        setPositions([]);
        setAssociationOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [readOnly]);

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
  }, [activeTab]);

  // Senha e foto são imediatas: não entram no "dirty".
  const dirty = !readOnly && snapshotOf(form) !== baseline;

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
    () => (submitAttempted && !readOnly ? validateUserForm(form) : []),
    [submitAttempted, readOnly, form],
  );
  const allErrors = useMemo(() => {
    const serverList = Object.values(serverFieldErrors);
    const serverFields = new Set(serverList.map((err) => err.field));
    return [...validationErrors.filter((err) => !serverFields.has(err.field)), ...serverList];
  }, [validationErrors, serverFieldErrors]);
  const fieldErrors = useMemo(() => errorsByField(allErrors), [allErrors]);
  const errorCountByTab = useMemo(() => {
    const counts = {};
    for (const err of allErrors) counts[err.tab] = (counts[err.tab] ?? 0) + 1;
    return counts;
  }, [allErrors]);
  const tabLabelOf = useCallback((id) => USER_TABS.find((tab) => tab.id === id)?.label ?? id, []);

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

  const goToField = useCallback(
    (err) => {
      if (!err) return;
      setActiveTab(err.tab);
      requestAnimationFrame(() => {
        window.setTimeout(() => {
          const el = document.getElementById(userFieldId(err.field));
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
        message: 'Há alterações não salvas neste usuário. Se sair agora, elas serão perdidas.',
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
      message: 'Os campos voltam para o que está salvo. Senha e foto já gravadas não mudam.',
      confirmLabel: 'Descartar',
      cancelLabel: 'Continuar editando',
      tone: 'danger',
    });
    if (!ok) return;
    setForm(JSON.parse(baseline));
    setSubmitAttempted(false);
    setServerFieldErrors({});
    setError('');
  };

  const saveUser = async (ev) => {
    ev.preventDefault();
    if (readOnly) return;
    setSubmitAttempted(true);
    setServerFieldErrors({});
    setError('');
    const errors = validateUserForm(form);
    if (errors.length) {
      goToField(errors[0]);
      return;
    }
    if (!isSelf && user.active !== false && !form.active) {
      const ok = await appConfirm({
        title: 'Inativar usuário',
        message: 'Inativar ' + user.name + '? A pessoa não conseguirá entrar até ser reativada.',
        confirmLabel: 'Inativar',
        cancelLabel: 'Voltar',
        tone: 'danger',
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      await updateUser(user.id, {
        name: form.name.trim(),
        cpf: normalizeCpf(form.cpf),
        mobilePhone: normalizeMobilePhone(form.mobilePhone),
        active: form.active,
        userGroupId: form.userGroupId || null,
        jobPositionId: form.jobPositionId || null,
        associationId: form.associationId || null,
      });
      setBaseline(snapshotOf(form));
      setSubmitAttempted(false);
      setMessage(isSelf ? 'Seus dados foram atualizados.' : 'Usuário atualizado.');
      if (isSelf) await refreshProfile();
      onUpdated?.();
    } catch (err) {
      const mapped = mapUserApiError(err.message);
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

  const removeUser = async () => {
    const confirmed = await appConfirm({
      title: 'Remover usuário',
      message:
        'Remover ' +
        user.name +
        ' (' +
        user.email +
        ')? O acesso e os vínculos com unidades parceiras serão removidos. Esta ação não pode ser desfeita.',
      confirmLabel: 'Remover usuário',
      cancelLabel: 'Cancelar',
      tone: 'danger',
    });
    if (!confirmed) return;
    setBusy(true);
    setError('');
    try {
      await deleteUser(user.id);
      onDeleted?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  // Grava na hora, separado do formulário (não mexe nas alterações pendentes).
  const setNewPassword = async (password) => {
    await updateUser(user.id, { password });
    setPasswordOpen(false);
    setMessage('Nova senha definida para ' + user.name + '.');
  };

  const onTabKeyDown = (ev) => {
    const index = TAB_IDS.indexOf(activeTab);
    let next = null;
    if (ev.key === 'ArrowRight') next = TAB_IDS[(index + 1) % TAB_IDS.length];
    else if (ev.key === 'ArrowLeft') next = TAB_IDS[(index - 1 + TAB_IDS.length) % TAB_IDS.length];
    else if (ev.key === 'Home') next = TAB_IDS[0];
    else if (ev.key === 'End') next = TAB_IDS[TAB_IDS.length - 1];
    if (!next) return;
    ev.preventDefault();
    setActiveTab(next);
    tabRefs.current[next]?.focus();
  };

  const roleLabels = (access.ctx?.roleLabels?.length ? access.ctx.roleLabels : user.roleLabels) ?? [];
  const isActive = user.active !== false;
  const headerChips = [
    { key: 'status', label: isActive ? 'Ativo' : 'Inativo', tone: isActive ? 'success' : 'muted' },
    ...roleLabels.map((label) => ({ key: 'role-' + label, label, tone: 'muted', dot: false })),
    ...(isSelf ? [{ key: 'self', label: 'Você', tone: 'muted', dot: false }] : []),
  ];
  const associationName = user.associationName ?? access.ctx?.association?.name ?? '';
  const headerStats = [
    { label: 'Grupo de acesso', value: user.userGroupName || 'Sem grupo' },
    { label: 'Cargo', value: user.jobPositionName || 'Sem cargo' },
    { label: 'Vínculos', value: summarizeUserLinks(access.ctx, { loading: access.loading }) },
    { label: 'Cadastro', value: formatDateBr(user.createdAt) || '—' },
  ];

  const canOpenWhatsApp = Boolean(hasPermission?.('comercial.leads') || hasPermission?.('sistema.evolution'));
  const phoneDigits = String(user.mobilePhone ?? '').replace(/\D/g, '');
  const waLink = canOpenWhatsApp && phoneDigits ? buildWhatsAppInboxLink(user.mobilePhone, location.pathname) : null;

  const panelProps = (id) => ({
    className: 'nd-card-body nd-tabpanel',
    role: 'tabpanel',
    id: 'user-panel-' + id,
    'aria-labelledby': 'user-tab-' + id,
    hidden: activeTab !== id,
    tabIndex: 0,
  });

  const payments = (
    <>
      <UserSavedPaymentMethodsSection userId={user.id} />
      <UserConnectBillingSection userId={user.id} />
      <UserTransactionsSection userId={user.id} />
    </>
  );

  const accessLinks = (
    <UserAccessLinks
      ctx={access.ctx}
      loading={access.loading}
      error={access.error}
      onRetry={access.reload}
      roleLabels={user.roleLabels ?? []}
    />
  );

  const emailBlock = (
    <div className="nd-sub">
      <dl className="nd-kv nd-kv-grid two">
        <Kv label="E-mail de acesso">{user.email}</Kv>
      </dl>
      <p className="nd-field-hint nd-kv-note">O e-mail de acesso não pode ser alterado pelo admin.</p>
    </div>
  );

  return (
    <div className={'page-stack nd nd-user nd-unit' + (readOnly ? '' : ' nd-edit')}>
      <UserDetailHeader
        mode={readOnly ? 'view' : 'edit'}
        name={user.name}
        avatarUrl={avatarUrl}
        avatarColor={avatarColor}
        avatarBust={avatarBust}
        chips={headerChips}
        stats={headerStats}
        formId={USER_FORM_ID}
        busy={busy}
        onEdit={onEdit}
        onView={() => void guardLeave(goView)}
        onBack={() => void guardLeave(goBack)}
      />

      {!readOnly ? <UnitErrorSummary errors={allErrors} onGoTo={goToField} tabLabelOf={tabLabelOf} /> : null}
      {error ? <UnitErrorSummary serverError={error} /> : null}

      <section className="nd-card nd-tabs-card">
        <div
          className="nd-tabs"
          role="tablist"
          aria-label="Seções do usuário"
          ref={tabListRef}
          onKeyDown={onTabKeyDown}
        >
          {USER_TABS.map((tab) => {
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
                id={'user-tab-' + tab.id}
                aria-controls={'user-panel-' + tab.id}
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

        {readOnly ? (
          <>
            <div {...panelProps('dados')}>
              <div className="nd-sub">
                <dl className="nd-kv nd-kv-grid two">
                  <Kv label="Nome">{user.name || NOT_INFORMED}</Kv>
                  <Kv label="E-mail de acesso">{user.email}</Kv>
                  <Kv label="CPF">{user.cpf ? formatCpfDisplay(user.cpf) : NOT_INFORMED}</Kv>
                  <Kv label="Celular">
                    {phoneDigits ? (
                      <span className="nd-user-phone">
                        <a href={'tel:+55' + phoneDigits}>{formatMobilePhoneDisplay(phoneDigits)}</a>
                        {waLink ? (
                          <Link
                            to={waLink.pathname}
                            state={waLink.state}
                            className="nd-link"
                            title="Abrir conversa no WhatsApp (inbox interno)"
                          >
                            WhatsApp
                          </Link>
                        ) : null}
                      </span>
                    ) : (
                      NOT_INFORMED
                    )}
                  </Kv>
                </dl>
                <p className="nd-field-hint nd-kv-note">O e-mail de acesso não pode ser alterado pelo admin.</p>
              </div>
            </div>

            <div {...panelProps('acesso')}>
              <div className="nd-sub">
                <h3 className="nd-sub-title">Status e acesso</h3>
                <dl className="nd-kv nd-kv-grid two">
                  <Kv label="Status">
                    <NdChip tone={isActive ? 'success' : 'muted'}>{isActive ? 'Ativo' : 'Inativo'}</NdChip>
                  </Kv>
                  <Kv label="Grupo de acesso">{user.userGroupName || 'Sem grupo'}</Kv>
                  <Kv label="Cargo">{user.jobPositionName || 'Sem cargo'}</Kv>
                  <Kv label="Associação (portal de parceiros)">{associationName || 'Nenhuma'}</Kv>
                </dl>
              </div>
              {accessLinks}
            </div>

            <div {...panelProps('pagamentos')}>{payments}</div>
          </>
        ) : (
          <form id={USER_FORM_ID} className="nd-user-form" noValidate onSubmit={saveUser}>
            <div {...panelProps('dados')}>
              <div className="nd-sub">
                <div className="nd-fields">
                  <label className="nd-field-full">
                    <NdLabelText required>Nome</NdLabelText>
                    <input
                      {...inputA11y('name')}
                      value={form.name}
                      onChange={(e) => patchForm('name', e.target.value)}
                      disabled={busy}
                      autoComplete="name"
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
                      autoComplete="tel"
                      disabled={busy}
                    />
                    <NdFieldError id={userFieldErrorId('mobilePhone')} message={fieldErrors.mobilePhone} />
                  </label>
                </div>
              </div>

              {emailBlock}

              <div className="nd-sub">
                <details className="nd-details nd-inline-details">
                  <summary>
                    <span className="nd-sub-title nd-sub-title--inline">Foto e cor do avatar</span>
                    <span className="nd-summary-meta">{isSelf ? 'Gravadas na hora' : 'Só o próprio usuário altera'}</span>
                    <span className="nd-caret" aria-hidden="true">
                      <span className="nd-caret-show">Mostrar ▾</span>
                      <span className="nd-caret-hide">Ocultar ▴</span>
                    </span>
                  </summary>
                  <div className="nd-inline-details-body">
                    {isSelf ? (
                      <>
                        <NdInstantBadge text="Foto e cor são gravadas na hora." />
                        <UserAvatarField
                          name={form.name || user.name}
                          avatarUrl={avatarUrl}
                          avatarColor={avatarColor}
                          onChange={async (nextUrl, nextColor) => {
                            setAvatarUrl(nextUrl);
                            if (nextColor) setAvatarColor(nextColor);
                            setAvatarBust((n) => n + 1);
                            await refreshProfile();
                            bumpAvatarImage();
                          }}
                          onColorChange={async (nextColor) => {
                            await updateMyProfile({ avatarColor: nextColor });
                            setAvatarColor(nextColor);
                            await refreshProfile();
                          }}
                        />
                      </>
                    ) : (
                      <div className="nd-user-avatar-readonly">
                        <Avatar name={user.name} src={avatarUrl} color={avatarColor} size="lg" />
                        <p className="nd-row-sub">Só o próprio usuário altera a foto, em “Meu perfil”.</p>
                      </div>
                    )}
                  </div>
                </details>
              </div>
            </div>

            <div {...panelProps('acesso')}>
              <div className="nd-sub">
                <h3 className="nd-sub-title">Status e acesso</h3>
                <NdSwitch
                  id={userFieldId('active')}
                  checked={form.active}
                  onChange={(active) => patchForm('active', active)}
                  disabled={busy || isSelf}
                  label="Usuário ativo"
                  onLabel="Ativo"
                  offLabel="Inativo"
                  hint={
                    isSelf
                      ? 'Você não pode inativar seu próprio usuário.'
                      : 'Desligado, o usuário não consegue entrar em nenhum portal nem no admin.'
                  }
                />
                <div className="nd-fields nd-user-access-fields">
                  <label>
                    <NdLabelText>Grupo de acesso</NdLabelText>
                    <select
                      id={userFieldId('userGroupId')}
                      value={form.userGroupId}
                      onChange={(e) => patchForm('userGroupId', e.target.value)}
                      disabled={busy}
                    >
                      <option value="">Sem grupo</option>
                      {form.userGroupId && !groups.some((g) => g.id === form.userGroupId) ? (
                        <option value={form.userGroupId}>{user.userGroupName || 'Grupo atual'}</option>
                      ) : null}
                      {groups.map((group) => (
                        <option key={group.id} value={group.id}>
                          {group.name}
                        </option>
                      ))}
                    </select>
                    <small className="nd-field-hint">Define as permissões no admin.</small>
                  </label>
                  <label>
                    <NdLabelText>Cargo</NdLabelText>
                    <select
                      id={userFieldId('jobPositionId')}
                      value={form.jobPositionId}
                      onChange={(e) => patchForm('jobPositionId', e.target.value)}
                      disabled={busy}
                    >
                      <option value="">Sem cargo</option>
                      {form.jobPositionId && !positions.some((p) => p.id === form.jobPositionId) ? (
                        <option value={form.jobPositionId}>{user.jobPositionName || 'Cargo atual'}</option>
                      ) : null}
                      {positions.map((position) => (
                        <option key={position.id} value={position.id}>
                          {position.name}
                          {position.departmentName ? ' — ' + position.departmentName : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="nd-field-full">
                    <NdLabelText>Associação (portal de parceiros)</NdLabelText>
                    <select
                      id={userFieldId('associationId')}
                      value={form.associationId}
                      onChange={(e) => patchForm('associationId', e.target.value)}
                      disabled={busy}
                    >
                      <option value="">Nenhuma — sem acesso ao portal da associação</option>
                      {form.associationId && !associationOptions.some((a) => a.id === form.associationId) ? (
                        <option value={form.associationId}>{associationName || 'Associação atual'}</option>
                      ) : null}
                      {associationOptions.map((association) => (
                        <option key={association.id} value={association.id}>
                          {association.name} ({association.slug})
                        </option>
                      ))}
                    </select>
                    <small className="nd-field-hint">Define qual associação o usuário vê ao entrar no portal de parceiros.</small>
                  </label>
                </div>
              </div>
              {accessLinks}
            </div>

            <div {...panelProps('pagamentos')}>{payments}</div>
          </form>
        )}
      </section>

      {!readOnly ? (
        <UserSecurityZone
          isSelf={isSelf}
          busy={busy}
          onSetPassword={() => setPasswordOpen(true)}
          onDelete={removeUser}
        />
      ) : null}

      {!readOnly ? (
        <UnitSaveBar visible={dirty} busy={busy} formId={USER_FORM_ID} onDiscard={discardChanges} />
      ) : null}

      <UserPasswordDialog
        open={passwordOpen}
        userName={user.name}
        onClose={() => setPasswordOpen(false)}
        onSubmit={setNewPassword}
      />

      <SuccessFlashEffect message={message} />
    </div>
  );
}
