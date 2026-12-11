import { useEffect, useMemo, useState } from 'react';
import { getConnectDomain, updateConnectDomain } from '../api/admin.js';
import { AppLoadingPanel } from '../components/crud/AppLoading.jsx';
import { CrudAlerts } from '../components/crud/CrudAlerts.jsx';
import { CrudFormActions, CrudViewActions } from '../components/crud/CrudFormActions.jsx';
import { CrudListShell } from '../components/crud/CrudListShell.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { PermissionGate } from '../components/PermissionGate.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { useCrudList } from '../crud/useCrudList.js';
import { LIST_PREFERENCE_KEYS } from '../utils/listPreferencesStorage.js';
import { parseOptionalPercent } from '../utils/parsePercentInput.js';
import { useCrudRouter } from '../crud/useCrudRouter.js';
import { buildCrudRecordPageHeader } from '../crud/crudRecordPageHeader.js';

const SYSTEM_VARIABLES = [
  {
    id: 'connectFeePercent',
    key: 'connectFeePercent',
    kind: 'percent',
    name: 'Wellness · taxa sobre planos',
    description:
      'Percentual retido pela plataforma sobre assinaturas de planos (redes Wellness — portal parceiro e app).',
    suffix: '%',
    min: 0,
    max: 100,
    step: 0.01,
  },
  {
    id: 'dailyFeePercent',
    key: 'dailyFeePercent',
    kind: 'percent',
    name: 'Wellness · taxa diárias',
    description:
      'Percentual retido pela plataforma sobre diárias avulsas nas unidades Wellness (academias e bem-estar).',
    suffix: '%',
    min: 0,
    max: 100,
    step: 0.01,
  },
  {
    id: 'healthFeePercent',
    key: 'healthFeePercent',
    kind: 'percent',
    name: 'Saúde · taxa de repasse',
    description:
      'Padrão global da vertical Saúde sobre consultas agendadas. Clínicas podem ter percentual próprio no cadastro da rede.',
    suffix: '%',
    min: 0,
    max: 100,
    step: 0.01,
  },
  {
    id: 'checkInMaxRadiusKm',
    key: 'checkInMaxRadiusKm',
    kind: 'number',
    name: 'Raio máximo check-in',
    description:
      'Distância máxima (km) entre o associado e a unidade para check-in automático por GPS no app. ' +
      'Use valores altos (ex.: 999) em testes. Valor 0 desativa a validação por distância — recomendado só em homologação.',
    suffix: 'km',
    min: 0,
    max: 10000,
    step: 0.1,
    placeholder: 'Ex.: 1 ou 999',
  },
  {
    id: 'corporateBenefitPerMonth',
    key: 'corporateBenefitPerMonth',
    kind: 'money',
    name: 'Repasse corporativo — padrão',
    description:
      'Valor mensal padrão de repasse por colaborador (R$) quando a empresa ainda não definiu um agendamento próprio no portal corporativo.',
    suffix: 'R$',
    min: 0,
    max: 99999,
    step: 0.01,
    placeholder: 'Ex.: 44,90',
  },
  {
    id: 'corporateBenefitMin',
    key: 'corporateBenefitMin',
    kind: 'money',
    name: 'Repasse corporativo — mínimo',
    description:
      'Piso global do repasse que o gestor da empresa pode configurar por colaborador. Empresas podem ter faixa própria no cadastro (mais restritiva).',
    suffix: 'R$',
    min: 0,
    max: 99999,
    step: 0.01,
    placeholder: 'Ex.: 0,00',
  },
  {
    id: 'corporateBenefitMax',
    key: 'corporateBenefitMax',
    kind: 'money',
    name: 'Repasse corporativo — máximo',
    description:
      'Teto global do repasse configurável no portal corporativo. Use para limitar o subsídio em planos mais caros.',
    suffix: 'R$',
    min: 0,
    max: 99999,
    step: 0.01,
    placeholder: 'Ex.: 799,90',
  },
  {
    id: 'gymSwitchMinCheckinsAtUnit',
    key: 'gymSwitchMinCheckinsAtUnit',
    kind: 'number',
    name: 'Check-ins para trocar unidade',
    description:
      'Quantidade mínima de check-ins na academia principal atual antes de o associado poder escolher outra unidade no app.',
    suffix: 'check-ins',
    min: 0,
    max: 10000,
    step: 1,
    placeholder: 'Ex.: 12',
  },
  {
    id: 'evolutionApiBaseUrl',
    key: 'evolutionApiBaseUrl',
    kind: 'text',
    name: 'WhatsApp — URL do servidor',
    description:
      'Endereço do servidor de integração usado por todas as instâncias WhatsApp (sem barra no final).',
    placeholder: 'https://evo.seudominio.com',
  },
  {
    id: 'evolutionApiKey',
    key: 'evolutionApiKey',
    kind: 'secret',
    name: 'WhatsApp — chave de integração',
    description: 'Chave global (apikey) do servidor. Novas instâncias usam este valor automaticamente.',
    placeholder: 'Informe a chave de integração',
  },
  {
    id: 'apiPublicBaseUrl',
    key: 'apiPublicBaseUrl',
    kind: 'text',
    name: 'API pública — webhook WhatsApp',
    description:
      'URL base da API acessível pela internet (sem barra no final). Ao criar instância, registramos o webhook de mensagens no servidor de integração.',
    placeholder: 'https://api.seudominio.com.br',
  },
];

function formatValue(row) {
  if (row.kind === 'secret') {
    return row.value ? '••••••••' : '—';
  }
  if (row.kind === 'text') {
    return row.value ? String(row.value) : '—';
  }
  if (row.kind === 'money') {
    const numeric = Number(String(row.value).replace(',', '.'));
    if (Number.isNaN(numeric)) return '—';
    return numeric.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
  if (row.kind === 'number') {
    const numeric = Number(String(row.value).replace(',', '.'));
    if (Number.isNaN(numeric)) return '—';
    return `${numeric} ${row.suffix ?? ''}`.trim();
  }
  const numeric = Number(row.value);
  if (Number.isNaN(numeric)) return '—';
  return `${numeric}${row.suffix ?? ''}`;
}

function SettingForm({ title, subtitle, breadcrumbs, initial, message, onSubmit, onCancel, onEdit }) {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setForm(initial);
    setError('');
  }, [initial]);

  const submit = async (ev) => {
    ev.preventDefault();
    if (form.readOnly) {
      setError('Você não tem permissão para alterar esta variável.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (form.kind === 'number' || form.kind === 'money') {
        const parsed = Number(String(form.value ?? '').replace(',', '.'));
        if (!Number.isFinite(parsed)) {
          setError('Informe um número válido (use vírgula ou ponto nas casas decimais).');
          return;
        }
        if (parsed < form.min || parsed > form.max) {
          setError(`O valor deve estar entre ${form.min} e ${form.max}.`);
          return;
        }
        await onSubmit({ ...form, value: parsed });
        return;
      }

      if (form.kind === 'percent') {
        const parsed = parseOptionalPercent(form.value);
        if (parsed === undefined) {
          setError('Informe um número válido (use vírgula ou ponto nas casas decimais, ex.: 22,01 ou 22.01).');
          return;
        }
        if (parsed === null) {
          setError('Informe um percentual.');
          return;
        }
        if (parsed < form.min || parsed > form.max) {
          setError(`O valor deve estar entre ${form.min} e ${form.max}.`);
          return;
        }
        await onSubmit({ ...form, value: parsed });
        return;
      }

      let text = String(form.value ?? '').trim();
      if ((form.key === 'evolutionApiBaseUrl' || form.key === 'apiPublicBaseUrl') && text) {
        text = text.replace(/\/+$/, '');
        try {
          const parsed = new URL(text);
          if (!/^https?:$/i.test(parsed.protocol)) {
            throw new Error('protocol');
          }
        } catch {
          setError('URL inválida. Use um endereço completo, ex.: http://seu-servidor.sslip.io');
          return;
        }
      }
      if (form.kind === 'text' && !text) {
        setError('Informe um valor.');
        return;
      }
      if (form.kind === 'secret' && !text) {
        if (form.isEditing && form.hasValue) {
          await onSubmit({ ...form, value: null, skip: true });
          return;
        }
        setError('Informe a chave de integração WhatsApp.');
        return;
      }
      await onSubmit({ ...form, value: text || null });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-stack">
      <PageHeader breadcrumbs={breadcrumbs} title={title} subtitle={subtitle} />
      <CrudAlerts error={error} message={message} />
      <section className="panel">
        <div className="panel-header">
          <h2>Variável de sistema</h2>
        </div>
        <div className="panel-body">
          <form className="form-grid" onSubmit={submit}>
            <label>
              <span>Nome</span>
              <input className="input" value={form.name} disabled readOnly />
            </label>
            <label>
              <span>Chave</span>
              <input className="input" value={form.key} disabled readOnly />
            </label>
            <label className="field-span-2">
              <span>Descrição</span>
              <textarea className="input" rows={2} value={form.description} disabled readOnly />
            </label>
            <label className="field-span-2">
              <span>Valor{form.suffix ? ` (${form.suffix})` : ''}</span>
              {form.readOnly ? (
                <p className="platform-setting-value-readonly">
                  {form.kind === 'secret'
                    ? form.hasValue
                      ? 'Chave configurada (oculta por segurança).'
                      : 'Não configurada.'
                    : form.value
                      ? String(form.value)
                      : '—'}
                </p>
              ) : (
                <>
                  <input
                    className={form.kind === 'secret' ? 'input input-mono' : 'input'}
                    type="text"
                    inputMode={
                      form.kind === 'percent' || form.kind === 'number' || form.kind === 'money'
                        ? 'decimal'
                        : undefined
                    }
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={
                      form.placeholder ??
                      (form.kind === 'percent' ? 'Ex.: 22,01 ou 22.01' : undefined)
                    }
                    value={form.value}
                    onChange={(ev) => setForm({ ...form, value: ev.target.value })}
                    required={form.kind !== 'secret'}
                    aria-invalid={Boolean(error)}
                  />
                  {form.kind === 'secret' && form.hasValue ? (
                    <small className="muted">Deixe em branco para manter a chave atual.</small>
                  ) : null}
                  {form.key === 'evolutionApiBaseUrl' ? (
                    <small className="muted">
                      Pode usar http ou https. A barra no final é removida automaticamente ao salvar.
                    </small>
                  ) : null}
                </>
              )}
              {form.readOnly ? (
                <small className="muted">
                  Sem permissão para alterar variáveis. Peça acesso «Gerenciar Configurações» ao
                  administrador.
                </small>
              ) : null}
            </label>
            <div className="field-span-full form-actions">
              {form.readOnly ? (
                <CrudViewActions onBack={onCancel} onEdit={onEdit} />
              ) : (
                <CrudFormActions busy={busy} onCancel={onCancel} submitLabel="Salvar" />
              )}
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}

export function PlatformSettingsPage() {
  const { hasPermission } = useAuth();
  const router = useCrudRouter();
  const canView = hasPermission('plataforma.configuracoes');
  const canManage =
    hasPermission('plataforma.configuracoes.manage') || canView;

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const list = useCrudList(rows, {
    searchKeys: ['name', 'key', 'description', 'valueLabel'],
    defaultSort: { key: 'name', direction: 'asc' },
    storageKey: LIST_PREFERENCE_KEYS.platformSettings,
  });

  const selected = useMemo(
    () => rows.find((row) => row.id === router.id) ?? null,
    [rows, router.id],
  );

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const domain = await getConnectDomain();
      setRows(
        SYSTEM_VARIABLES.map((variable) => {
          let defaultValue = '';
          if (variable.kind === 'percent') defaultValue = 20;
          if (variable.kind === 'number' && variable.key === 'checkInMaxRadiusKm') {
            defaultValue = domain.checkInGeo?.maxRadiusKm ?? 1;
          }
          if (variable.kind === 'number' && variable.key === 'gymSwitchMinCheckinsAtUnit') {
            defaultValue = domain.gymSwitchMinCheckinsAtUnit ?? 12;
          }
          if (variable.kind === 'money' && variable.key === 'corporateBenefitPerMonth') {
            defaultValue = domain.corporateBenefitPerMonth ?? 44.9;
          }
          if (variable.kind === 'money' && variable.key === 'corporateBenefitMin') {
            defaultValue = domain.corporateBenefitMin ?? 0;
          }
          if (variable.kind === 'money' && variable.key === 'corporateBenefitMax') {
            defaultValue = domain.corporateBenefitMax ?? 799.9;
          }
          const value = domain[variable.key] ?? defaultValue;
          return {
            ...variable,
            value,
            hasValue:
              variable.key === 'evolutionApiKey'
                ? Boolean(domain.evolutionApiKeySet)
                : Boolean(String(domain[variable.key] ?? '').trim()),
            valueLabel:
              variable.key === 'apiPublicBaseUrl' && domain.evolutionWebhookUrl
                ? `${formatValue({ ...variable, value })}\nWebhook: ${domain.evolutionWebhookUrl}`
                : formatValue({ ...variable, value }),
          };
        }),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (canManage && router.isViewing && router.id) {
      router.goToEdit(router.id);
    }
  }, [canManage, router.isViewing, router.id]);

  if (router.isViewing || router.isEditing) {
    if (!selected && loading) return <AppLoadingPanel label="Carregando variável…" />;
    if (!selected) {
      return (
        <div className="page-stack">
          <CrudAlerts error={error || 'Variável não encontrada.'} />
          <button type="button" className="btn-ghost" onClick={router.goToList}>
            Voltar para lista
          </button>
        </div>
      );
    }

    return (
      <PermissionGate permission="plataforma.configuracoes">
        <SettingForm
          {...buildCrudRecordPageHeader({
            listLabel: 'Configurações',
            goToList: router.goToList,
            entityLabel: 'variável',
            recordName: selected.name,
            mode: router.isViewing ? 'view' : 'edit',
            subtitle: `${selected.name} · ${selected.key}`,
          })}
          message={message}
          initial={{
            name: selected.name,
            key: selected.key,
            description: selected.description,
            value:
              selected.kind === 'secret' && canManage ? '' : String(selected.value ?? ''),
            suffix: selected.suffix,
            min: selected.min,
            max: selected.max,
            step: selected.step,
            kind: selected.kind ?? 'percent',
            placeholder: selected.placeholder,
            hasValue: selected.hasValue,
            isEditing: canManage,
            readOnly: !canManage,
          }}
          onCancel={router.goToList}
          onEdit={canManage ? () => router.goToEdit(selected.id) : undefined}
          onSubmit={async (form) => {
            if (form.skip) {
              setMessage('Nenhuma alteração na chave.');
              router.goToView(selected.id);
              return;
            }
            const payloadValue =
              selected.kind === 'secret'
                ? String(form.value ?? '').trim()
                : form.value;
            const updated = await updateConnectDomain({
              [selected.key]: payloadValue,
            });
            const savedValue = updated?.[selected.key];
            setMessage('Variável atualizada.');
            await load();
            router.goToEdit(selected.id);
            setRows((prev) =>
              prev.map((row) => {
                if (row.id !== selected.id) return row;
                if (selected.kind === 'secret') {
                  return {
                    ...row,
                    hasValue: Boolean(updated?.evolutionApiKeySet ?? payloadValue),
                    value: '',
                    valueLabel: '••••••••',
                  };
                }
                if (selected.kind === 'text' && savedValue != null) {
                  return {
                    ...row,
                    value: savedValue,
                    hasValue: Boolean(String(savedValue).trim()),
                    valueLabel: formatValue({ ...row, value: savedValue }),
                  };
                }
                return row;
              }),
            );
          }}
        />
      </PermissionGate>
    );
  }

  return (
    <PermissionGate permission="plataforma.configuracoes">
      <CrudListShell
        title="Configurações"
        subtitle="Variáveis globais do sistema (taxas, integração WhatsApp e demais parâmetros)."
        canAdd={false}
        loading={loading}
        error={error}
        message={message}
        query={list.query}
        onQueryChange={list.onQueryChange}
        searchPlaceholder="Buscar por nome, chave ou descrição"
        sortKey={list.sortKey}
        sortDirection={list.sortDirection}
        onSortChange={list.setSort}
        sortOptions={[
          { key: 'name', direction: 'asc', label: 'Nome (A–Z)' },
          { key: 'key', direction: 'asc', label: 'Chave (A–Z)' },
        ]}
        page={list.page}
        pageSize={list.pageSize}
        totalItems={list.totalItems}
        totalPages={list.totalPages}
        onPageChange={list.setPage}
        onPageSizeChange={list.onPageSizeChange}
        panelTitle="Variáveis de sistema"
        emptyMessage="Nenhuma variável configurada."
        columns={[
          { key: 'name', label: 'Variável', render: (row) => <strong>{row.name}</strong> },
          { key: 'key', label: 'Chave', render: (row) => <code>{row.key}</code> },
          { key: 'valueLabel', label: 'Valor' },
          { key: 'description', label: 'Descrição' },
        ]}
        rows={list.rows}
        onView={(row) => (canManage ? router.goToEdit(row.id) : router.goToView(row.id))}
        onEdit={canManage ? (row) => router.goToEdit(row.id) : undefined}
        canManage={canManage}
      />
    </PermissionGate>
  );
}
