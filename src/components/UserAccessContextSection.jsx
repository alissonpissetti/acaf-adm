import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchUserAccessContext } from '../api/users.js';

function companyStatusLabel(status) {
  if (status === 'active') return 'Ativa';
  if (status === 'pending') return 'Pendente';
  if (status === 'suspended') return 'Suspensa';
  return status ?? '—';
}

export function UserAccessContextSection({ userId, roleLabels = [] }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [ctx, setCtx] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    void fetchUserAccessContext(userId)
      .then((data) => {
        if (!cancelled) setCtx(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setCtx(null);
          setError(err.message || 'Não foi possível carregar vínculos.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const labels = ctx?.roleLabels?.length ? ctx.roleLabels : roleLabels;

  return (
    <section className="panel user-access-context-panel">
      <div className="panel-header panel-header--meta-only">
        <h2>Vínculos e permissões</h2>
        <span className="panel-meta">Portais, empresas e acesso admin</span>
      </div>
      <div className="panel-body">
        {loading ? <p className="muted">Carregando vínculos…</p> : null}
        {error ? <p className="form-hint form-hint--error">{error}</p> : null}

        {!loading && !error && ctx ? (
          <div className="user-access-context-grid">
            <section className="user-access-block">
              <h3 className="user-access-block__title">Papéis na plataforma</h3>
              {labels.length ? (
                <ul className="user-access-tags">
                  {labels.map((label) => (
                    <li key={label}>
                      <span className="badge badge-muted">{label}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Nenhum papel explícito.</p>
              )}
            </section>

            <section className="user-access-block">
              <h3 className="user-access-block__title">Console admin</h3>
              {ctx.userGroup ? (
                <p>
                  Grupo: <strong>{ctx.userGroup.name}</strong>
                </p>
              ) : (
                <p className="muted">Sem grupo de permissões.</p>
              )}
              {ctx.permissionKeys.length ? (
                <details className="user-access-permissions">
                  <summary>{ctx.permissionKeys.length} permissão(ões) efetivas</summary>
                  <ul className="user-access-perm-list">
                    {ctx.permissionKeys.map((key) => (
                      <li key={key}>
                        <code>{key}</code>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : (
                <p className="muted">Nenhuma permissão de módulo (exceto associação, se houver).</p>
              )}
            </section>

            <section className="user-access-block">
              <h3 className="user-access-block__title">Associação</h3>
              {ctx.association ? (
                <p>
                  <strong>{ctx.association.name}</strong>{' '}
                  <span className="muted">({ctx.association.slug})</span>
                </p>
              ) : (
                <p className="muted">Sem portal de associação vinculado.</p>
              )}
            </section>

            <section className="user-access-block">
              <h3 className="user-access-block__title">Academias parceiras</h3>
              {ctx.partnerNetworks.length ? (
                <ul className="user-access-link-list">
                  {ctx.partnerNetworks.map((network) => (
                    <li key={network.networkId}>
                      <Link to={`/m/operacao/redes?id=${encodeURIComponent(network.networkId)}`}>
                        {network.networkName}
                      </Link>
                      <span className="muted user-access-sub">
                        {network.units.map((u) => u.unitName).join(' · ')}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Sem unidades no portal parceiro.</p>
              )}
            </section>

            <section className="user-access-block">
              <h3 className="user-access-block__title">Empresas corporativas</h3>
              {ctx.companies.length ? (
                <ul className="user-access-link-list">
                  {ctx.companies.map((company) => (
                    <li key={company.companyId}>
                      <Link to={`/m/corporativo/empresas?id=${encodeURIComponent(company.companyId)}`}>
                        {company.name}
                      </Link>
                      <span className="muted user-access-sub">
                        {companyStatusLabel(company.status)}
                        {company.cnpj ? ` · ${company.cnpj}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Sem vínculo como gestor de empresa.</p>
              )}
            </section>
          </div>
        ) : null}
      </div>
    </section>
  );
}