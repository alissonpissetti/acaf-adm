import { useEffect, useMemo, useState } from 'react';
import { updateMyProfile } from '../api/auth.js';
import { fetchJobPositions, fetchUserGroups } from '../api/access-control.js';
import { fetchAssociations } from '../api/admin.js';
import { deleteUser, updateUser } from '../api/users.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { UserAvatarField } from '../components/UserAvatarField.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { appConfirm } from '../components/confirm/appConfirm.js';
import { CrudAlerts } from '../components/crud/CrudAlerts.jsx';
import { CrudFormActions, CrudViewActions } from '../components/crud/CrudFormActions.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { UserConnectBillingSection } from '../components/UserConnectBillingSection.jsx';
import { UserSavedPaymentMethodsSection } from '../components/UserSavedPaymentMethodsSection.jsx';
import { UserTransactionsSection } from '../components/UserTransactionsSection.jsx';
import { UserAccessContextSection } from '../components/UserAccessContextSection.jsx';
import { PasswordInput } from '../components/PasswordInput.jsx';
import { buildCrudRecordPageHeader } from '../crud/crudRecordPageHeader.js';
import {
  formatCpfInput,
  formatMobilePhoneInput,
  normalizeCpf,
  normalizeMobilePhone,
} from '../utils/person.js';

function personFieldsFromUser(user) {
  return {
    name: user.name,
    cpf: user.cpf ? formatCpfInput(user.cpf) : '',
    mobilePhone: user.mobilePhone ? formatMobilePhoneInput(user.mobilePhone) : '',
    active: user.active,
    password: '',
    userGroupId: user.userGroupId ?? '',
    jobPositionId: user.jobPositionId ?? '',
    associationId: user.associationId ?? '',
  };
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
  const { user: currentUser, refreshProfile, bumpAvatarImage } = useAuth();
  const [form, setForm] = useState(() => personFieldsFromUser(user));
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl ?? null);
  const [avatarColor, setAvatarColor] = useState(user.avatarColor ?? null);
  const [groups, setGroups] = useState([]);
  const [positions, setPositions] = useState([]);
  const [associationOptions, setAssociationOptions] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const isSelf = currentUser?.id === user.id;
  const goBack = typeof onBack === 'function' ? onBack : onBack?.toList;
  const goCancel = onCancel ?? goBack;

  const pageHeader = useMemo(() => {
    const statusLabel = user.active ? 'Ativo' : 'Inativo';
    const groupLabel = user.userGroupName ? ` · ${user.userGroupName}` : '';
    return buildCrudRecordPageHeader({
      listLabel: 'Usuários',
      goToList: goBack,
      entityLabel: 'usuário',
      recordName: user.name,
      mode: readOnly ? 'view' : 'edit',
      subtitle: `${user.email} · ${statusLabel}${groupLabel}`,
    });
  }, [goBack, readOnly, user.active, user.email, user.name, user.userGroupName]);

  useEffect(() => {
    setForm(personFieldsFromUser(user));
    setAvatarUrl(user.avatarUrl ?? null);
    setAvatarColor(user.avatarColor ?? null);
    setError('');
    setMessage('');
  }, [user]);

  useEffect(() => {
    Promise.all([fetchUserGroups(), fetchJobPositions(), fetchAssociations()])
      .then(([groupRows, positionRows, associationRows]) => {
        setGroups(groupRows);
        setPositions(positionRows);
        setAssociationOptions(Array.isArray(associationRows) ? associationRows : []);
      })
      .catch(() => {
        setGroups([]);
        setPositions([]);
        setAssociationOptions([]);
      });
  }, []);

  const saveUser = async (ev) => {
    ev.preventDefault();
    if (readOnly) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const patch = {
        name: form.name,
        cpf: normalizeCpf(form.cpf),
        mobilePhone: normalizeMobilePhone(form.mobilePhone),
        active: form.active,
        userGroupId: form.userGroupId || null,
        jobPositionId: form.jobPositionId || null,
        associationId: form.associationId || null,
      };
      if (form.password.trim()) {
        patch.password = form.password;
      }
      await updateUser(user.id, patch);
      setForm((current) => ({ ...current, password: '' }));
      setMessage(isSelf ? 'Seus dados foram atualizados.' : 'Usuário atualizado.');
      if (isSelf) {
        await refreshProfile();
      }
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeUser = async () => {
    const confirmed = await appConfirm({
      title: 'Remover usuário',
      message: `Remover o usuário "${user.name}"? Esta ação não pode ser desfeita.`,
      confirmLabel: 'Remover',
      cancelLabel: 'Cancelar',
      tone: 'danger',
    });
    if (!confirmed) return;

    setBusy(true);
    setError('');
    setMessage('');
    try {
      await deleteUser(user.id);
      onDeleted?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-stack crud-record-page user-edit-page">
      <PageHeader
        breadcrumbs={pageHeader.breadcrumbs}
        title={pageHeader.title}
        subtitle={pageHeader.subtitle}
      />

      <CrudAlerts error={error} message={message} />

      <section className="panel">
        <div className="panel-header panel-header--meta-only">
          <h2>Dados do usuário</h2>
        </div>
        <div className="panel-body">
          <form className="form-grid" onSubmit={saveUser}>
            <section className="form-section field-span-full">
              <h3 className="form-section-title">Perfil</h3>
              <div className="form-grid-inner">
                {isSelf ? (
                  <div className="field-span-full">
                    {readOnly ? (
                      <div className="user-avatar-field user-avatar-field-readonly">
                        <Avatar name={user.name} src={avatarUrl} color={avatarColor} size="lg" />
                        <div className="user-avatar-copy">
                          <strong>Foto de perfil</strong>
                        </div>
                      </div>
                    ) : (
                      <UserAvatarField
                        name={form.name || user.name}
                        avatarUrl={avatarUrl}
                        avatarColor={avatarColor}
                        onChange={async (nextUrl, nextColor) => {
                          setAvatarUrl(nextUrl);
                          if (nextColor) setAvatarColor(nextColor);
                          await refreshProfile();
                          bumpAvatarImage();
                        }}
                        onColorChange={async (nextColor) => {
                          await updateMyProfile({ avatarColor: nextColor });
                          setAvatarColor(nextColor);
                          await refreshProfile();
                        }}
                      />
                    )}
                  </div>
                ) : readOnly && (avatarUrl || avatarColor) ? (
                  <div className="field-span-full user-avatar-field user-avatar-field-readonly">
                    <Avatar name={user.name} src={avatarUrl} color={avatarColor} size="lg" />
                    <div className="user-avatar-copy">
                      <strong>Foto de perfil</strong>
                    </div>
                  </div>
                ) : null}

                <label>
                  <span>Nome</span>
                  <input
                    className="input"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    disabled={readOnly}
                  />
                </label>

                <label>
                  <span>CPF</span>
                  <input
                    className="input"
                    value={form.cpf}
                    onChange={(e) => setForm({ ...form, cpf: formatCpfInput(e.target.value) })}
                    placeholder="000.000.000-00"
                    inputMode="numeric"
                    autoComplete="off"
                    disabled={readOnly}
                  />
                </label>

                <label>
                  <span>Celular</span>
                  <input
                    className="input"
                    value={form.mobilePhone}
                    onChange={(e) =>
                      setForm({ ...form, mobilePhone: formatMobilePhoneInput(e.target.value) })
                    }
                    placeholder="(00) 00000-0000"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    disabled={readOnly}
                  />
                </label>

                <label className="field-span-2">
                  <span>E-mail</span>
                  <input className="input" type="email" value={user.email} disabled readOnly />
                </label>
              </div>
            </section>

            <section className="form-section field-span-full">
              <h3 className="form-section-title">Acesso e vínculos</h3>
              <div className="form-grid-inner">
                {readOnly ? (
                  <label>
                    <span>Status</span>
                    <span className={form.active ? 'badge badge-success' : 'badge badge-muted'}>
                      {form.active ? 'Ativo' : 'Inativo'}
                    </span>
                  </label>
                ) : (
                  <label className="field-span-full">
                    <span className="checkbox-inline">
                      <input
                        type="checkbox"
                        checked={form.active}
                        disabled={busy || isSelf}
                        onChange={(e) => setForm({ ...form, active: e.target.checked })}
                      />
                      Usuário ativo
                    </span>
                    {isSelf ? (
                      <small className="muted">Você não pode inativar seu próprio usuário.</small>
                    ) : null}
                  </label>
                )}

                <label>
                  <span>Grupo de acesso</span>
                  <select
                    className="input"
                    value={form.userGroupId}
                    onChange={(e) => setForm({ ...form, userGroupId: e.target.value })}
                    disabled={readOnly}
                  >
                    <option value="">Sem grupo</option>
                    {groups.map((group) => (
                      <option key={group.id} value={group.id}>
                        {group.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>Cargo</span>
                  <select
                    className="input"
                    value={form.jobPositionId}
                    onChange={(e) => setForm({ ...form, jobPositionId: e.target.value })}
                    disabled={readOnly}
                  >
                    <option value="">Sem cargo</option>
                    {positions.map((position) => (
                      <option key={position.id} value={position.id}>
                        {position.name}
                        {position.departmentName ? ` — ${position.departmentName}` : ''}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field-span-2">
                  <span>Associação (portal de parceiros)</span>
                  {readOnly ? (
                    <input
                      className="input"
                      type="text"
                      value={
                        associationOptions.find((a) => a.id === form.associationId)?.name ??
                        user.associationName ??
                        '—'
                      }
                      disabled
                      readOnly
                    />
                  ) : (
                    <select
                      className="input"
                      value={form.associationId}
                      onChange={(e) => setForm({ ...form, associationId: e.target.value })}
                    >
                      <option value="">Nenhuma — sem acesso ao portal da associação</option>
                      {associationOptions.map((association) => (
                        <option key={association.id} value={association.id}>
                          {association.name} ({association.slug})
                        </option>
                      ))}
                    </select>
                  )}
                  <small className="muted">
                    Portal de parceiros associados — define qual associação o usuário vê ao entrar.
                  </small>
                </label>
              </div>
            </section>

            {!readOnly ? (
              <section className="form-section field-span-full">
                <h3 className="form-section-title">Senha</h3>
                <div className="form-grid-inner">
                  <label className="field-span-2">
                    <span>Nova senha</span>
                    <PasswordInput
                      value={form.password}
                      onChange={(password) => setForm({ ...form, password })}
                      placeholder="Deixe em branco para manter a atual"
                      minLength={6}
                    />
                  </label>
                </div>
              </section>
            ) : null}

            <div className="field-span-full form-actions">
              {readOnly ? (
                <CrudViewActions onBack={goBack} onEdit={onEdit} />
              ) : (
                <CrudFormActions
                  busy={busy}
                  onCancel={goCancel}
                  submitLabel="Salvar alterações"
                  onDelete={!isSelf ? removeUser : undefined}
                  showDelete={!isSelf}
                  deleteLabel="Remover usuário"
                />
              )}
            </div>
          </form>
        </div>
      </section>

      <UserAccessContextSection userId={user.id} roleLabels={user.roleLabels ?? []} />

      <UserSavedPaymentMethodsSection userId={user.id} />
      <UserConnectBillingSection userId={user.id} />
      <UserTransactionsSection userId={user.id} />
    </div>
  );
}