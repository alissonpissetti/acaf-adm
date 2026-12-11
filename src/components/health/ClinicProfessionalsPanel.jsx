import { useCallback, useEffect, useMemo, useState } from 'react';
import { Mail } from 'lucide-react';
import { CrudListShell } from '../crud/CrudListShell.jsx';
import { CurrencyBrlInput } from '../CurrencyBrlInput.jsx';
import { useCrudList } from '../../crud/useCrudList.js';
import { LIST_PREFERENCE_KEYS } from '../../utils/listPreferencesStorage.js';
import {
  createHealthClinicProfessional,
  listHealthClinicProfessionals,
  lookupHealthProfessionalEmail,
  removeHealthClinicProfessional,
  resendHealthClinicProfessionalInvite,
} from '../../api/admin.js';
import { partnerVerticalCopy } from '../../utils/partnerVerticalCopy.js';
import { useFlashMessage } from '../flash/FlashMessageProvider.jsx';
import { appConfirm } from '../confirm/appConfirm.js';

function formatBrl(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function statusLabel(status) {
  if (status === 'active') return { text: 'Ativo', tone: 'badge-success' };
  if (status === 'pending') return { text: 'Pendente', tone: 'badge-warning' };
  if (status === 'removed') return { text: 'Removido', tone: 'badge-muted' };
  return { text: status ?? '—', tone: 'badge-muted' };
}

function submitLabelForLookup(emailLookup) {
  if (!emailLookup || emailLookup.status === 'empty' || emailLookup.status === 'invalid') {
    return 'Cadastrar e gerar convite';
  }
  if (emailLookup.status === 'existing_professional' && emailLookup.hasLogin) {
    return 'Vincular profissional à clínica';
  }
  return 'Cadastrar e gerar convite';
}

export function ClinicProfessionalsPanel({
  networkId,
  readOnly,
  busy,
  onOpenAgenda,
  onProfessionalsChanged,
}) {
  const copy = partnerVerticalCopy('health');
  const flash = useFlashMessage();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [addBusy, setAddBusy] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [consultPrice, setConsultPrice] = useState(89.9);
  const [emailLookup, setEmailLookup] = useState(null);
  const [emailLookupBusy, setEmailLookupBusy] = useState(false);
  const [inviteUrl, setInviteUrl] = useState('');

  const activeRows = useMemo(
    () => rows.filter((r) => r.status !== 'removed'),
    [rows],
  );

  const list = useCrudList(activeRows, {
    searchKeys: ['displayName', 'specialtiesLabel'],
    matchesSearch: (row, query) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      const specs = (row.specialties ?? []).join(' ').toLowerCase();
      return `${row.displayName} ${specs}`.toLowerCase().includes(q);
    },
    defaultSort: { key: 'displayName', direction: 'asc' },
    storageKey: networkId ? `${LIST_PREFERENCE_KEYS.networkUnits}.${networkId}.professionals` : null,
  });

  const load = useCallback(async () => {
    if (!networkId) return;
    setLoading(true);
    try {
      const data = await listHealthClinicProfessionals(networkId);
      const enriched = (Array.isArray(data) ? data : []).map((row) => ({
        ...row,
        id: row.linkId,
        specialtiesLabel: (row.specialties ?? []).join(', '),
      }));
      setRows(enriched);
    } catch (err) {
      flash.error(err.message ?? 'Não foi possível carregar profissionais.');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [networkId, flash]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const trimmed = email.trim();
    if (!trimmed) {
      setEmailLookup(null);
      setEmailLookupBusy(false);
      return undefined;
    }
    setEmailLookupBusy(true);
    const timer = window.setTimeout(() => {
      lookupHealthProfessionalEmail(trimmed)
        .then((res) => {
          setEmailLookup(res);
          if (
            res.status === 'existing_professional' &&
            res.professionalName &&
            !displayName.trim()
          ) {
            setDisplayName(res.professionalName);
          } else if (res.status === 'existing_platform_user' && res.userName && !displayName.trim()) {
            setDisplayName(res.userName);
          }
        })
        .catch(() => setEmailLookup(null))
        .finally(() => setEmailLookupBusy(false));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [email, displayName]);

  const submitAdd = async (ev) => {
    ev.preventDefault();
    const name = displayName.trim();
    if (!name) return;
    setAddBusy(true);
    setInviteUrl('');
    try {
      const res = await createHealthClinicProfessional(networkId, {
        displayName: name,
        email: email.trim() || undefined,
        dailyPassPrice: consultPrice > 0 ? consultPrice : undefined,
        visibleInApp: true,
      });
      if (res.inviteUrl) {
        setInviteUrl(res.inviteUrl);
        flash.success(
          'Profissional cadastrado. Envie o link — ele abre o onboarding no portal movly.saúde.',
          10000,
        );
      } else if (res.alreadyLinked || res.linkMode === 'immediate') {
        flash.success(
          res.existingUserName
            ? `«${res.existingUserName}» vinculado à clínica com acesso imediato ao portal.`
            : 'Profissional vinculado — já possuía login no portal saúde.',
          8000,
        );
      } else {
        flash.success('Profissional cadastrado.', 6000);
      }
      setDisplayName('');
      setEmail('');
      setEmailLookup(null);
      setConsultPrice(89.9);
      setAddOpen(false);
      await load();
      await onProfessionalsChanged?.();
    } catch (err) {
      flash.error(err.message ?? 'Não foi possível cadastrar o profissional.');
    } finally {
      setAddBusy(false);
    }
  };

  const handleRemove = async (row) => {
    const ok = await appConfirm({
      title: 'Remover profissional da clínica',
      message:
        `O vínculo de «${row.displayName}» será encerrado (agenda inativa nesta clínica). ` +
        'O perfil e o login do profissional são mantidos.',
      confirmLabel: 'Remover vínculo',
      cancelLabel: 'Cancelar',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await removeHealthClinicProfessional(networkId, row.linkId);
      flash.success('Vínculo removido.');
      await load();
      await onProfessionalsChanged?.();
    } catch (err) {
      flash.error(err.message ?? 'Não foi possível remover.');
    }
  };

  const handleResendInvite = async (row) => {
    try {
      const res = await resendHealthClinicProfessionalInvite(networkId, row.linkId);
      if (res.inviteUrl) {
        setInviteUrl(res.inviteUrl);
        flash.success('Novo link de convite gerado (14 dias).', 8000);
      }
    } catch (err) {
      flash.error(err.message ?? 'Não foi possível gerar o convite.');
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

  const emailHint = emailLookupBusy
    ? 'Verificando e-mail na plataforma…'
    : emailLookup?.message ?? null;

  return (
    <section className="panel clinic-professionals-panel">
      <div className="panel-header">
        <div>
          <h2>{copy.unitsPanelTitle}</h2>
          <p className="muted clinic-professionals-panel-lead">{copy.professionalsPanelLead}</p>
        </div>
        <span className="panel-meta">{list.totalItems} registro(s)</span>
        {!readOnly ? (
          <button
            type="button"
            className="btn-primary btn-sm"
            disabled={busy || addBusy}
            onClick={() => setAddOpen((v) => !v)}
          >
            {addOpen ? 'Fechar formulário' : copy.addUnit}
          </button>
        ) : null}
      </div>

      {addOpen && !readOnly ? (
        <form className="panel-body clinic-professionals-add-form" onSubmit={(ev) => void submitAdd(ev)}>
          <h3 className="form-section-title">Novo profissional</h3>
          <p className="muted clinic-professionals-form-intro">
            Com e-mail, identificamos conta existente na plataforma ou criamos convite para novo login no{' '}
            <strong>portal movly.saúde</strong> (acesso como profissional).
          </p>
          <div className="form-grid clinic-professionals-add-grid">
            <label>
              <span>Nome de exibição</span>
              <input
                className="input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                disabled={addBusy}
                placeholder="Como aparece no app e na agenda"
              />
            </label>
            <label className="field-span-full clinic-professionals-email-field">
              <span>E-mail</span>
              <input
                className="input"
                type="email"
                placeholder="Opcional — recomendado para convite ou vínculo"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={addBusy}
                autoComplete="off"
              />
              {emailHint ? (
                <small
                  className={`muted currency-brl-hint${
                    emailLookup?.status === 'invalid' ? ' error-text' : ''
                  }`}
                >
                  {emailHint}
                </small>
              ) : null}
            </label>
            <div className="field-span-full">
              <CurrencyBrlInput
                label="Preço da consulta no app"
                hint="Valor cobrado ao paciente por agendamento (definido aqui; não há configuração separada de «diárias»)."
                value={consultPrice}
                min={0}
                max={9999.99}
                disabled={addBusy}
                onChange={setConsultPrice}
              />
            </div>
            <div className="field-span-full form-actions">
              <button type="submit" className="btn-primary btn-sm" disabled={addBusy}>
                {addBusy ? 'Salvando…' : submitLabelForLookup(emailLookup)}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {inviteUrl ? (
        <div className="panel-body solo-health-invite-bar">
          <p className="muted solo-health-invite-bar__label">
            Link de onboarding (portal movly.saúde · válido 14 dias)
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

      <CrudListShell
        embedded
        loading={loading || busy}
        query={list.query}
        onQueryChange={list.onQueryChange}
        searchPlaceholder={copy.unitsSearchPlaceholder}
        sortKey={list.sortKey}
        sortDirection={list.sortDirection}
        onSortChange={list.setSort}
        sortOptions={[{ key: 'displayName', direction: 'asc', label: 'Nome (A–Z)' }]}
        page={list.page}
        pageSize={list.pageSize}
        totalItems={list.totalItems}
        totalPages={list.totalPages}
        onPageChange={list.setPage}
        onPageSizeChange={list.onPageSizeChange}
        emptyMessage={copy.unitsEmptyMessage}
        tableClassName="clinic-professionals-table"
        columns={[
          {
            key: 'displayName',
            label: copy.unitColumnLabel,
            className: 'data-table-cell-wrap data-table-col-prof-name',
            render: (row) => <strong className="clinic-professional-name">{row.displayName}</strong>,
          },
          {
            key: 'specialties',
            label: 'Especialidades',
            className: 'data-table-cell-wrap data-table-col-prof-specs',
            render: (row) => row.specialtiesLabel || '—',
          },
          {
            key: 'status',
            label: 'Vínculo',
            className: 'data-table-col-status',
            render: (row) => {
              const lbl = statusLabel(row.status);
              return <span className={`badge ${lbl.tone}`}>{lbl.text}</span>;
            },
          },
          {
            key: 'hasLogin',
            label: 'Portal',
            className: 'data-table-col-portal',
            headerHint: 'Login no portal parceiro saúde',
            render: (row) => (
              <span className={`badge ${row.hasLogin ? 'badge-success' : 'badge-muted'}`}>
                {row.hasLogin ? 'Com login' : 'Sem login'}
              </span>
            ),
          },
          {
            key: 'visibleInApp',
            label: 'App',
            className: 'data-table-col-app',
            render: (row) => (
              <span className={`badge ${row.visibleInApp ? 'badge-success' : 'badge-muted'}`}>
                {row.visibleInApp ? 'Visível' : 'Oculto'}
              </span>
            ),
          },
          {
            key: 'dailyPassPrice',
            label: 'Preço',
            className: 'data-table-cell-numeric data-table-col-price',
            render: (row) => formatBrl(row.dailyPassPrice),
          },
        ]}
        rows={list.rows}
        onView={readOnly && onOpenAgenda ? (row) => onOpenAgenda(row.unitId) : undefined}
        onEdit={!readOnly && onOpenAgenda ? (row) => onOpenAgenda(row.unitId) : undefined}
        onDelete={!readOnly ? (row) => void handleRemove(row) : undefined}
        canManage={!readOnly}
        renderActionsExtra={
          !readOnly
            ? (row) =>
                !row.hasLogin && row.status !== 'removed' ? (
                  <button
                    type="button"
                    className="crud-icon-btn"
                    title="Gerar link de convite"
                    aria-label="Gerar link de convite"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      void handleResendInvite(row);
                    }}
                  >
                    <Mail size={15} strokeWidth={2} aria-hidden="true" />
                  </button>
                ) : null
            : null
        }
      />
    </section>
  );
}