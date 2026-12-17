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
  listHealthClinicManagers,
  removeHealthClinicManager,
} from '../api/admin.js';
import { Link } from 'react-router-dom';
import { CrudAlerts } from '../components/crud/CrudAlerts.jsx';
import { CrudFormActions } from '../components/crud/CrudFormActions.jsx';
import { NetworkIdentityFields } from '../components/NetworkIdentityFields.jsx';
import { NetworkLogoField } from '../components/NetworkLogoField.jsx';
import { NetworkContactFields } from '../components/NetworkContactFields.jsx';
import { NetworkSocialFields } from '../components/NetworkSocialFields.jsx';
import { confirmCrudDelete } from '../crud/crudUtils.js';
import { useCrudList } from '../crud/useCrudList.js';
import { LIST_PREFERENCE_KEYS } from '../utils/listPreferencesStorage.js';
import { formatUnitLocation } from '../utils/address.js';
import { formatTodayHours } from '../utils/weeklySchedule.js';
import { networkSocialFromNetwork } from '../utils/networkSocial.js';
import { formatCnpjFromDigits } from '../utils/cnpj.js';
import { formatMobilePhoneDisplay, normalizeMobilePhone } from '../utils/person.js';
import { appConfirm } from '../components/confirm/appConfirm.js';
import { useFlashMessage } from '../components/flash/FlashMessageProvider.jsx';
import { formatPercentPtBr, parseOptionalPercent } from '../utils/parsePercentInput.js';
import { partnerContactsFromNetwork, payloadPartnerContacts } from '../utils/networkPartnerContacts.js';
import { PayerMembershipFeesSection } from '../components/PayerMembershipFeesSection.jsx';
import { partnerVerticalCopy } from '../utils/partnerVerticalCopy.js';
import { ClinicProfessionalsPanel } from '../components/health/ClinicProfessionalsPanel.jsx';
import { AppLoading } from '../components/crud/AppLoading.jsx';
import { CrudRowActions } from '../components/crud/CrudRowActions.jsx';
import {
  NdChip,
  NdCount,
  NdEmptyState,
  NdListFoot,
  NdSearchField,
  NdSortSelect,
  NetworkDetailHeader,
  NetworkReadonlyDetails,
  PartnerPortalSection,
} from '../components/networks/NetworkDetailParts.jsx';
import { initialsOf } from '../utils/networkDetailFormat.js';
import '../styles/network-partner-invites.css';
import '../styles/partner-edit.css';
import '../styles/network-detail-view.css';

const EDIT_FORM_ID = 'network-edit-form';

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

const UNIT_VIEW_SORT_OPTIONS = [
  { key: 'unitName', direction: 'asc', label: 'Nome (A–Z)' },
  { key: 'unitName', direction: 'desc', label: 'Nome (Z–A)' },
  { key: 'city', direction: 'asc', label: 'Cidade (A–Z)' },
];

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

  {
    const editing = !readOnly;
    const selectable = editing && Boolean(networkId);
    const total = units.length;
    const trimmedQuery = list.query.trim();
    const openUnit = onEditUnit ? (row) => onEditUnit(row.id) : null;
    const showActions = Boolean(openUnit) && (editing || readOnly);
    const pageIds = list.rows.map((r) => r.id).filter(Boolean);
    const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
    const somePageSelected = !allPageSelected && pageIds.some((id) => selectedIds.has(id));
    const footLabel = trimmedQuery
      ? `${list.totalItems} de ${total} unidades`
      : total === 1
        ? '1 unidade'
        : `${total} unidades`;
    return (
      <section className="nd-card" aria-labelledby="nd-units-title">
        <div className="nd-card-head">
          <h2 id="nd-units-title" className="nd-card-title">
            {copy.unitsPanelTitle}
            {!loading ? (
              <NdCount
                total={total}
                filtered={list.totalItems}
                query={list.query}
                nounSingular="unidade"
                nounPlural="unidades"
              />
            ) : null}
          </h2>
          {total > 0 || (editing && onAddUnit) ? (
            <div className="nd-card-tools">
              {total > 0 ? (
                <>
                  <NdSearchField
                    value={list.query}
                    onChange={list.onQueryChange}
                    placeholder={copy.unitsSearchPlaceholder}
                  />
                  <NdSortSelect
                    options={UNIT_VIEW_SORT_OPTIONS}
                    sortKey={list.sortKey}
                    sortDirection={list.sortDirection}
                    onChange={list.setSort}
                  />
                </>
              ) : null}
              {editing && onAddUnit ? (
                <button type="button" className="btn-primary btn-sm" onClick={onAddUnit} disabled={busy}>
                  {copy.addUnit}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
        {editing && detachBar ? <div className="nd-card-body nd-detach-bar">{detachBar}</div> : null}
        {loading || busy ? (
          <AppLoading label="Carregando unidades…" />
        ) : total === 0 ? (
          <NdEmptyState
            icon="units"
            title="Nenhuma unidade nesta rede"
            text={
              editing && onAddUnit
                ? 'Cadastre a primeira unidade desta rede.'
                : 'As unidades aparecem aqui quando forem cadastradas.'
            }
            action={
              editing && onAddUnit ? (
                <button type="button" className="btn-primary btn-sm" onClick={onAddUnit} disabled={busy}>
                  {copy.addUnit}
                </button>
              ) : null
            }
          />
        ) : list.totalItems === 0 ? (
          <NdEmptyState
            icon="units"
            title={`Nenhum resultado para «${trimmedQuery}»`}
            action={
              <button type="button" className="btn-ghost btn-sm" onClick={() => list.onQueryChange('')}>
                Limpar busca
              </button>
            }
          />
        ) : (
          <>
            <div className="nd-table-wrap">
              <table className="nd-table">
                <thead>
                  <tr>
                    {selectable ? (
                      <th scope="col" className="nd-td-select">
                        <input
                          type="checkbox"
                          checked={allPageSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = somePageSelected;
                          }}
                          onChange={() => togglePage()}
                          aria-label="Selecionar todas nesta página"
                        />
                      </th>
                    ) : null}
                    <th scope="col">{copy.unitColumnLabel}</th>
                    <th scope="col" title="Horário de funcionamento hoje">
                      Hoje
                    </th>
                    <th scope="col" title="Presença da unidade no catálogo do aplicativo">
                      Catálogo app
                    </th>
                    <th scope="col">Diária</th>
                    <th scope="col" className="nd-num" title="Alunos do app com esta unidade como academia principal">
                      Alunos principal
                    </th>
                    {showActions ? (
                      <th scope="col" className="nd-td-actions">
                        <span className="sr-only">Ações</span>
                      </th>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((row) => {
                    const catalog = acafCatalogLabel(row);
                    const cnpj = row.acafAssociate?.cnpj;
                    const location = formatUnitLocation(row);
                    const sub = [location && location !== '—' ? location : null, cnpj ? formatCnpjFromDigits(cnpj) : 'sem CNPJ']
                      .filter(Boolean)
                      .join(' · ');
                    return (
                      <tr
                        key={row.id}
                        className={openUnit ? 'nd-row-clickable' : undefined}
                        onClick={openUnit ? () => openUnit(row) : undefined}
                      >
                        {selectable ? (
                          <td className="nd-td-select" data-label="" onClick={(ev) => ev.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={selectedIds.has(row.id)}
                              onChange={() => toggleRow(row.id)}
                              aria-label={`Selecionar ${row.unitName}`}
                            />
                          </td>
                        ) : null}
                        <td className="nd-td-main">
                          <span className="nd-entity">
                            <span className="nd-avatar nd-avatar--sq" aria-hidden="true">
                              {initialsOf(row.unitName)}
                            </span>
                            <span>
                              <span className="nd-entity-name">{row.unitName}</span>
                              <span className="nd-entity-sub">{sub}</span>
                            </span>
                          </span>
                        </td>
                        <td data-label="Hoje">{formatTodayHours(row) || '—'}</td>
                        <td data-label="Catálogo app">
                          {catalog ? <NdChip tone={catalog.tone}>{catalog.text}</NdChip> : '—'}
                        </td>
                        <td data-label="Diária">
                          <NdChip tone={row.dailyPassActive ? 'success' : 'muted'}>
                            {row.dailyPassActive ? 'Ativa' : 'Inativa'}
                          </NdChip>
                        </td>
                        <td data-label="Alunos principal" className="nd-num">
                          {row.primaryMemberCount ?? 0}
                        </td>
                        {showActions ? (
                          <td className="nd-td-actions">
                            {editing ? (
                              <CrudRowActions
                                onEdit={openUnit ? () => openUnit(row) : undefined}
                                onDelete={canRemoveUnits ? () => void handleDelete(row) : undefined}
                              />
                            ) : (
                              <CrudRowActions onView={openUnit ? () => openUnit(row) : undefined} />
                            )}
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <NdListFoot
              label={footLabel}
              page={list.page}
              pageSize={list.pageSize}
              totalItems={list.totalItems}
              totalPages={list.totalPages}
              onPageChange={list.setPage}
            />
          </>
        )}
      </section>
    );
  }
}

export function NetworkEditScreen({
  network,
  readOnly = false,
  onBack,
  onEdit,
  onView,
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
  const [clinicManagerLink, setClinicManagerLink] = useState(
    network.partnerInviteLinks?.clinicManager ?? null,
  );
  const [professionalRows, setProfessionalRows] = useState(null);
  const [platformDefaultsLoaded, setPlatformDefaultsLoaded] = useState(false);
  const [onboardingLinkBusy, setOnboardingLinkBusy] = useState(false);
  const [teamLinkBusy, setTeamLinkBusy] = useState(false);
  const [clinicManagerLinkBusy, setClinicManagerLinkBusy] = useState(false);
  const [clinicManagers, setClinicManagers] = useState([]);
  const [clinicManagersLoading, setClinicManagersLoading] = useState(false);
  const [clinicManagersError, setClinicManagersError] = useState('');
  const [removingManagerUserId, setRemovingManagerUserId] = useState('');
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
    setClinicManagerLink(network.partnerInviteLinks?.clinicManager ?? null);
    setError('');
    setMessage('');
    loadUnits();
  }, [network]);

  useEffect(() => {
    if (!isHealthNetwork || !network.id) {
      setClinicManagers([]);
      return undefined;
    }
    let cancelled = false;
    setClinicManagersLoading(true);
    setClinicManagersError('');
    listHealthClinicManagers(network.id)
      .then((data) => {
        if (!cancelled) setClinicManagers(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (!cancelled) {
          setClinicManagers([]);
          setClinicManagersError(err.message || 'Não foi possível carregar os gestores.');
        }
      })
      .finally(() => {
        if (!cancelled) setClinicManagersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [network.id, isHealthNetwork]);

  useEffect(() => {
    setLogoUrl(network.logoUrl ?? null);
    setLogoFile(null);
    setLogoRemovePending(false);
    setOnboardingLink(network.partnerInviteLinks?.onboarding ?? null);
    setTeamLink(network.partnerInviteLinks?.team ?? null);
    setClinicManagerLink(network.partnerInviteLinks?.clinicManager ?? null);
  }, [network.id, network.partnerInviteLinks]);

  useEffect(() => {
    setProfessionalRows(null);
  }, [network.id]);

  useEffect(() => {
    getPlatformFeeDefaults()
      .then((defaults) => {
        setPlatformDefaults(defaults);
        setPlatformDefaultsLoaded(true);
      })
      .catch(() => {});
  }, []);

  const saveNetwork = async (ev) => {
    ev.preventDefault();
    if (readOnly) return;
    if (!networkName.trim()) {
      setError(copy.saveNameRequired);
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
    const hasActiveLink = Boolean(
      clinicManagerLink?.inviteUrl && !clinicManagerLink.used && !clinicManagerLink.expired,
    );
    if (hasActiveLink) {
      const ok = await appConfirm({
        title: 'Gerar novo link do gestor?',
        message: 'O link atual deixará de ser o exibido aqui. Gerar um novo?',
        confirmLabel: 'Gerar novo link',
        cancelLabel: 'Cancelar',
      });
      if (!ok) return;
    }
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
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setClinicManagerLinkBusy(false);
    }
  };

  const removeClinicManager = async (manager) => {
    const userId = manager?.userId;
    if (!userId) return;
    const who = manager.name || manager.email || 'este gestor';
    const isLast = clinicManagers.length === 1;
    const ok = await appConfirm({
      title: 'Remover vínculo do gestor?',
      message:
        `${who} perderá o acesso ao portal parceiro desta clínica (${network.name}). ` +
        'A conta do usuário na plataforma e outros acessos que ele tenha não serão excluídos.' +
        (isLast
          ? ' Este é o único gestor: a clínica ficará sem gestores até que um novo link de acesso seja gerado.'
          : ''),
      confirmLabel: 'Remover vínculo',
      cancelLabel: 'Cancelar',
      tone: 'danger',
    });
    if (!ok) return;
    setRemovingManagerUserId(userId);
    setError('');
    try {
      await removeHealthClinicManager(network.id, userId);
      setClinicManagers((rows) => rows.filter((row) => row.userId !== userId));
      flash.success(`Vínculo de ${who} removido.`, 6000);
      onUpdated?.();
    } catch (err) {
      setError(err.message || 'Não foi possível remover o vínculo do gestor.');
    } finally {
      setRemovingManagerUserId('');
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

  const dailyFixed = String(dailyOverrideInput ?? '').trim() !== '';
  const connectFixed = String(connectOverrideInput ?? '').trim() !== '';
  const feeKnown = (fixed) => fixed || platformDefaultsLoaded;
  const dailyLabel = feeKnown(dailyFixed) ? dailyEffectiveLabel : '—';
  const connectLabel = feeKnown(connectFixed) ? connectEffectiveLabel : '—';
  const contactLabel = partnerContactName.trim() || '—';
  const partnerUserCount = Number(network.partnerUserCount) || 0;

  let headerStats;
  if (isHealthNetwork) {
    const linked = (professionalRows ?? []).filter((r) => r.status === 'active' || r.status === 'pending');
    const pending = linked.filter((r) => r.status === 'pending').length;
    const professionalsValue =
      professionalRows == null
        ? network.professionalCount != null
          ? String(network.professionalCount)
          : '—'
        : linked.length === 0
          ? 'Nenhum'
          : `${linked.length}${pending ? ` · ${pending} pendente${pending > 1 ? 's' : ''}` : ''}`;
    const activeManagers = clinicManagers.filter((m) => m.active).length;
    const managersValue =
      clinicManagersLoading || clinicManagersError
        ? '—'
        : clinicManagers.length === 0
          ? 'Nenhum'
          : `${activeManagers} ativo${activeManagers === 1 ? '' : 's'}${
              clinicManagers.length > activeManagers ? ` · ${clinicManagers.length - activeManagers} inativo(s)` : ''
            }`;
    headerStats = [
      { label: 'Profissionais', value: professionalsValue },
      { label: 'Gestores do portal', value: managersValue },
      {
        label: 'Taxa de repasse',
        value: dailyLabel === '—' ? '—' : `${dailyLabel} · ${dailyFixed ? 'fixada' : 'padrão global'}`,
      },
      { label: 'Contato principal', value: contactLabel },
    ];
  } else {
    headerStats = [
      { label: 'Unidades', value: unitsLoading ? '—' : String(units.length) },
      {
        label: 'Portal parceiro',
        value: hasPartnerAccess
          ? partnerUserCount > 0
            ? `${partnerUserCount} acesso${partnerUserCount === 1 ? '' : 's'}`
            : 'Ativo'
          : 'Pendente',
      },
      {
        label: 'Taxas',
        value: connectLabel === '—' && dailyLabel === '—' ? '—' : `Planos ${connectLabel} · Diárias ${dailyLabel}`,
      },
      { label: 'Contato principal', value: contactLabel },
    ];
  }

  if (readOnly) {
    const fees = isHealthNetwork
      ? [{ label: 'Taxa de repasse (consultas)', value: dailyLabel, fixed: dailyFixed }]
      : [
          { label: 'Planos de assinatura', value: connectLabel, fixed: connectFixed },
          { label: copy.dailyFeeTitle, value: dailyLabel, fixed: dailyFixed },
        ];

    return (
      <div className="page-stack nd">
        <NetworkDetailHeader
          name={networkName}
          logoUrl={logoUrl}
          isHealth={isHealthNetwork}
          hasPartnerAccess={hasPartnerAccess}
          stats={headerStats}
          onBack={onBack}
          onEdit={onEdit}
        />

        <CrudAlerts error={error} message={message} />

        <PartnerPortalSection
          isHealth={isHealthNetwork}
          hasPartnerAccess={hasPartnerAccess}
          partnerUserCount={partnerUserCount}
          inviteSentToday={inviteSentToday}
          locked={inviteActionsLocked}
          feedback={partnerEmailFeedback}
          onCopy={(url) => void copyInviteUrl(url)}
          managers={clinicManagers}
          managersLoading={clinicManagersLoading}
          managersError={clinicManagersError}
          clinicManagerLink={clinicManagerLink}
          clinicManagerLinkBusy={clinicManagerLinkBusy}
          onGenerateManagerLink={generateClinicManagerInvite}
          onRemoveManager={removeClinicManager}
          removingManagerUserId={removingManagerUserId}
          onboardingLink={onboardingLink}
          teamLink={teamLink}
          onboardingLinkBusy={onboardingLinkBusy}
          teamLinkBusy={teamLinkBusy}
          emailBusy={onboardingEmailBusy}
          onGenerateLink={generatePartnerInviteLink}
          onSendEmail={sendOnboardingEmail}
          unitsCount={units.length}
          unitsLoading={unitsLoading}
        />

        {isHealthNetwork ? (
          <ClinicProfessionalsPanel
            networkId={network.id}
            readOnly
            busy={busy}
            onOpenAgenda={onEditUnit}
            onProfessionalsChanged={loadUnits}
            onRowsLoaded={setProfessionalRows}
          />
        ) : (
          <NetworkUnitsPanel
            networkId={network.id}
            units={units}
            loading={unitsLoading}
            readOnly
            busy={busy}
            isHealthNetwork={false}
            onEditUnit={onEditUnit}
          />
        )}

        <NetworkReadonlyDetails
          title={copy.dataPanelTitle}
          name={networkName}
          isHealth={isHealthNetwork}
          commercialOwnerName={network.commercialOwnerName ?? null}
          contactName={partnerContactName}
          contactEmail={partnerContactEmail}
          contactPhone={partnerContactPhoneDisplay}
          partnerContacts={partnerContacts}
          social={social}
          fees={fees}
          summaryFee={
            isHealthNetwork
              ? `Taxa de repasse ${dailyLabel}`
              : `Taxas ${connectLabel} · ${dailyLabel}`
          }
        />

        <PayerMembershipFeesSection payerKind="partner" payerId={network.id} />
      </div>
    );
  }

  return (
    <div className="page-stack nd nd-edit">
      <NetworkDetailHeader
        name={networkName}
        logoUrl={logoUrl}
        isHealth={isHealthNetwork}
        hasPartnerAccess={hasPartnerAccess}
        stats={headerStats}
        onBack={onBack}
        mode="edit"
        onView={onView}
        formId={EDIT_FORM_ID}
        busy={busy}
      />

      <CrudAlerts error={error} message={message} />

      <section className="nd-card nd-form-card" aria-labelledby="nd-data-title">
        <div className="nd-card-head">
          <h2 id="nd-data-title" className="nd-card-title">
            {copy.dataPanelTitle}
          </h2>
        </div>
        <div className="nd-card-body">
          <form
            id={EDIT_FORM_ID}
            className="form-grid partner-network-form-standard nd-form"
            onSubmit={saveNetwork}
          >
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

            <div className="field-span-full form-actions nd-form-actions">
              <CrudFormActions
                busy={busy}
                onCancel={onBack}
                submitLabel="Salvar alterações"
                onDelete={removeNetwork}
                showDelete
                deleteLabel="Excluir parceiro"
              />
            </div>
          </form>
        </div>
      </section>

      <PartnerPortalSection
        isHealth={isHealthNetwork}
        hasPartnerAccess={hasPartnerAccess}
        partnerUserCount={partnerUserCount}
        inviteSentToday={inviteSentToday}
        locked={inviteActionsLocked}
        feedback={partnerEmailFeedback}
        onCopy={(url) => void copyInviteUrl(url)}
        managers={clinicManagers}
        managersLoading={clinicManagersLoading}
        managersError={clinicManagersError}
        clinicManagerLink={clinicManagerLink}
        clinicManagerLinkBusy={clinicManagerLinkBusy}
        onGenerateManagerLink={generateClinicManagerInvite}
        onRemoveManager={removeClinicManager}
        removingManagerUserId={removingManagerUserId}
        onboardingLink={onboardingLink}
        teamLink={teamLink}
        onboardingLinkBusy={onboardingLinkBusy}
        teamLinkBusy={teamLinkBusy}
        emailBusy={onboardingEmailBusy}
        onGenerateLink={generatePartnerInviteLink}
        onSendEmail={sendOnboardingEmail}
        unitsCount={units.length}
        unitsLoading={unitsLoading}
      />

      {isHealthNetwork ? (
        <ClinicProfessionalsPanel
          networkId={network.id}
          readOnly={false}
          busy={busy}
          onOpenAgenda={onEditUnit}
          onProfessionalsChanged={loadUnits}
          onRowsLoaded={setProfessionalRows}
        />
      ) : (
        <NetworkUnitsPanel
          networkId={network.id}
          units={units}
          loading={unitsLoading}
          readOnly={false}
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
