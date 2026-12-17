import { useCallback, useEffect, useMemo, useState } from 'react';
import { CrudListToolbar } from '../components/crud/CrudListToolbar.jsx';
import { selectFilter } from '../crud/filterUtils.js';
import { Link, useSearchParams } from 'react-router-dom';
import {
  deleteNetwork,
  getNetworks,
  getPartnersVerticalKpis,
  getUnits,
  purgeAcafImportedNetworks,
} from '../api/admin.js';
import { listCityOptions, networkIdsInCity } from '../utils/networksMapGeo.js';
import { confirmCrudDelete } from '../crud/crudUtils.js';
import { CrudAlerts } from '../components/crud/CrudAlerts.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { appConfirm, appAlert } from '../components/confirm/appConfirm.js';
import { AppLoadingPanel } from '../components/crud/AppLoading.jsx';
import { NetworkCreateScreen } from './NetworkCreateScreen.jsx';
import { NetworkEditScreen } from './NetworkEditScreen.jsx';
import { NetworksList } from './NetworksList.jsx';
import { AcafAssociatesImportPanel } from '../components/AcafAssociatesImportPanel.jsx';
import { NetworksUnitsMap } from '../components/networks/NetworksUnitsMap.jsx';
import {
  filterNetworksByPartnerAccess,
  PARTNER_ACCESS_FILTER_OPTIONS,
} from '../utils/networkPartnerAccessFilter.js';
import { UnitCreateScreen } from './UnitCreateScreen.jsx';
import { UnitEditScreen } from './UnitEditScreen.jsx';
import { useFlashMessage } from '../components/flash/FlashMessageProvider.jsx';
import {
  SoloHealthProfessionalInvite,
  SoloHealthProfessionalInviteLinkBar,
} from '../components/health/SoloHealthProfessionalInvite.jsx';
import {
  readNetworksViewMode,
  writeNetworksViewMode,
} from '../utils/networksPageStorage.js';
import { showDangerTools } from '../config.js';
import {
  enrichNetworksWithUnitCnpjs,
  networkMatchesNameOrCnpj,
} from '../utils/networkCnpjSearch.js';
import {
  MOVLY_VERTICAL_FILTER_OPTIONS,
  apiMovlyVerticalFromFilter,
  filterNetworksByMovlyVertical,
  movlyVerticalFilterLabel,
  normalizeMovlyVerticalFilter,
} from '../utils/movlyVerticalFilter.js';
import { partnerVerticalCopy } from '../utils/partnerVerticalCopy.js';
import {
  LIST_PREFERENCE_KEYS,
  loadListPreferences,
  saveListPreferences,
} from '../utils/listPreferencesStorage.js';
import '../styles/networks-map.css';

const NETWORKS_LIST_PREFS_KEY = LIST_PREFERENCE_KEYS.networks;

function formatPtNumber(n) {
  if (n == null || Number.isNaN(Number(n))) return '—';
  return new Intl.NumberFormat('pt-BR').format(Number(n));
}

function readInitialNetworksPagePrefs() {
  return loadListPreferences(NETWORKS_LIST_PREFS_KEY);
}

export function NetworksPage() {
  const flash = useFlashMessage();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('id');
  const mode = searchParams.get('mode');
  const unitParam = searchParams.get('unit');
  const isCreatingNetwork = searchParams.get('new') === '1';
  const isCreatingUnit = unitParam === 'new';
  const unitId = unitParam && unitParam !== 'new' ? unitParam : null;
  const isViewingNetwork = Boolean(selectedId) && mode === 'view' && !unitParam;
  const dangerToolsVisible = showDangerTools(searchParams.get('danger'));

  const [networks, setNetworks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [purgeBusy, setPurgeBusy] = useState(false);
  /** @type {'both' | 'list' | 'map'} */
  const [listLayout, setListLayout] = useState(() => readNetworksViewMode());
  const initialListPrefs = useMemo(() => readInitialNetworksPagePrefs(), []);
  /** @type {import('../utils/networkPartnerAccessFilter.js').NetworkPartnerAccessFilter} */
  const [partnerAccessFilter, setPartnerAccessFilter] = useState(
    () => initialListPrefs?.networksPage?.partnerAccess ?? 'all',
  );
  const [units, setUnits] = useState([]);
  const [unitsLoading, setUnitsLoading] = useState(true);
  const [mapCityFilter, setMapCityFilter] = useState(
    () => initialListPrefs?.networksPage?.mapCity ?? '',
  );
  const [mapLayerMode, setMapLayerMode] = useState(
    () => initialListPrefs?.networksPage?.mapLayerMode ?? 'units',
  );
  const [networkSearchQuery, setNetworkSearchQuery] = useState(() => initialListPrefs?.query ?? '');
  const [movlyVerticalFilter, setMovlyVerticalFilter] = useState(() =>
    normalizeMovlyVerticalFilter(initialListPrefs?.networksPage?.movlyVertical),
  );
  const [verticalKpis, setVerticalKpis] = useState(null);
  const [soloHealthInviteUrl, setSoloHealthInviteUrl] = useState('');

  const networksEnriched = useMemo(
    () => enrichNetworksWithUnitCnpjs(networks, units),
    [networks, units],
  );

  const networksInVertical = useMemo(
    () => filterNetworksByMovlyVertical(movlyVerticalFilter, networksEnriched),
    [networksEnriched, movlyVerticalFilter],
  );

  const networkIdsInVertical = useMemo(
    () => new Set(networksInVertical.map((n) => n.id)),
    [networksInVertical],
  );

  const unitsInVertical = useMemo(
    () => units.filter((u) => networkIdsInVertical.has(u.networkId)),
    [units, networkIdsInVertical],
  );

  const selectedNetwork = useMemo(
    () => networks.find((network) => network.id === selectedId) ?? null,
    [networks, selectedId],
  );

  const filteredNetworks = useMemo(
    () => filterNetworksByPartnerAccess(partnerAccessFilter, networksInVertical),
    [networksInVertical, partnerAccessFilter],
  );

  const partnerOnboardingKpi = useMemo(() => {
    const total = networksInVertical.length;
    const withAccess = networksInVertical.filter(
      (n) => Boolean(n.hasPartnerUser) || Number(n.partnerUserCount) > 0,
    ).length;
    return { withAccess, total };
  }, [networksInVertical]);

  const verticalCopy = useMemo(
    () => partnerVerticalCopy(apiMovlyVerticalFromFilter(movlyVerticalFilter)),
    [movlyVerticalFilter],
  );

  const secondaryKpiValue = useMemo(() => {
    if (movlyVerticalFilter === 'health') {
      return verticalKpis?.health?.professionalCount;
    }
    return unitsInVertical.length;
  }, [movlyVerticalFilter, verticalKpis, unitsInVertical.length]);

  const loadVerticalKpis = async () => {
    try {
      setVerticalKpis(await getPartnersVerticalKpis());
    } catch {
      setVerticalKpis(null);
    }
  };

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setNetworks(await getNetworks());
      void loadVerticalKpis();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  /** Atualiza só flags de convite na linha — sem recarregar a lista (evita scroll / “piscar” a tabela). */
  const onNetworkInviteEmailSent = useCallback((networkId, res) => {
    if (!networkId) return;
    setNetworks((prev) =>
      prev.map((n) => {
        if (n.id !== networkId) return n;
        const team = res?.inviteKind === 'team' || Boolean(n.hasPartnerUser);
        return {
          ...n,
          onboardingInviteEmailSentToday: true,
          invitePending: team ? n.invitePending : false,
          hasPartnerUser: team ? n.hasPartnerUser : n.hasPartnerUser,
        };
      }),
    );
  }, []);

  const loadUnits = async () => {
    setUnitsLoading(true);
    try {
      const rows = await getUnits();
      setUnits(Array.isArray(rows) ? rows : []);
    } catch {
      setUnits([]);
    } finally {
      setUnitsLoading(false);
    }
  };

  useEffect(() => {
    load();
    void loadUnits();
    void loadVerticalKpis();
  }, []);

  useEffect(() => {
    setSoloHealthInviteUrl('');
  }, [movlyVerticalFilter]);

  useEffect(() => {
    writeNetworksViewMode(listLayout);
  }, [listLayout]);

  useEffect(() => {
    const existing = loadListPreferences(NETWORKS_LIST_PREFS_KEY) ?? {};
    const patch = {
      ...existing,
      networksPage: {
        partnerAccess: partnerAccessFilter,
        mapCity: mapCityFilter,
        mapLayerMode,
        movlyVertical: movlyVerticalFilter,
      },
    };
    if (listLayout !== 'list') {
      patch.query = networkSearchQuery;
    }
    saveListPreferences(NETWORKS_LIST_PREFS_KEY, patch);
  }, [partnerAccessFilter, mapCityFilter, mapLayerMode, movlyVerticalFilter, networkSearchQuery, listLayout]);

  const mapCityOptions = useMemo(() => listCityOptions(unitsInVertical), [unitsInVertical]);
  const mapCityLabel = useMemo(
    () => mapCityOptions.find((c) => c.key === mapCityFilter)?.label ?? '',
    [mapCityOptions, mapCityFilter],
  );

  const networksForList = useMemo(() => {
    let rows = filterNetworksByPartnerAccess(partnerAccessFilter, networksInVertical);
    const ids = networkIdsInCity(unitsInVertical, mapCityFilter);
    if (ids) {
      rows = rows.filter((n) => ids.has(n.id));
    }
    return rows;
  }, [networksInVertical, unitsInVertical, mapCityFilter, partnerAccessFilter]);

  const pageFilterDefinitions = useMemo(() => {
    const defs = [
      selectFilter(
        'movlyVertical',
        'Vertical Movly',
        'movlyVertical',
        MOVLY_VERTICAL_FILTER_OPTIONS,
      ),
      selectFilter(
        'partnerAccess',
        'Acesso portal parceiro',
        'partnerAccess',
        PARTNER_ACCESS_FILTER_OPTIONS.filter((opt) => opt.value !== 'all'),
      ),
    ];
    if (mapCityOptions.length) {
      defs.push({
        id: 'mapCity',
        label: 'Cidade (mapa + lista)',
        type: 'select',
        field: 'mapCity',
        options: mapCityOptions.map((c) => ({
          value: c.key,
          label: `${c.label} (${c.count})`,
        })),
      });
    }
    return defs;
  }, [mapCityOptions]);

  const pageToolbarFieldFilters = useMemo(() => {
    const active = [];
    if (partnerAccessFilter && partnerAccessFilter !== 'all') {
      active.push({ id: 'partnerAccess', value: partnerAccessFilter });
    }
    if (mapCityFilter) {
      active.push({ id: 'mapCity', value: mapCityFilter });
    }
    return active;
  }, [mapCityFilter, movlyVerticalFilter, partnerAccessFilter]);

  const handlePageToolbarFilter = useCallback((filter) => {
    if (filter.id === 'movlyVertical') {
      setMovlyVerticalFilter(normalizeMovlyVerticalFilter(filter.value));
    }
    if (filter.id === 'partnerAccess') {
      setPartnerAccessFilter(filter.value || 'all');
    }
    if (filter.id === 'mapCity') {
      setMapCityFilter(filter.value || '');
    }
  }, []);

  const handlePageToolbarFilterRemove = useCallback((id) => {
    if (id === 'partnerAccess') setPartnerAccessFilter('all');
    if (id === 'mapCity') setMapCityFilter('');
  }, []);

  const handlePageToolbarFilterClear = useCallback(() => {
    setPartnerAccessFilter('all');
    setMapCityFilter('');
  }, []);

  const mapNetworkIdsFilter = useMemo(() => {
    const fromPartner =
      partnerAccessFilter === 'all' ? null : new Set(filteredNetworks.map((n) => n.id));
    const fromSearch = networkSearchQuery.trim()
      ? new Set(
          filterNetworksByPartnerAccess(partnerAccessFilter, networksInVertical)
            .filter((n) => networkMatchesNameOrCnpj(n, networkSearchQuery))
            .map((n) => n.id),
        )
      : null;
    if (!fromPartner && !fromSearch) return null;
    if (fromPartner && fromSearch) {
      return new Set([...fromPartner].filter((id) => fromSearch.has(id)));
    }
    return fromPartner ?? fromSearch;
  }, [filteredNetworks, partnerAccessFilter, networksInVertical, networkSearchQuery]);

  const goToList = () => {
    setSearchParams({});
    load();
  };

  const goToCreateNetwork = () => {
    setSearchParams({ new: '1' });
  };

  const goToEditNetwork = (networkId) => {
    setSearchParams({ id: networkId });
  };

  const goToViewNetwork = (networkId) => {
    setSearchParams({ id: networkId, mode: 'view' });
  };

  const goToCreateUnit = () => {
    if (!selectedId) return;
    setSearchParams({ id: selectedId, unit: 'new' });
  };

  const goToEditUnit = (id) => {
    if (!selectedId) return;
    setSearchParams({ id: selectedId, unit: id });
  };

  const goToUnitFromMap = (networkId, unitId) => {
    setSearchParams({ id: networkId, unit: unitId });
  };

  const goToNetworkFromUnit = () => {
    if (!selectedId) return;
    setSearchParams({ id: selectedId });
  };

  const onNetworkCreated = (network) => {
    load();
    setSearchParams({ id: network.id });
  };

  const onUnitCreated = (unit) => {
    load();
    setSearchParams({ id: selectedId, unit: unit.id });
  };

  const handlePurgeAcafNetworks = async () => {
    const ok = await appConfirm({
      title: 'Remover parceiros movly. importados',
      message:
        'Serão excluídas todas as redes criadas pela importação da planilha movly. (identificadores net_acaf_*, inclusive net_acaf_grp_*), ' +
        'unidades e dados vinculados. Redes com usuários do app tendo esta academia como principal ou com ' +
        'equipe parceira vinculada serão ignoradas (lista no resultado). Confirma?',
      confirmLabel: 'Remover em lote',
      cancelLabel: 'Cancelar',
      tone: 'danger',
    });
    if (!ok) return;
    setPurgeBusy(true);
    setError('');
    try {
      const res = await purgeAcafImportedNetworks();
      await load();
      const skipped = res.skipped?.length ?? 0;
      flash.success(
        `movly.: ${res.removed ?? 0} de ${res.candidates ?? 0} rede(s) removida(s)` +
          (skipped ? `; ${skipped} ignorada(s).` : '.'),
        8000,
      );
      if (skipped) {
        const preview = res.skipped
          .slice(0, 4)
          .map((s) => `${s.name}: ${s.reason}`)
          .join('\n');
        const more = skipped > 4 ? `\n… e mais ${skipped - 4}.` : '';
        flash.warning(`${preview}${more}`, 14000);
        const lines = res.skipped
          .slice(0, 20)
          .map((s) => `• ${s.name} (${s.id}): ${s.reason}`)
          .join('\n');
        const moreModal =
          skipped > 20 ? `\n… e mais ${skipped - 20} rede(s).` : '';
        await appAlert({
          title: 'Algumas redes não foram removidas',
          message: `${lines}${moreModal}`,
        });
      }
    } catch (err) {
      const msg = err.message;
      setError('');
      flash.error(msg);
    } finally {
      setPurgeBusy(false);
    }
  };

  const handleDeleteNetwork = async (row) => {
    if (!(await confirmCrudDelete(row.name))) return;
    setError('');
    try {
      await deleteNetwork(row.id);
      await load();
      flash.success(`Rede "${row.name}" removida.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const unitBack = {
    toList: goToList,
    toNetwork: goToNetworkFromUnit,
  };

  if (isCreatingNetwork) {
    return (
      <>
        <NetworkCreateScreen
          defaultMovlyVertical={apiMovlyVerticalFromFilter(movlyVerticalFilter)}
          onBack={goToList}
          onCreated={onNetworkCreated}
        />
        {error ? <p className="error-text">{error}</p> : null}
      </>
    );
  }

  if (selectedId) {
    if (!selectedNetwork && loading) {
      return <AppLoadingPanel label="Carregando rede…" />;
    }

    if (!selectedNetwork) {
      return (
        <div className="page-stack">
          <CrudAlerts error={error || 'Rede não encontrada.'} />
          <button type="button" className="btn-ghost" onClick={goToList}>
            Voltar para lista
          </button>
        </div>
      );
    }

    if (isCreatingUnit) {
      return (
        <>
          <UnitCreateScreen
            network={selectedNetwork}
            onBack={unitBack}
            onCreated={onUnitCreated}
          />
          {error ? <p className="error-text">{error}</p> : null}
        </>
      );
    }

    if (unitId) {
      return (
        <>
          <UnitEditScreen
            key={unitId}
            network={selectedNetwork}
            unitId={unitId}
            onBack={unitBack}
            onUpdated={load}
          />
          {error ? <p className="error-text">{error}</p> : null}
        </>
      );
    }

    return (
      <>
        <NetworkEditScreen
          key={selectedNetwork.id}
          network={selectedNetwork}
          readOnly={isViewingNetwork}
          onBack={goToList}
          onEdit={() => goToEditNetwork(selectedNetwork.id)}
          onView={() => goToViewNetwork(selectedNetwork.id)}
          onUpdated={load}
          onDeleted={goToList}
          onAddUnit={goToCreateUnit}
          onEditUnit={goToEditUnit}
        />
        {error ? <p className="error-text">{error}</p> : null}
      </>
    );
  }

  const verticalSubtitle =
    movlyVerticalFilter === 'health'
      ? 'Clínicas e consultórios parceiros de saúde.'
      : 'Redes Wellness — academias e bem-estar.';

  return (
    <div className="page-stack networks-operacao-page crud-list-page">
      <PageHeader
        title={`Parceiros · ${movlyVerticalFilterLabel(movlyVerticalFilter)}`}
        subtitle={verticalSubtitle}
        actions={
          <div className="page-header-actions-row">
            {movlyVerticalFilter === 'health' ? (
              <>
                <Link className="btn-secondary btn-sm" to="/m/operacao/especialidades">
                  Especialidades
                </Link>
                <SoloHealthProfessionalInvite onInviteUrlChange={setSoloHealthInviteUrl} />
              </>
            ) : null}
            <button type="button" className="btn-primary btn-sm" onClick={goToCreateNetwork}>
              {verticalCopy.createPageTitle}
            </button>
          </div>
        }
      />
      {movlyVerticalFilter === 'health' && soloHealthInviteUrl ? (
        <SoloHealthProfessionalInviteLinkBar
          inviteUrl={soloHealthInviteUrl}
          onClear={() => setSoloHealthInviteUrl('')}
        />
      ) : null}
      <CrudAlerts error={error} />
      {!loading ? (
        <div
          className="dashboard-kpi-layout networks-partner-kpi-grid"
          aria-label="Indicadores da vertical selecionada"
        >
          <article className="panel stat-panel dashboard-kpi-card dashboard-kpi-card--compact">
            <span className="stat-label">{verticalCopy.kpiNetworksLabel}</span>
            <strong className="stat-value stat-value--hero">
              {formatPtNumber(networksInVertical.length)}
            </strong>
            <p className="muted dashboard-kpi-card__hint">{verticalCopy.kpiNetworksHint}</p>
          </article>
          <article className="panel stat-panel dashboard-kpi-card dashboard-kpi-card--compact">
            <span className="stat-label">{verticalCopy.kpiSecondaryLabel}</span>
            <strong className="stat-value stat-value--hero">
              {formatPtNumber(secondaryKpiValue)}
            </strong>
            <p className="muted dashboard-kpi-card__hint">{verticalCopy.kpiSecondaryHint}</p>
          </article>
          <article className="panel stat-panel dashboard-kpi-card dashboard-kpi-card--compact">
            <span className="stat-label">Onboarding portal · com acesso</span>
            <div className="dashboard-kpi-card__main">
              <div
                className="stat-value-fraction"
                aria-label={`${partnerOnboardingKpi.withAccess} de ${partnerOnboardingKpi.total} com acesso ao portal`}
              >
                <span className="stat-value-fraction__num">
                  {formatPtNumber(partnerOnboardingKpi.withAccess)}
                </span>
                <span className="stat-value-fraction__sep">/</span>
                <span className="stat-value-fraction__den">
                  {formatPtNumber(partnerOnboardingKpi.total)}
                </span>
              </div>
            </div>
            <p className="muted dashboard-kpi-card__hint">{verticalCopy.kpiPortalHint}</p>
          </article>
        </div>
      ) : null}
      {dangerToolsVisible ? (
        <section className="panel acaf-purge-panel">
          <div className="panel-body acaf-purge-panel-body">
            <div>
              <h2 className="acaf-purge-title">Limpeza — importação movly.</h2>
              <p className="muted">
                Remove <strong>todas as redes importadas pela planilha</strong> (IDs{' '}
                <code>net_acaf_*</code>, p.ex. agrupadores <code>net_acaf_grp_*</code>), incluindo unidades. Não remove
                rede se ainda houver usuários do app
                com academia principal na base ou equipe parceira vinculada — nesses casos a rede permanece e
                aparece no relatório após a ação.
              </p>
            </div>
            <button
              type="button"
              className="btn-ghost btn-sm acaf-purge-btn"
              disabled={purgeBusy || loading}
              onClick={() => void handlePurgeAcafNetworks()}
            >
              {purgeBusy ? 'Removendo…' : 'Remover todos os parceiros movly.'}
            </button>
          </div>
        </section>
      ) : null}
      <div className="networks-list-layout-header">
        <div
          className="networks-vertical-toggle"
          role="group"
          aria-label="Vertical Movly"
        >
          {MOVLY_VERTICAL_FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`btn-ghost btn-sm${movlyVerticalFilter === opt.value ? ' is-active' : ''}`}
              aria-pressed={movlyVerticalFilter === opt.value}
              onClick={() => setMovlyVerticalFilter(normalizeMovlyVerticalFilter(opt.value))}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {listLayout === 'map' ? (
          <CrudListToolbar
            layout="compact"
            query={networkSearchQuery}
            onQueryChange={setNetworkSearchQuery}
            placeholder="Buscar por rede, contato, e-mail, academia (razão social) ou CNPJ"
            filterDefinitions={pageFilterDefinitions}
            fieldFilters={pageToolbarFieldFilters}
            onApplyFieldFilter={handlePageToolbarFilter}
            onRemoveFieldFilter={handlePageToolbarFilterRemove}
            onClearFieldFilters={handlePageToolbarFilterClear}
            showPageSize={false}
            sortOptions={[]}
            wrapClassName="networks-page-toolbar networks-partners-toolbar"
          />
        ) : null}
        <div className="networks-view-toggle" role="group" aria-label="Visualização da lista de redes">
          <button
            type="button"
            className={`btn-ghost btn-sm${listLayout === 'both' ? ' is-active' : ''}`}
            aria-pressed={listLayout === 'both'}
            onClick={() => setListLayout('both')}
          >
            <span className="networks-view-toggle-text networks-view-toggle-text--full">Lista + mapa</span>
            <span className="networks-view-toggle-text networks-view-toggle-text--short" aria-hidden="true">
              Lista+mapa
            </span>
          </button>
          <button
            type="button"
            className={`btn-ghost btn-sm${listLayout === 'list' ? ' is-active' : ''}`}
            aria-pressed={listLayout === 'list'}
            onClick={() => setListLayout('list')}
          >
            <span className="networks-view-toggle-text networks-view-toggle-text--full">Só lista</span>
            <span className="networks-view-toggle-text networks-view-toggle-text--short" aria-hidden="true">
              Lista
            </span>
          </button>
          <button
            type="button"
            className={`btn-ghost btn-sm${listLayout === 'map' ? ' is-active' : ''}`}
            aria-pressed={listLayout === 'map'}
            onClick={() => setListLayout('map')}
          >
            <span className="networks-view-toggle-text networks-view-toggle-text--full">Só mapa</span>
            <span className="networks-view-toggle-text networks-view-toggle-text--short" aria-hidden="true">
              Mapa
            </span>
          </button>
        </div>
      </div>
      {listLayout !== 'list' ? (
        <NetworksUnitsMap
          onOpenUnit={goToUnitFromMap}
          units={unitsInVertical}
          unitsLoading={unitsLoading}
          onReloadUnits={loadUnits}
          cityFilter={mapCityFilter}
          onCityFilterChange={setMapCityFilter}
          layerMode={mapLayerMode}
          onLayerModeChange={setMapLayerMode}
          networkIdsFilter={mapNetworkIdsFilter}
        />
      ) : null}
      {listLayout !== 'map' ? (
        <section className="panel networks-partners-panel crud-list-panel">
          <NetworksList
          embedded
          networks={networksForList}
          loading={loading}
          error={error}
          onAdd={goToCreateNetwork}
          onView={goToViewNetwork}
          onEdit={goToEditNetwork}
          onDelete={handleDeleteNetwork}
          onMerged={() => {
            void load();
            void loadUnits();
          }}
          onInviteEmailSent={onNetworkInviteEmailSent}
          mapCityFilter={mapCityFilter}
          mapCityLabel={mapCityLabel}
          mapCityOptions={mapCityOptions}
          onMapCityFilterChange={setMapCityFilter}
          partnerAccessFilter={partnerAccessFilter}
          onPartnerAccessFilterChange={setPartnerAccessFilter}
          searchQuery={listLayout !== 'map' ? networkSearchQuery : undefined}
          onSearchQueryChange={listLayout !== 'map' ? setNetworkSearchQuery : undefined}
        />
        </section>
      ) : null}
      <AcafAssociatesImportPanel onImported={load} />
    </div>
  );
}
