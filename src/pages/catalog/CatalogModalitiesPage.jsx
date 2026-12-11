import { useEffect, useMemo, useState } from 'react';
import {
  createModality,
  deleteModality,
  listModalities,
  updateModality,
} from '../../api/admin.js';
import { AppLoadingPanel } from '../../components/crud/AppLoading.jsx';
import { CrudAlerts } from '../../components/crud/CrudAlerts.jsx';
import { CrudFormActions, CrudViewActions } from '../../components/crud/CrudFormActions.jsx';
import { CrudListShell } from '../../components/crud/CrudListShell.jsx';
import { CrudRowMenu } from '../../components/crud/CrudRowMenu.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { confirmCrudDelete } from '../../crud/crudUtils.js';
import { useCrudList } from '../../crud/useCrudList.js';
import { useCrudRouter } from '../../crud/useCrudRouter.js';
import {
  buildCrudCreatePageHeader,
  buildCrudRecordPageHeader,
} from '../../crud/crudRecordPageHeader.js';

function CatalogItemForm({
  title,
  subtitle,
  breadcrumbs,
  panelTitle,
  namePlaceholder,
  initial,
  onSubmit,
  onCancel,
  onDelete,
}) {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setForm(initial);
    setError('');
  }, [initial]);

  const submit = async (ev) => {
    ev.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSubmit(form);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-stack">
      <PageHeader breadcrumbs={breadcrumbs} title={title} subtitle={subtitle} />
      <CrudAlerts error={error} />
      <section className="panel">
        <div className="panel-header">
          <h2>{panelTitle}</h2>
        </div>
        <div className="panel-body">
          <form className="form-grid" onSubmit={submit}>
            <label>
              <span>Nome</span>
              <input
                className="input"
                value={form.name}
                onChange={(ev) => setForm({ ...form, name: ev.target.value })}
                placeholder={namePlaceholder}
                required
                disabled={form.readOnly}
              />
            </label>
            <div className="field-span-full form-actions">
              {form.readOnly ? (
                <CrudViewActions onBack={onCancel} onEdit={form.onEdit} />
              ) : (
                <CrudFormActions
                  busy={busy}
                  onCancel={onCancel}
                  onDelete={onDelete}
                  showDelete={Boolean(onDelete)}
                  submitLabel={form.submitLabel ?? 'Salvar'}
                />
              )}
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}

/** @param {{ config: import('./catalogModalitiesConfig.js').WELLNESS_CATALOG_MODALITIES_CONFIG | import('./catalogModalitiesConfig.js').HEALTH_CATALOG_MODALITIES_CONFIG }} props */
export function CatalogModalitiesPage({ config }) {
  const { catalog, listPreferenceKey, pageClassName, labels } = config;
  const router = useCrudRouter();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [openRowMenuId, setOpenRowMenuId] = useState(null);

  const list = useCrudList(items, {
    searchKeys: ['name'],
    defaultSort: { key: 'sortOrder', direction: 'asc' },
    storageKey: listPreferenceKey,
  });

  const selected = useMemo(
    () => items.find((row) => row.id === router.id) ?? null,
    [items, router.id],
  );

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await listModalities(catalog);
      setItems(rows.filter((row) => (row.catalog ?? 'wellness') === catalog));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [catalog]);

  const handleDelete = async (row) => {
    if (!(await confirmCrudDelete(row.name))) return;
    setBusy(true);
    setError('');
    try {
      await deleteModality(row.id);
      setMessage(labels.removedMessage);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (router.isCreating) {
    const createHeader = buildCrudCreatePageHeader({
      listLabel: labels.plural,
      goToList: router.goToList,
      entityLabel: labels.singular,
      subtitle: labels.createSubtitle,
      createBreadcrumbLabel: 'Nova',
    });
    return (
      <CatalogItemForm
        title={createHeader.title}
        subtitle={createHeader.subtitle}
        breadcrumbs={createHeader.breadcrumbs}
        panelTitle={labels.formPanelTitle}
        namePlaceholder={labels.namePlaceholder}
        initial={{ name: '', submitLabel: labels.submitCreate }}
        onCancel={router.goToList}
        onSubmit={async (form) => {
          await createModality(form.name.trim(), catalog);
          setMessage(labels.createdMessage);
          router.goToList();
          await load();
        }}
      />
    );
  }

  if (router.isViewing || router.isEditing) {
    if (!selected && loading) {
      return <AppLoadingPanel label={labels.loadingOneMessage} />;
    }
    if (!selected) {
      return (
        <div className="page-stack">
          <CrudAlerts error={error || labels.notFoundMessage} />
          <button type="button" className="btn-ghost" onClick={router.goToList}>
            Voltar para lista
          </button>
        </div>
      );
    }

    const recordHeader = buildCrudRecordPageHeader({
      listLabel: labels.plural,
      goToList: router.goToList,
      entityLabel: labels.singular,
      recordName: selected.name,
      mode: router.isViewing ? 'view' : 'edit',
    });
    return (
      <CatalogItemForm
        title={recordHeader.title}
        subtitle={recordHeader.subtitle}
        breadcrumbs={recordHeader.breadcrumbs}
        panelTitle={labels.formPanelTitle}
        namePlaceholder={labels.namePlaceholder}
        initial={{
          name: selected.name,
          readOnly: router.isViewing,
          onEdit: () => router.goToEdit(selected.id),
          submitLabel: labels.submitUpdate,
        }}
        onCancel={router.goToList}
        onDelete={router.isEditing ? () => handleDelete(selected) : undefined}
        onSubmit={async (form) => {
          if (router.isViewing) return;
          await updateModality(selected.id, { name: form.name.trim() });
          setMessage(labels.updatedMessage);
          router.goToView(selected.id);
          await load();
        }}
      />
    );
  }

  return (
    <div className={`page-stack crud-list-page ${pageClassName}`}>
      <CrudListShell
        title={labels.listTitle}
        subtitle={labels.listSubtitle}
        addLabel={labels.addLabel}
        onAdd={router.goToCreate}
        panelClassName="crud-list-panel"
        loading={loading || busy}
        error={error}
        message={message}
        query={list.query}
        onQueryChange={list.onQueryChange}
        searchPlaceholder={labels.searchPlaceholder}
        toolbarLayout="compact"
        toolbarWrapClassName="crud-list-toolbar"
        sortKey={list.sortKey}
        sortDirection={list.sortDirection}
        onSortChange={list.setSort}
        sortOptions={[
          { key: 'sortOrder', direction: 'asc', label: 'Ordem do catálogo' },
          { key: 'name', direction: 'asc', label: 'Nome (A–Z)' },
          { key: 'name', direction: 'desc', label: 'Nome (Z–A)' },
        ]}
        page={list.page}
        pageSize={list.pageSize}
        totalItems={list.totalItems}
        totalPages={list.totalPages}
        onPageChange={list.setPage}
        onPageSizeChange={list.onPageSizeChange}
        panelTitle="Catálogo cadastrado"
        emptyMessage={labels.emptyMessage}
        tableClassName="crud-list-cards-table crud-list-cards-table--simple"
        columns={[
          {
            key: 'name',
            label: labels.columnName,
            headerHint: labels.columnNameHint,
            className: 'data-table-col-list-identity',
            render: (row) => (
              <div className="crud-list-identity">
                <strong className="crud-list-identity__title">{row.name}</strong>
                <span className="crud-list-identity__meta--mobile crud-list-identity__meta-line">
                  Ordem no catálogo: {String(row.sortOrder ?? 0).padStart(2, '0')}
                </span>
              </div>
            ),
          },
          {
            key: 'sortOrder',
            label: 'Ordem',
            headerAbbr: '#',
            headerHint: 'Posição no catálogo global (ordenação padrão da listagem).',
            className: 'data-table-col-modality-order data-table-cell-numeric crud-col-desktop-only',
            render: (row) => String(row.sortOrder ?? 0).padStart(2, '0'),
          },
          {
            key: 'rowMenu',
            label: '',
            className: 'data-table-col-row-menu crud-col-mobile-only',
            render: (row) => (
              <CrudRowMenu
                isOpen={openRowMenuId === row.id}
                onToggle={() =>
                  setOpenRowMenuId((prev) => (prev === row.id ? null : row.id))
                }
                onClose={() => setOpenRowMenuId(null)}
                onView={() => router.goToView(row.id)}
                onEdit={() => router.goToEdit(row.id)}
                onDelete={async () => {
                  if (await confirmCrudDelete(row.name)) await handleDelete(row);
                }}
              />
            ),
          },
        ]}
        rows={list.rows}
        onRowClick={(row) => router.goToView(row.id)}
        onView={(row) => router.goToView(row.id)}
        onEdit={(row) => router.goToEdit(row.id)}
        onDelete={handleDelete}
      />
    </div>
  );
}