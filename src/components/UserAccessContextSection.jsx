import { Link } from 'react-router-dom';
import { NdChip, NdCount } from './networks/NetworkDetailParts.jsx';
import { plural } from '../utils/userAccessContext.js';

function companyStatus(status) {
  if (status === 'active') return { label: 'Ativa', tone: 'success' };
  if (status === 'pending') return { label: 'Pendente', tone: 'warning' };
  if (status === 'suspended') return { label: 'Suspensa', tone: 'muted' };
  return { label: status ?? '—', tone: 'muted' };
}

/**
 * Vínculos reais (somente leitura), na aba "Acesso e vínculos".
 * Grupo e associação ficam no bloco de status acima — aqui não se repetem.
 */
export function UserAccessLinks({ ctx, loading, error, onRetry, roleLabels = [] }) {
  if (loading) {
    return (
      <div className="nd-sub">
        <p className="nd-empty-inline">Carregando vínculos…</p>
      </div>
    );
  }
  if (error || !ctx) {
    return (
      <div className="nd-sub">
        <div className="nd-empty-inline nd-empty-inline--error nd-user-retry" role="alert">
          <span>{error || 'Não foi possível carregar os vínculos.'}</span>
          {onRetry ? (
            <button type="button" className="btn-ghost" onClick={onRetry}>
              Tentar de novo
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  const labels = ctx.roleLabels?.length ? ctx.roleLabels : roleLabels;
  const permissionKeys = ctx.permissionKeys ?? [];
  const companies = ctx.companies ?? [];
  const networks = ctx.partnerNetworks ?? [];

  return (
    <>
      <div className="nd-sub nd-subgrid">
        <section className="nd-sub" aria-labelledby="user-roles-title">
          <h3 id="user-roles-title" className="nd-sub-title">
            Papéis na plataforma
          </h3>
          {labels.length ? (
            <div className="nd-chips">
              {labels.map((label) => (
                <NdChip key={label} tone="muted" dot={false}>
                  {label}
                </NdChip>
              ))}
            </div>
          ) : (
            <p className="nd-empty-inline nd-empty-inline--flush">Sem papel definido.</p>
          )}
        </section>
        <section className="nd-sub" aria-labelledby="user-perms-title">
          <h3 id="user-perms-title" className="nd-sub-title">
            Permissões efetivas
          </h3>
          {permissionKeys.length ? (
            <details className="nd-user-perms">
              <summary>{plural(permissionKeys.length, 'permissão', 'permissões')} · ver lista</summary>
              <ul className="nd-user-perm-list">
                {permissionKeys.map((key) => (
                  <li key={key}>
                    <code>{key}</code>
                  </li>
                ))}
              </ul>
            </details>
          ) : (
            <p className="nd-empty-inline nd-empty-inline--flush">
              Nenhuma permissão de módulo pelo grupo de acesso.
            </p>
          )}
        </section>
      </div>

      <section className="nd-sub" aria-labelledby="user-companies-title">
        <h3 id="user-companies-title" className="nd-sub-title">
          Empresas corporativas
          <NdCount total={companies.length} nounSingular="empresa" nounPlural="empresas" />
        </h3>
        {companies.length ? (
          <ul className="nd-linkrows">
            {companies.map((company) => {
              const status = companyStatus(company.status);
              return (
                <li key={company.companyId}>
                  <div className="nd-linkrow-main">
                    <Link
                      className="nd-row-title"
                      to={'/m/corporativo/empresas?id=' + encodeURIComponent(company.companyId)}
                    >
                      {company.name}
                    </Link>
                    {company.cnpj ? <span className="nd-row-sub">CNPJ {company.cnpj}</span> : null}
                  </div>
                  <NdChip tone={status.tone}>{status.label}</NdChip>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="nd-empty-inline nd-empty-inline--flush">Não é gestor de nenhuma empresa corporativa.</p>
        )}
      </section>

      <section className="nd-sub" aria-labelledby="user-partners-title">
        <h3 id="user-partners-title" className="nd-sub-title">
          Academias e clínicas parceiras
          <NdCount total={networks.length} nounSingular="rede" nounPlural="redes" />
        </h3>
        {networks.length ? (
          <ul className="nd-linkrows">
            {networks.map((network) => {
              const units = network.units ?? [];
              return (
                <li key={network.networkId}>
                  <div className="nd-linkrow-main">
                    <Link
                      className="nd-row-title"
                      to={'/m/operacao/redes?id=' + encodeURIComponent(network.networkId)}
                    >
                      {network.networkName}
                    </Link>
                    {units.length ? (
                      <span className="nd-row-sub">{units.map((u) => u.unitName).join(' · ')}</span>
                    ) : null}
                  </div>
                  <NdChip tone="muted" dot={false}>
                    {plural(units.length, 'unidade', 'unidades')}
                  </NdChip>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="nd-empty-inline nd-empty-inline--flush">
            Sem acesso ao portal parceiro. O acesso é liberado na tela da unidade, em “Acesso parceiro”.
          </p>
        )}
      </section>
    </>
  );
}
