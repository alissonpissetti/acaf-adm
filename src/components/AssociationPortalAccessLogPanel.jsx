import { useCallback, useEffect, useState } from 'react';
import { fetchAssociationPortalAccessLogs } from '../api/admin.js';
import { CrudAlerts } from './crud/CrudAlerts.jsx';
import { AppLoading } from './crud/AppLoading.jsx';
import '../styles/association-member-consult.css';

const EVENT_LABELS = {
  login: 'Login',
  portal_view: 'Acesso ao painel',
};

function formatWhen(iso) {
  try {
    return new Date(iso).toLocaleString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

function shortenAgent(raw) {
  if (!raw) return '—';
  if (raw.length <= 56) return raw;
  return `${raw.slice(0, 56)}…`;
}

export function AssociationPortalAccessLogPanel({ associationId }) {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [offset, setOffset] = useState(0);
  const limit = 30;

  const load = useCallback(() => {
    if (!associationId) return;
    setLoading(true);
    setError('');
    fetchAssociationPortalAccessLogs(associationId, { limit, offset })
      .then((result) => {
        setRows(Array.isArray(result.rows) ? result.rows : []);
        setTotal(Number(result.total) || 0);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [associationId, offset]);

  useEffect(() => {
    load();
  }, [load]);

  const canPrev = offset > 0;
  const canNext = offset + limit < total;

  return (
    <section className="panel association-portal-access-log">
      <div className="panel-header">
        <h2>Log de acessos ao portal</h2>
        <span className="badge badge-muted">{total}</span>
      </div>
      <div className="panel-body">
        <p className="muted assoc-member-consult-lead">
          Registra logins e navegação apenas no app <strong>acaf-association</strong> (não conta entrada no console
          Movly). Datas em <strong>horário de Brasília</strong> (dd/mm/aaaa). Em desenvolvimento o IP costuma ser{' '}
          <code>127.0.0.1</code> (máquina local).
        </p>
        <CrudAlerts error={error} />
        {loading ? <AppLoading /> : null}
        {!loading && rows.length === 0 && !error ? (
          <div className="association-portal-access-log__empty" role="status">
            <p className="association-portal-access-log__empty-title">Nenhum acesso registrado ainda</p>
            <p className="association-portal-access-log__empty-hint">
              Quando alguém entrar no portal <strong>acaf-association</strong> ou navegar no painel, o registro
              aparece aqui.
            </p>
          </div>
        ) : null}
        {!loading && rows.length > 0 ? (
          <div className="assoc-member-consult-table-wrap table-wrap">
            <table className="data-table data-table--compact">
              <thead>
                <tr>
                  <th>Quando</th>
                  <th>Usuário</th>
                  <th>Tipo</th>
                  <th>Ação</th>
                  <th>IP</th>
                  <th>Dispositivo</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{formatWhen(row.createdAt)}</td>
                    <td>
                      <strong>{row.userName ?? '—'}</strong>
                      {row.userEmail ? (
                        <span className="muted" title={row.userEmail}>
                          <br />
                          {row.userEmail}
                        </span>
                      ) : null}
                    </td>
                    <td>{EVENT_LABELS[row.eventType] ?? row.eventType}</td>
                    <td>{row.eventLabel}</td>
                    <td>{row.ipAddress ?? '—'}</td>
                    <td title={row.userAgent ?? ''}>{shortenAgent(row.userAgent)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        <div className="association-portal-access-log__footer">
          {total > limit ? (
            <>
              <button
                type="button"
                className="btn-ghost btn-sm"
                disabled={!canPrev || loading}
                onClick={() => setOffset((o) => Math.max(0, o - limit))}
              >
                Anterior
              </button>
              <span className="muted association-portal-access-log__page-info">
                {offset + 1}–{Math.min(offset + limit, total)} de {total}
              </span>
              <button
                type="button"
                className="btn-ghost btn-sm"
                disabled={!canNext || loading}
                onClick={() => setOffset((o) => o + limit)}
              >
                Próxima
              </button>
            </>
          ) : null}
          <button type="button" className="btn-secondary btn-sm" disabled={loading} onClick={load}>
            Atualizar
          </button>
        </div>
      </div>
    </section>
  );
}