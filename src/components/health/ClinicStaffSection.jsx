import { useCallback, useEffect, useState } from 'react';
import { AppLoading } from '../crud/AppLoading.jsx';
import { NdChip } from '../networks/NetworkDetailParts.jsx';
import { initialsOf, formatDateBr } from '../../utils/networkDetailFormat.js';
import {
  createHealthClinicStaff,
  listHealthClinicStaff,
  removeHealthClinicStaff,
} from '../../api/admin.js';
import { useFlashMessage } from '../flash/FlashMessageProvider.jsx';
import { appConfirm } from '../confirm/appConfirm.js';

/**
 * Equipe administrativa (secretária) da clínica — acesso ao portal movly.saúde apenas para
 * operar agenda e pacientes. Não vê financeiro nem edita cadastro da clínica (diferente do gestor).
 */
export function ClinicStaffSection({ networkId, readOnly, formOpen, onFormOpenChange, onChanged }) {
  const flash = useFlashMessage();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [removingUserId, setRemovingUserId] = useState('');
  const [inviteUrl, setInviteUrl] = useState('');

  const load = useCallback(async () => {
    if (!networkId) return;
    setLoading(true);
    try {
      const data = await listHealthClinicStaff(networkId);
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      flash.error(err.message ?? 'Não foi possível carregar a equipe administrativa.');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [networkId, flash]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (ev) => {
    ev.preventDefault();
    setBusy(true);
    setInviteUrl('');
    try {
      const res = await createHealthClinicStaff(networkId, { email: email.trim() || undefined });
      if (res.inviteUrl) {
        setInviteUrl(res.inviteUrl);
        flash.success(
          'Convite de secretária gerado. Envie o link — ele abre o cadastro no portal movly.saúde.',
          10000,
        );
      } else if (res.linkMode === 'immediate') {
        flash.success(
          res.alreadyLinked
            ? `«${res.existingUserName ?? 'Usuário'}» já era secretária desta clínica.`
            : `«${res.existingUserName ?? 'Usuário'}» vinculada como secretária — acesso imediato ao portal.`,
          8000,
        );
      }
      setEmail('');
      if (!res.inviteUrl) onFormOpenChange?.(false);
      await load();
      await onChanged?.();
    } catch (err) {
      flash.error(err.message ?? 'Não foi possível adicionar a secretária.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (row) => {
    const name = row.name || row.email || 'esta pessoa';
    const ok = await appConfirm({
      title: 'Remover secretária da clínica',
      message:
        `O acesso de «${name}» às agendas desta clínica será encerrado. ` +
        'O login na plataforma e outros acessos são mantidos.',
      confirmLabel: 'Remover acesso',
      cancelLabel: 'Cancelar',
      tone: 'danger',
    });
    if (!ok) return;
    setRemovingUserId(row.userId);
    try {
      await removeHealthClinicStaff(networkId, row.userId);
      setRows((list) => list.filter((r) => r.userId !== row.userId));
      flash.success('Acesso da secretária removido.');
      await onChanged?.();
    } catch (err) {
      flash.error(err.message ?? 'Não foi possível remover.');
    } finally {
      setRemovingUserId('');
    }
  };

  const copyInvite = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      flash.success('Link copiado.', 4000);
    } catch {
      flash.error('Não foi possível copiar.');
    }
  };

  const editing = !readOnly;
  // Modo consulta sem ninguém na equipe: nada a mostrar.
  if (!editing && !loading && rows.length === 0) return null;

  return (
    <div className="clinic-staff-section" aria-labelledby="nd-clinic-staff-title">
      <div className="nd-card-head">
        <h3 id="nd-clinic-staff-title" className="nd-card-title">
          Equipe administrativa
          {!loading && rows.length > 0 ? <span className="nd-count">{rows.length}</span> : null}
        </h3>
      </div>
      <p className="muted clinic-professionals-access-note">
        <strong>Secretária</strong> acessa o portal movly.saúde só para <strong>agenda</strong> e{' '}
        <strong>pacientes</strong> de todos os profissionais — sem financeiro e sem editar a clínica
        (o gestor tem acesso completo).
      </p>

      {formOpen && editing ? (
        <form className="panel-body clinic-professionals-add-form" onSubmit={(ev) => void submit(ev)}>
          <h4 className="form-section-title">Nova secretária</h4>
          <p className="muted clinic-professionals-form-intro">
            Informe o e-mail: se a pessoa já tem conta na plataforma, o acesso é liberado na hora; caso
            contrário, geramos um <strong>link de convite</strong> para ela criar o login no portal.
          </p>
          <div className="form-grid clinic-professionals-add-grid">
            <label className="field-span-full">
              <span>E-mail</span>
              <input
                className="input"
                type="email"
                placeholder="Opcional — sem e-mail, geramos um link genérico de convite"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
                autoComplete="off"
              />
            </label>
            <div className="field-span-full form-actions">
              <button type="submit" className="btn-primary btn-sm" disabled={busy}>
                {busy ? 'Salvando…' : 'Adicionar e gerar convite'}
              </button>
              <button
                type="button"
                className="btn-ghost btn-sm"
                disabled={busy}
                onClick={() => onFormOpenChange?.(false)}
              >
                Cancelar
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {inviteUrl ? (
        <div className="panel-body solo-health-invite-bar">
          <p className="muted solo-health-invite-bar__label">
            Link de onboarding da secretária (portal movly.saúde · válido 14 dias)
          </p>
          <div className="network-partner-invite-url-row">
            <input className="input network-partner-invite-url-input" readOnly value={inviteUrl} />
            <button type="button" className="btn-ghost btn-sm" onClick={() => void copyInvite()}>
              Copiar
            </button>
            <a className="btn-ghost btn-sm" href={inviteUrl} target="_blank" rel="noopener noreferrer">
              Abrir
            </a>
            <button type="button" className="btn-ghost btn-sm" onClick={() => setInviteUrl('')}>
              Fechar
            </button>
          </div>
        </div>
      ) : null}

      {loading ? (
        <AppLoading label="Carregando equipe administrativa…" />
      ) : rows.length === 0 ? (
        <p className="nd-empty-inline">
          Nenhuma secretária vinculada ainda. Use «Adicionar secretária» para gerar o acesso.
        </p>
      ) : (
        <ul className="nd-people" aria-label="Secretárias vinculadas à clínica">
          {rows.map((row) => {
            const name = row.name || 'Usuário sem nome';
            const linkedAt = formatDateBr(row.linkedAt);
            return (
              <li
                key={row.id ?? row.userId}
                className={editing ? 'nd-person nd-person--removable' : 'nd-person'}
              >
                <span className="nd-avatar" aria-hidden="true">
                  {initialsOf(name)}
                </span>
                <span className="nd-person-id">
                  <span className="nd-person-name">{name}</span>
                  <span className="nd-person-mail">{row.email || 'Sem e-mail'}</span>
                </span>
                <NdChip tone={row.active ? 'success' : 'muted'}>{row.active ? 'Ativa' : 'Inativa'}</NdChip>
                {linkedAt ? (
                  <span className="nd-person-date" title={formatDateBr(row.linkedAt, { withTime: true })}>
                    Vinculada em {linkedAt}
                  </span>
                ) : (
                  <span className="nd-person-date" />
                )}
                {editing ? (
                  <button
                    type="button"
                    className="btn-ghost btn-sm btn-danger"
                    disabled={Boolean(removingUserId)}
                    aria-label={`Remover acesso de ${name}`}
                    onClick={() => void handleRemove(row)}
                  >
                    {removingUserId === row.userId ? 'Removendo…' : 'Remover acesso'}
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
