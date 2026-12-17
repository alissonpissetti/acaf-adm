import { useCallback, useEffect, useState } from 'react';
import { getUnitPrimaryMembers } from '../api/admin.js';
import { formatCpfDisplay, normalizeCpf } from '../utils/person.js';
import { initialsOf } from '../utils/networkDetailFormat.js';
import { NdChip } from './networks/NetworkDetailParts.jsx';

function formatLinkedAt(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function formatCpfCell(cpf) {
  if (!cpf?.trim()) return '—';
  const digits = normalizeCpf(cpf);
  if (digits.length === 11) return formatCpfDisplay(digits);
  return cpf;
}

function planLabel(row) {
  if (row.movlyPlanName) return row.movlyPlanName;
  if (row.movlyPlanId) return row.movlyPlanId;
  return '—';
}

export function UnitPrimaryMembersField({ unitId }) {
  const [clients, setClients] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    getUnitPrimaryMembers(unitId)
      .then((data) => {
        setClients(data.clients ?? []);
        setTotal(data.total ?? data.clients?.length ?? 0);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [unitId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return <p className="nd-empty-inline">Carregando clientes…</p>;
  }

  return (
    <div className="unit-primary-members-field nd-unit-list">
      <p className="nd-row-sub nd-unit-list-help">
        Clientes com esta unidade como <strong>academia principal</strong> no app Movly (somente leitura).
        {total > 0 ? ' ' + total + ' cliente' + (total === 1 ? '' : 's') + '.' : ''}
      </p>

      {clients.length === 0 ? (
        <p className="nd-empty-inline">Nenhum cliente com esta unidade como academia principal.</p>
      ) : (
        <div className="nd-table-wrap">
          <table className="nd-table">
            <thead>
              <tr>
                <th scope="col">Cliente</th>
                <th scope="col">CPF</th>
                <th scope="col">Plano Movly</th>
                <th scope="col">Vínculo</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {clients.map((row) => (
                <tr key={row.holderKey}>
                  <td className="nd-td-main">
                    <span className="nd-entity">
                      <span className="nd-avatar" aria-hidden="true">
                        {initialsOf(row.name)}
                      </span>
                      <span>
                        <span className="nd-entity-name">{row.name}</span>
                        <span className="nd-entity-sub">{row.email?.trim() || 'Sem e-mail'}</span>
                      </span>
                    </span>
                  </td>
                  <td data-label="CPF" className="mono">
                    {formatCpfCell(row.cpf)}
                  </td>
                  <td data-label="Plano Movly">{planLabel(row)}</td>
                  <td data-label="Vínculo">{formatLinkedAt(row.linkedAt)}</td>
                  <td data-label="Status">
                    <NdChip tone={row.active ? 'success' : 'muted'}>{row.active ? 'Ativo' : 'Inativo'}</NdChip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {error ? (
        <p className="nd-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
