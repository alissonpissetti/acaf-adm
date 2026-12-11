import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  deleteUnit,
  deleteNetwork,
  detachUnitsToOwnNetworks,
  getUnits,
  getPlatformFeeDefaults,
  updateNetwork,
  uploadNetworkLogo,
  createPartnerOnboardingInvite,
  sendPartnerOnboardingInviteEmail,
  createHealthClinicManagerInvite,
} from '../api/admin.js';
import { Link } from 'react-router-dom';
import { CrudAlerts } from '../components/crud/CrudAlerts.jsx';
import { CrudFormActions, CrudViewActions } from '../components/crud/CrudFormActions.jsx';
import { CrudListShell } from '../components/crud/CrudListShell.jsx';
import { NetworkIdentityFields } from '../components/NetworkIdentityFields.jsx';
import { NetworkLogoField } from '../components/NetworkLogoField.jsx';
import { NetworkContactFields } from '../components/NetworkContactFields.jsx';
import { NetworkSocialFields } from '../components/NetworkSocialFields.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { confirmCrudDelete } from '../crud/crudUtils.js';
import { useCrudList } from '../crud/useCrudList.js';
import { LIST_PREFERENCE_KEYS } from '../utils/listPreferencesStorage.js';
import { formatUnitLocation } from '../utils/address.js';
import { formatTodayHours } from '../utils/weeklySchedule.js';
import { networkSocialFromNetwork } from '../utils/networkSocial.js';
import { formatCnpjFromDigits } from '../utils/cnpj.js';
import { formatMobilePhoneInput, formatMobilePhoneDisplay, normalizeMobilePhone } from '../utils/person.js';
import { appConfirm } from '../components/confirm/appConfirm.js';
import { useFlashMessage } from '../components/flash/FlashMessageProvider.jsx';
import { formatPercentPtBr, parseOptionalPercent } from '../utils/parsePercentInput.js';
import { partnerContactsFromNetwork, payloadPartnerContacts } from '../utils/networkPartnerContacts.js';
import { PayerMembershipFeesSection } from '../components/PayerMembershipFeesSection.jsx';
import { partnerVerticalCopy } from '../utils/partnerVerticalCopy.js';
import { ClinicProfessionalsPanel } from '../components/health/ClinicProfessionalsPanel.jsx';
import '../styles/network-partner-invites.css';
import '../styles/partner-edit.css';

function acafCatalogLabel(unit) {
  const meta = unit?.acafAssociate;
  if (!meta || meta.importSource !== 'acaf_associates_xlsx') return null;
  if (meta.listed === false) {
    if (meta.spreadsheetStatus === 'remocao') {
      return { text: 'Fora do app (status)', tone: 'warning' };
    }
    return { text: 'Fora do app (sync)', tone: 'muted' };
  }
  return { text: 'No app', tone: 'success' };
}

function NetworkUnitsPanel({
  networkId,
  units,
  loading,
  readOnly,
  busy,
  onAddUnit,
  onEditUnit,
  onDeleteUnit,
  onUnitsDetached,
  onSourceNetworkRemoved,
  isHealthNetwork = false,
}) {
  const copy = partnerVerticalCopy(isHealthNetwork ? 'health' : 'fitness');
  const flash = useFlashMessage();
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [detachBusy, setDetachBusy] = useState(false);
  const canRemoveUnits = Boolean(onDeleteUnit);
  const list = useCrudList(units, {
    searchKeys: ['unitName', 'city', 'neighborhood', 'address'],
    matchesSearch: (row, query) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      const cnpj = row.acafAssociate?.cnpj ?? '';
      const hay = [
        row.unitName,
        row.city,
        row.neighborhood,
        row.address,
        cnpj,
        formatCnpjFromDigits(cnpj),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    },
    defaultSort: { key: 'unitName', direction: 'asc' },
    storageKey: networkId ? `${LIST_PREFERENCE_KEYS.networkUnits}.${networkId}` : null,
  });

  useEffect(() => {
    setSelectedIds(new Set());
  }, [networkId]);

  const toggleRow = useCallback((id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const togglePage = useCallback(() => {
    const pageIds = list.rows.map((r) => r.id).filter(Boolean);
    setSelectedIds((prev) => {
      const allSelected = pageIds.length > 0 && pageIds.every((id) => prev.has(id));
      const next = new Set(prev);
      if (allSelected) {
        for (const id of pageIds) next.delete(id);
      } else {
        for (const id of pageIds) next.add(id);
      }
      return next;
    });
  }, [list.rows]);

  const clearSelection = useCallback(() => setSelectedIds(new Set()), []);

  const handleDetachSelected = async () => {
    const ids = [...selectedIds];
    if (ids.length < 1 || !networkId) return;

    const ok = await appConfirm({
      title: 'Tornar unidades independentes',
      message:
        `Será criada uma rede separada para cada unidade selecionada (${ids.length}), usando o nome da unidade ` +
        'e copiando logo e links desta rede. Na lista de parceiros passarão a aparecer como cadastros distintos, ' +
        'como antes de agrupar. Continuar?',
      confirmLabel: 'Criar redes',
      cancelLabel: 'Cancelar',
      tone: 'default',
    });
    if (!ok) return;

    setDetachBusy(true);
    try {
      const res = await detachUnitsToOwnNetworks(networkId, ids);
      const n = res.created?.length ?? 0;
      flash.success(
        n === 1
          ? 'Unidade movida para a própria rede.'
          : `${n} unidades movidas para redes próprias.` +
              (res.removedSourceNetwork ? ' Esta rede foi removida (ficou sem unidades).' : ''),
        10000,
      );
      clearSelection();
      if (res.removedSourceNetwork) {
        onSourceNetworkRemoved?.();
      } else {
        await onUnitsDetached?.();
      }
    } catch (err) {
      flash.error(err.message ?? 'Não foi possível desvincular as unidades.');
    } finally {
      setDetachBusy(false);
    }
  };

  const handleDelete = async (row) => {
    if (!(await confirmCrudDelete(row.unitName))) return;
    await onDeleteUnit(row);
  };

  const detachBar =
    !readOnly && selectedIds.size >= 1 ? (
      <div className="networks-merge-bar" role="region" aria-label="Desagrupar unidades">
        <button
          type="button"
          className="btn-primary btn-sm"
          disabled={busy || detachBusy || loading}
          onClick={() => void handleDetachSelected()}
        >
          {detachBusy ? 'Processando…' : 'Tornar rede(s) independente(s)'}
        </button>
        <span className="networks-merge-bar-meta">
          {selectedIds.size} unidade(s) — uma nova rede por unidade (mesmo nome e identidade visual)
        </span>
        <button type="button" className="btn-ghost btn-sm" disabled={detachBusy} onClick={clearSelection}>
          Limpar seleção
        </button>
      </div>
    ) : null;

  return (
    <section className="panel">
      <div className="panel-header">
        <h2>{copy.unitsPanelTitle}</h2>
        <span className="panel-meta">{list.totalItems} registro(s)</span>
        {!readOnly && onAddUnit ? (
          <button type="button" className="btn-primary btn-sm" onClick={onAddUnit} disabled={busy}>
            {copy.addUnit}
          </button>
        ) : null}
      </div>
      <CrudListShell
        embedded
        loading={loading || busy}
        query={list.query}
        onQueryChange={list.onQueryChange}
        searchPlaceholder={copy.unitsSearchPlaceholder}
        sortKey={list.sortKey}
        sortDirection={list.sortDirection}
        onSortChange={list.setSort}
        sortOptions={[
          { key: 'unitName', direction: 'asc', label: 'Nome (A–Z)' },
          { key: 'unitName', direction: 'desc', label: 'Nome (Z–A)' },
          { key: 'city', direction: 'asc', label: 'Cidade (A–Z)' },
        ]}
        page={list.page}
        pageSize={list.pageSize}
        totalItems={list.totalItems}
        totalPages={list.totalPages}
        onPageChange={list.setPage}
        onPageSizeChange={list.onPageSizeChange}
        tableFooter={detachBar}
        selection={
          readOnly || !networkId
            ? null
            : {
                selectedIds,
                onToggleRow: toggleRow,
                onTogglePage: togglePage,
              }
        }
        emptyMessage={copy.unitsEmptyMessage}
        tableClassName="network-units-table"
        columns={[
          {
            key: 'unitName',
            label: copy.unitColumnLabel,
            className: 'data-table-cell-wrap data-table-col-unit-name',
            render: (row) => <strong className="network-unit-name">{row.unitName}</strong>,
          },
          {
            key: 'acafAssociateCnpj',
            label: 'CNPJ',
            headerHint: 'CNPJ cadastral da unidade (planilha ou manual).',
            className: 'data-table-cell-numeric data-table-col-unit-cnpj',
            render: (row) => {
              const d = row.acafAssociate?.cnpj;
              return d ? formatCnpjFromDigits(d) : '—';
            },
          },
          {
            key: 'acafCatalog',
            label: 'Catálogo app',
            headerAbbr: 'App',
            headerHint: 'Presença da unidade no catálogo do aplicativo.',
            className: 'data-table-col-unit-catalog',
            render: (row) => {
              const lbl = acafCatalogLabel(row);
              if (!lbl) return '—';
              const cls =
                lbl.tone === 'success'
                  ? 'badge-success'
                  : lbl.tone === 'warning'
                    ? 'badge-warning'
                    : 'badge-muted';
              return <span className={`badge ${cls}`}>{lbl.text}</span>;
            },
          },
          {
            key: 'location',
            label: 'Localização',
            headerAbbr: 'Local',
            headerHint: isHealthNetwork
              ? 'Cidade e bairro do ponto.'
              : 'Cidade e bairro da unidade.',
            className: 'data-table-cell-wrap data-table-col-unit-location',
            render: (row) => (
              <span className="network-unit-location">{formatUnitLocation(row)}</span>
            ),
          },
          {
            key: 'hours',
            label: 'Horário',
            headerAbbr: 'Hor.',
            headerHint: 'Horário de funcionamento hoje.',
            className: 'data-table-col-unit-hours',
            render: (row) => formatTodayHours(row),
          },
          ...(!isHealthNetwork
            ? [
                {
                  key: 'primaryMemberCount',
                  label: 'Academia principal',
                  headerAbbr: 'Principal',
                  headerHint: 'Alunos do app com esta unidade como academia principal.',
                  className: 'data-table-cell-numeric data-table-col-unit-primary',
                  render: (row) => (
                    <span className="badge badge-muted" title="Usuários do app com esta unidade como principal">
                      {row.primaryMemberCount ?? 0}
                    </span>
                  ),
                },
              ]
            : []),
          {
            key: 'dailyPassActive',
            label: isHealthNetwork ? 'Consulta' : 'Diária',
            headerHint: isHealthNetwork
              ? 'Diária/consulta ativa ou inativa neste ponto.'
              : 'Diária ativa ou inativa nesta unidade.',
            className: 'data-table-col-unit-daily',
            render: (row) => (
              <span className={`badge ${row.dailyPassActive ? 'badge-success' : 'badge-muted'}`}>
                {row.dailyPassActive ? 'Ativa' : 'Inativa'}
              </span>
            ),
          },
        ]}
        rows={list.rows}
        onView={(row) => onEditUnit(row.id)}
        onEdit={!readOnly ? (row) => onEditUnit(row.id) : undefined}
        onDelete={canRemoveUnits ? handleDelete : undefined}
        canManage
      />
    </section>
  );
}

function PartnerInviteLinkRow({ linkMeta, onCopy }) {
  const statusLabel = linkMeta.used ? 'Utilizado' : linkMeta.expired ? 'Expirado' : 'Ativo';
  const statusClass = linkMeta.used
    ? 'badge-muted'
    : linkMeta.expired
      ? 'badge-warning'
      : 'badge-success';
  const expiresLabel = linkMeta.expiresAt
    ? new Date(linkMeta.expiresAt).toLocaleString('pt-BR')
    : null;
  return (
    <div className="network-partner-invite-link">
      <div className="network-partner-invite-url-row">
        <span className={`badge badge-sm ${statusClass}`}>{statusLabel}</span>
        {expiresLabel ? (
          <span className="network-partner-invite-expires muted" title="Validade do link">
            até {expiresLabel}
          </span>
        ) : null}
      </div>
      <div className="network-partner-invite-url-row">
        <input
          className="input network-partner-invite-url-input"
          readOnly
          value={linkMeta.inviteUrl}
          aria-label="Link do convite"
        />
        <button type="button" className="btn-ghost btn-sm" onClick={() => void onCopy()}>
          Copiar
        </button>
        <a className="btn-ghost btn-sm" href={linkMeta.inviteUrl} target="_blank" rel="noopener noreferrer">
          Abrir
        </a>
      </div>
    </div>
  );
}

export function NetworkEditScreen({
  network,
  readOnly = false,
  onBack,
  onEdit,
  onUpdated,
  onDeleted,
  onAddUnit,
  onEditUnit,
}) {
  const flash = useFlashMessage();
  const [units, setUnits] = useState([]);
  const [unitsLoading, setUnitsLoading] = useState(true);
  const [networkName, setNetworkName] = useState(network.name);
  const [movlyVertical, setMovlyVertical] = useState(network.movlyVertical === 'health' ? 'health' : 'fitness');
  const [social, setSocial] = useState(networkSocialFromNetwork(network));
  const [logoUrl, setLogoUrl] = useState(network.logoUrl ?? null);
  const [logoFile, setLogoFile] = useState(null);
  const [logoRemovePending, setLogoRemovePending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [onboardingLink, setOnboardingLink] = useState(network.partnerInviteLinks?.onboarding ?? null);
  const [teamLink, setTeamLink] = useState(network.partnerInviteLinks?.team ?? null);
  const [clinicManagerLink, setClinicManagerLink] = useState(null);
  const [onboardingLinkBusy, setOnboardingLinkBusy] = useState(false);
  const [teamLinkBusy, setTeamLinkBusy] = useState(false);
  const [clinicManagerLinkBusy, setClinicManagerLinkBusy] = useState(false);
  const [onboardingEmailBusy, setOnboardingEmailBusy] = useState(false);
  const [partnerEmailFeedback, setPartnerEmailFeedback] = useState(null);
  const [partnerContactName, setPartnerContactName] = useState(network.partnerContactName ?? '');
  const [partnerContactEmail, setPartnerContactEmail] = useState(network.partnerContactEmail ?? '');
  const [partnerContactPhoneDisplay, setPartnerContactPhoneDisplay] = useState(() => {
    const raw = network.partnerContactPhone || network.social?.whatsapp;
    return raw ? formatMobilePhoneDisplay(raw) : '';
  });
  const [partnerContacts, setPartnerContacts] = useState(() => partnerContactsFromNetwork(network));
  const [platformDefaults, setPlatformDefaults] = useState({
    connectFeePercent: 20,
    dailyFeePercent: 20,
    healthFeePercent: 20,
  });
  const [connectOverrideInput, setConnectOverrideInput] = useState('');
  const [dailyOverrideInput, setDailyOverrideInput] = useState('');
  const isHealthNetwork = movlyVertical === 'health';
  const copy = useMemo(() => partnerVerticalCopy(movlyVertical), [movlyVertical]);
  const unitCountLabel = useMemo(() => copy.unitsCount(units.length), [copy, units.length]);
  const hasPartnerAccess = Boolean(
    network.hasPartnerUser ?? (Number(network.partnerUserCount) > 0),
  );
  const inviteSentToday = Boolean(network.onboardingInviteEmailSentToday);
  const inviteActionsLocked =
    busy ||
    onboardingLinkBusy ||
    teamLinkBusy ||
    clinicManagerLinkBusy ||
    onboardingEmailBusy ||
    unitsLoading ||
    (!isHealthNetwork && units.length === 0);

  const loadUnits = () => {
    setUnitsLoading(true);
    return getUnits(network.id)
      .then(setUnits)
      .catch((err) => setError(err.message))
      .finally(() => setUnitsLoading(false));
  };

  /* Sincroniza nome/redes quando a API devolve novo objeto; logo só reinicia ao mudar de rede (id),
   * senão um load() com o mesmo id desfazia "Remover logo" antes de salvar. */
  useEffect(() => {
    setNetworkName(network.name);
    setMovlyVertical(network.movlyVertical === 'health' ? 'health' : 'fitness');
    setPartnerContactName(network.partnerContactName ?? '');
    setPartnerContactEmail(network.partnerContactEmail ?? '');
    const phoneRaw = network.partnerContactPhone || network.social?.whatsapp;
    setPartnerContactPhoneDisplay(phoneRaw ? formatMobilePhoneDisplay(phoneRaw) : '');
    setPartnerContacts(partnerContactsFromNetwork(network));
    setSocial(networkSocialFromNetwork(network));
    setConnectOverrideInput(
      network.connectFeePercentOverride != null ? String(network.connectFeePercentOverride) : '',
    );
    setDailyOverrideInput(
      network.dailyFeePercentOverride != null ? String(network.dailyFeePercentOverride) : '',
    );
    setOnboardingLink(network.partnerInviteLinks?.onboarding ?? null);
    setTeamLink(network.partnerInviteLinks?.team ?? null);
    setError('');
    setMessage('');
    loadUnits();
  }, [network]);

  useEffect(() => {
    setLogoUrl(network.logoUrl ?? null);
    setLogoFile(null);
    setLogoRemovePending(false);
    setOnboardingLink(network.partnerInviteLinks?.onboarding ?? null);
    setTeamLink(network.partnerInviteLinks?.team ?? null);
  }, [network.id, network.partnerInviteLinks]);

  useEffect(() => {
    getPlatformFeeDefaults()
      .then(setPlatformDefaults)
      .catch(() => {});
  }, []);

  const saveNetwork = async (ev) => {
    ev.preventDefault();
    if (readOnly) return;
    if (!networkName.trim()) {
      setError(copy.saveNameRequired);
      setCadastralExpanded(true);
      return;
    }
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
            'Informe percentuais válidos (0–100), com vírgula ou ponto nas decimais, ou deixe em branco para herdar o padrão global.',
          );
          setBusy(false);
          return;
        }
      } else if (dailyParsed === undefined) {
        setError(
          'Informe um percentual válido (0–100), com vírgula ou ponto nas decimais, ou deixe em branco para usar o padrão global de Saúde.',
        );
        setBusy(false);
        return;
      }
      const phoneNormalized = partnerContactPhoneDisplay.trim()
        ? normalizeMobilePhone(partnerContactPhoneDisplay)
        : null;
      const patch = {
        name: networkName,
        movlyVertical,
        social: {
          ...social,
          whatsapp: partnerContactPhoneDisplay.trim() || social.whatsapp?.trim() || '',
        },
        ...(isHealthNetwork
          ? { dailyFeePercentOverride: dailyParsed }
          : {
              connectFeePercentOverride: connectParsed,
              dailyFeePercentOverride: dailyParsed,
            }),
        partnerContactName: partnerContactName.trim() ? partnerContactName.trim() : null,
        partnerContactEmail: partnerContactEmail.trim() ? partnerContactEmail.trim() : null,
        partnerContactPhone: phoneNormalized,
        partnerContacts: payloadPartnerContacts(partnerContacts),
      };
      if (logoRemovePending && !logoFile) {
        patch.logoUrl = null;
      }
      let next = await updateNetwork(network.id, patch);
      if (logoFile) {
        next = await uploadNetworkLogo(network.id, logoFile);
      }
      setLogoFile(null);
      setLogoRemovePending(false);
      setLogoUrl(next.logoUrl ?? null);
      setSocial(networkSocialFromNetwork(next));
      setPartnerContacts(partnerContactsFromNetwork(next));
      setMessage('Rede atualizada.');
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeUnit = async (unit) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await deleteUnit(unit.id);
      setMessage(`Unidade "${unit.unitName}" removida.`);
      await loadUnits();
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleUnitsDetached = async () => {
    await loadUnits();
    onUpdated?.();
  };

  const applyInviteResult = (kind, res) => {
    const meta = {
      inviteUrl: res.inviteUrl ?? '',
      expiresAt: res.expiresAt ?? '',
      inviteKind: res.inviteKind ?? kind,
      used: false,
      expired: false,
    };
    if (kind === 'team') {
      setTeamLink(meta);
    } else {
      setOnboardingLink(meta);
    }
  };

  const copyInviteUrl = async (url) => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      flash.success('Link copiado para a área de transferência.', 4000);
    } catch {
      flash.error('Não foi possível copiar. Selecione o campo e copie manualmente.');
    }
  };

  const sendOnboardingEmail = async () => {
    const forceResend = inviteSentToday;
    if (forceResend) {
      const isTeamMail = hasPartnerAccess;
      const ok = await appConfirm({
        title: isTeamMail ? 'Reenviar convite de equipe hoje?' : 'Reenviar e-mail de boas-vindas?',
        message:
          'Já houve um envio hoje para esta academia/rede. Reenviar pode gerar outro e-mail na caixa do destinatário. Deseja continuar?',
        confirmLabel: 'Reenviar',
      });
      if (!ok) return;
    }
    setOnboardingEmailBusy(true);
    setError('');
    setPartnerEmailFeedback(null);
    try {
      const res = await sendPartnerOnboardingInviteEmail(network.id, { forceResend });
      const mailKind = res.inviteKind === 'team' ? 'team' : 'onboarding';
      applyInviteResult(mailKind, res);
      const sentLabel =
        res.inviteKind === 'team' || hasPartnerAccess ? 'Convite de equipe' : 'E-mail de boas-vindas';
      const verb = forceResend ? 'Reenviado' : 'Enviado';
      const at = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      const feedback = `${verb} às ${at}: ${sentLabel} para ${res.recipientEmail}. Link válido até ${new Date(res.expiresAt).toLocaleString('pt-BR')}.`;
      setPartnerEmailFeedback({ kind: 'success', text: feedback });
      setMessage(`${verb} — ${sentLabel} para ${res.recipientEmail}.`);
      flash.success(feedback, 12000);
      onUpdated?.();
    } catch (err) {
      const text = err instanceof Error ? err.message : 'Não foi possível enviar o e-mail.';
      setPartnerEmailFeedback({ kind: 'error', text });
      setError(text);
    } finally {
      setOnboardingEmailBusy(false);
    }
  };

  const generateClinicManagerInvite = async () => {
    setClinicManagerLinkBusy(true);
    setError('');
    try {
      const res = await createHealthClinicManagerInvite(network.id);
      setClinicManagerLink({
        inviteUrl: res.inviteUrl ?? '',
        expiresAt: res.expiresAt ?? '',
        inviteKind: res.inviteKind ?? 'health_clinic_manager',
        used: false,
        expired: false,
      });
      flash.success(
        `Link do gestor gerado (válido até ${new Date(res.expiresAt).toLocaleString('pt-BR')}).`,
        8000,
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setClinicManagerLinkBusy(false);
    }
  };

  const generatePartnerInviteLink = async (kind) => {
    const setBusyFlag = kind === 'team' ? setTeamLinkBusy : setOnboardingLinkBusy;
    setBusyFlag(true);
    setError('');
    try {
      const res = await createPartnerOnboardingInvite(network.id, kind);
      applyInviteResult(kind, res);
      const label = kind === 'team' ? 'equipe' : 'onboarding';
      flash.success(
        res.reused
          ? `Link de ${label} já existente — exibido abaixo (válido até ${new Date(res.expiresAt).toLocaleString('pt-BR')}).`
          : `Link de ${label} gerado (válido 14 dias) e fixado nesta tela.`,
        8000,
      );
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyFlag(false);
    }
  };

  const connectPreview = parseOptionalPercent(connectOverrideInput);
  const dailyPreview = parseOptionalPercent(dailyOverrideInput);
  const connectEffectiveLabel =
    String(connectOverrideInput ?? '').trim() === ''
      ? formatPercentPtBr(platformDefaults.connectFeePercent)
      : connectPreview !== undefined
        ? formatPercentPtBr(connectPreview)
        : '…';
  const dailyEffectiveLabel =
    String(dailyOverrideInput ?? '').trim() === ''
      ? formatPercentPtBr(isHealthNetwork ? platformDefaults.healthFeePercent : platformDefaults.dailyFeePercent)
      : dailyPreview !== undefined
        ? formatPercentPtBr(dailyPreview)
        : '…';

  const removeNetwork = async () => {
    if (!(await confirmCrudDelete(networkName))) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await deleteNetwork(network.id);
      onDeleted?.();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="page-stack">
      <PageHeader
        breadcrumbs={[{ label: 'Parceiros', onClick: onBack }, { label: networkName }]}
        title={readOnly ? networkName : copy.editPageTitle}
        subtitle={`${unitCountLabel}${readOnly ? ' · somente leitura' : ''}`}
      />

      <CrudAlerts error={error} message={message} />

      <section className="panel">
        <div className="panel-header">
          <h2>{copy.dataPanelTitle}</h2>
          <div className="panel-header-actions">
            <span className={`badge ${movlyVertical === 'health' ? 'badge-success' : 'badge-muted'}`}>
              {copy.badge}
            </span>
            <span className={`badge ${hasPartnerAccess ? 'badge-success' : 'badge-muted'}`}>
              Portal parceiro {hasPartnerAccess ? 'ativo' : 'pendente'}
            </span>
          </div>
        </div>
        <div className="panel-body">
          <form className="form-grid partner-network-form-standard" onSubmit={saveNetwork}>
            <section className="form-section field-span-full">
              <h3 className="form-section-title">Identidade</h3>
              <NetworkIdentityFields
                networkName={networkName}
                onNetworkNameChange={setNetworkName}
                movlyVertical={movlyVertical}
                onMovlyVerticalChange={(v) => setMovlyVertical(v === 'health' ? 'health' : 'fitness')}
                nameLabel={copy.nameCommercial}
                disabled={busy || readOnly}
                logoSlot={
                  <NetworkLogoField
                    value={logoUrl}
                    onChange={(file) => {
                      setLogoFile(file);
                      if (file) setLogoRemovePending(false);
                    }}
                    onRemoveLogo={
                      readOnly
                        ? undefined
                        : () => {
                            setLogoRemovePending(true);
                            setLogoUrl(null);
                            setLogoFile(null);
                          }
                    }
                    disabled={busy || readOnly}
                  />
                }
              />
            </section>

            <NetworkContactFields
              name={partnerContactName}
              email={partnerContactEmail}
              phoneDisplay={partnerContactPhoneDisplay}
              onNameChange={setPartnerContactName}
              onEmailChange={setPartnerContactEmail}
              onPhoneChange={setPartnerContactPhoneDisplay}
              commercialOwnerName={network.commercialOwnerName ?? null}
              partnerContacts={partnerContacts}
              onPartnerContactsChange={setPartnerContacts}
              disabled={readOnly || busy}
            />

            <NetworkSocialFields value={social} onChange={setSocial} disabled={busy || readOnly} />

            <section className="form-section field-span-full network-platform-fees">
              <h3 className="form-section-title">
                Taxa da plataforma ({copy.feeScopeNoun})
              </h3>
              <div className="network-platform-fees-layout">
                {isHealthNetwork ? (
                  <p className="network-platform-fees-intro muted">
                    {copy.healthFeeIntro} Padrão atual:{' '}
                    <strong>{formatPercentPtBr(platformDefaults.healthFeePercent)}</strong>.
                  </p>
                ) : (
                  <p className="network-platform-fees-intro muted">
                    {copy.feeIntro} Padrão global em <strong>Sistema → Configurações</strong>
                    : planos {formatPercentPtBr(platformDefaults.connectFeePercent)} · diárias{' '}
                    {formatPercentPtBr(platformDefaults.dailyFeePercent)}
                    . Deixe os campos em branco para <strong>herdar</strong> esse padrão; use vírgula ou ponto nas
                    decimais (ex.: 22,01).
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
                          {String(connectOverrideInput).trim() ? copy.feeFixedBadge : 'Herdando global'}
                        </span>
                      </div>
                      <p className="network-platform-fee-effective muted">
                        {copy.feeEffectivePrefix}: <strong>{connectEffectiveLabel}</strong>
                      </p>
                      <label className="network-platform-fee-field">
                        <span>Percentual personalizado (opcional)</span>
                        <input
                          className="input"
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          spellCheck={false}
                          placeholder={`Padrão ${formatPercentPtBr(platformDefaults.connectFeePercent)}`}
                          value={connectOverrideInput}
                          onChange={(e) => setConnectOverrideInput(e.target.value)}
                          disabled={readOnly || busy}
                        />
                      </label>
                    </div>
                  ) : null}
                  <div className="network-platform-fee-card">
                    <div className="network-platform-fee-card-head">
                      <span className="network-platform-fee-card-title">
                        {isHealthNetwork ? 'Taxa de repasse (Saúde)' : copy.dailyFeeTitle}
                      </span>
                      <span
                        className={`network-platform-fee-badge ${
                          String(dailyOverrideInput).trim() ? 'network-platform-fee-badge--fixed' : ''
                        }`}
                      >
                        {String(dailyOverrideInput).trim()
                          ? copy.feeFixedBadge
                          : isHealthNetwork
                            ? 'Herdando global Saúde'
                            : 'Herdando global'}
                      </span>
                    </div>
                    <p className="network-platform-fee-effective muted">
                      {copy.feeEffectivePrefix}: <strong>{dailyEffectiveLabel}</strong>
                    </p>
                    <label className="network-platform-fee-field">
                      <span>Percentual personalizado (opcional)</span>
                      <input
                        className="input"
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder={`Padrão ${formatPercentPtBr(
                          isHealthNetwork ? platformDefaults.healthFeePercent : platformDefaults.dailyFeePercent,
                        )}`}
                        value={dailyOverrideInput}
                        onChange={(e) => setDailyOverrideInput(e.target.value)}
                        disabled={readOnly || busy}
                      />
                    </label>
                    {isHealthNetwork ? (
                      <p className="muted unit-tab-help" style={{ margin: 0 }}>
                        Padrão global em{' '}
                        <Link to="/m/sistema/configuracoes?id=healthFeePercent&mode=edit">
                          Sistema → Configurações
                        </Link>
                        .
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            </section>

            <section className="form-section field-span-full network-partner-invites-section">
              <h3 className="form-section-title">{copy.portalInvitesTitle}</h3>
              {isHealthNetwork ? (
                <p className="muted network-partner-invites-lead">
                  O <strong>gestor da clínica</strong> cadastra profissionais no portal. Profissionais autônomos: use o
                  botão <strong>Convite profissional autônomo</strong> na listagem Parceiros (filtro Saúde).
                  Especialidades do app em{' '}
                  <Link to="/m/operacao/especialidades">Especialidades</Link>.
                </p>
              ) : (
                <p className="muted network-partner-invites-lead">
                  Links fixos (14 dias). E-mail de boas-vindas ou convite de equipe: até 1 envio automático por dia;{' '}
                  {inviteSentToday ? (
                    <strong>já enviado hoje</strong>
                  ) : (
                    'ainda não enviado hoje'
                  )}
                  {' — '}
                  reenvio pede confirmação.
                </p>
              )}
              {partnerEmailFeedback ? (
                <p
                  className={`network-partner-invite-feedback network-partner-invite-feedback--${partnerEmailFeedback.kind}`}
                  role="status"
                  aria-live="polite"
                >
                  {partnerEmailFeedback.text}
                </p>
              ) : null}

              <div className="network-partner-invites-grid">
                {isHealthNetwork ? (
                  <div className="network-partner-invite-block">
                    <div className="network-partner-invite-block-head">
                      <div className="network-partner-invite-block-head-text">
                        <h4 className="network-partner-invite-block-title">Gestor da clínica</h4>
                        <p className="muted network-partner-invite-block-lead">
                          Primeiro acesso da clínica — equipe, profissionais e agenda consolidada.
                        </p>
                      </div>
                      <div className="network-partner-invite-block-actions">
                        <button
                          type="button"
                          className="btn-primary btn-sm"
                          disabled={inviteActionsLocked}
                          onClick={() => void generateClinicManagerInvite()}
                        >
                          {clinicManagerLinkBusy
                            ? 'Gerando…'
                            : clinicManagerLink?.inviteUrl
                              ? 'Exibir link'
                              : 'Gerar link'}
                        </button>
                      </div>
                    </div>
                    {clinicManagerLink?.inviteUrl ? (
                      <PartnerInviteLinkRow
                        linkMeta={clinicManagerLink}
                        onCopy={() => void copyInviteUrl(clinicManagerLink.inviteUrl)}
                      />
                    ) : null}
                  </div>
                ) : null}
                {!isHealthNetwork ? (
                <>
                <div className="network-partner-invite-block">
                  <div className="network-partner-invite-block-head">
                    <div className="network-partner-invite-block-head-text">
                      <h4 className="network-partner-invite-block-title">1. Onboarding</h4>
                      <p className="muted network-partner-invite-block-lead">
                        Cadastro inicial — primeiro usuário da rede.
                      </p>
                    </div>
                    <div className="network-partner-invite-block-actions">
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        disabled={inviteActionsLocked}
                        onClick={() => void generatePartnerInviteLink('onboarding')}
                      >
                        {onboardingLinkBusy
                          ? 'Gerando…'
                          : onboardingLink?.inviteUrl
                            ? 'Exibir link'
                            : 'Gerar link'}
                      </button>
                      {!hasPartnerAccess ? (
                        <button
                          type="button"
                          className="btn-ghost btn-sm"
                          disabled={inviteActionsLocked}
                          onClick={() => void sendOnboardingEmail()}
                        >
                          {onboardingEmailBusy
                            ? 'Enviando…'
                            : inviteSentToday
                              ? 'Reenviar boas-vindas'
                              : 'Enviar boas-vindas'}
                        </button>
                      ) : null}
                    </div>
                  </div>
                  {onboardingLink?.inviteUrl ? (
                    <PartnerInviteLinkRow
                      linkMeta={onboardingLink}
                      onCopy={() => void copyInviteUrl(onboardingLink.inviteUrl)}
                    />
                  ) : null}
                </div>

                <div className="network-partner-invite-block">
                  <div className="network-partner-invite-block-head">
                    <div className="network-partner-invite-block-head-text">
                      <h4 className="network-partner-invite-block-title">2. Equipe</h4>
                      <p className="muted network-partner-invite-block-lead">
                        Novo membro — sem repetir o assistente inicial.
                      </p>
                    </div>
                    <div className="network-partner-invite-block-actions">
                      <button
                        type="button"
                        className={hasPartnerAccess ? 'btn-primary btn-sm' : 'btn-ghost btn-sm'}
                        disabled={inviteActionsLocked}
                        onClick={() => void generatePartnerInviteLink('team')}
                      >
                        {teamLinkBusy
                          ? 'Gerando…'
                          : teamLink?.inviteUrl
                            ? 'Exibir link'
                            : 'Gerar link'}
                      </button>
                      {hasPartnerAccess ? (
                        <button
                          type="button"
                          className="btn-ghost btn-sm"
                          disabled={inviteActionsLocked}
                          onClick={() => void sendOnboardingEmail()}
                        >
                          {onboardingEmailBusy
                            ? 'Enviando…'
                            : inviteSentToday
                              ? 'Reenviar convite'
                              : 'Enviar convite'}
                        </button>
                      ) : null}
                    </div>
                  </div>
                  {teamLink?.inviteUrl ? (
                    <PartnerInviteLinkRow linkMeta={teamLink} onCopy={() => void copyInviteUrl(teamLink.inviteUrl)} />
                  ) : null}
                </div>
                </>
                ) : null}
              </div>

              {!isHealthNetwork && !unitsLoading && units.length === 0 ? (
                <p className="muted" style={{ marginBottom: 0 }}>
                  Cadastre ao menos uma unidade para habilitar os convites.
                </p>
              ) : null}
              {isHealthNetwork ? (
                <p className="muted" style={{ marginBottom: 0 }}>
                  Cadastre o <strong>gestor da clínica</strong> com o convite acima; os{' '}
                  <strong>profissionais que atendem</strong> ficam na lista abaixo (agenda, login e consultas no
                  app).
                </p>
              ) : null}
            </section>

            <div className="field-span-full form-actions">
              {readOnly ? (
                <CrudViewActions onBack={onBack} onEdit={onEdit} />
              ) : (
                <CrudFormActions
                  busy={busy}
                  onCancel={onBack}
                  submitLabel="Salvar alterações"
                  onDelete={removeNetwork}
                  showDelete
                  deleteLabel="Excluir parceiro"
                />
              )}
            </div>
          </form>
        </div>
      </section>

      {isHealthNetwork ? (
        <ClinicProfessionalsPanel
          networkId={network.id}
          readOnly={readOnly}
          busy={busy}
          onOpenAgenda={onEditUnit}
          onProfessionalsChanged={loadUnits}
        />
      ) : (
        <NetworkUnitsPanel
          networkId={network.id}
          units={units}
          loading={unitsLoading}
          readOnly={readOnly}
          busy={busy}
          isHealthNetwork={false}
          onAddUnit={onAddUnit}
          onEditUnit={onEditUnit}
          onDeleteUnit={removeUnit}
          onUnitsDetached={handleUnitsDetached}
          onSourceNetworkRemoved={onDeleted}
        />
      )}

      <PayerMembershipFeesSection payerKind="partner" payerId={network.id} />
    </div>
  );
}
