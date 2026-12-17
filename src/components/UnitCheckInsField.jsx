import { useCallback, useEffect, useState } from 'react';
import { appConfirm } from './confirm/appConfirm.js';
import { SuccessFlashEffect } from './flash/FlashMessageProvider.jsx';
import { cancelUnitCheckIn, getUnitCheckIns } from '../api/admin.js';
import { NdChip } from './networks/NetworkDetailParts.jsx';

function formatCheckInTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function typeLabel(type) {
  if (type === 'connect_member') return 'Plano';
  if (type === 'daily_pass') return 'Diária';
  return type;
}

export function UnitCheckInsField({ unitId, disabled }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    getUnitCheckIns(unitId, { todayOnly: true })
      .then((data) => setEntries(data.entries ?? []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [unitId]);

  useEffect(() => {
    load();
  }, [load]);

  const onCancel = async (entryId) => {
    const confirmed = await appConfirm({
      title: 'Cancelar check-in',
      message: 'Cancelar este check-in? O aluno poderá fazer check-in novamente hoje.',
      confirmLabel: 'Cancelar check-in',
      cancelLabel: 'Voltar',
      tone: 'danger',
    });
    if (!confirmed) return;
    setBusyId(entryId);
    setMessage('');
    setError('');
    try {
      await cancelUnitCheckIn(unitId, entryId);
      setMessage('Check-in removido.');
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return <p className="nd-empty-inline">Carregando check-ins de hoje…</p>;
  }

  return (
    <div className="unit-checkins-field nd-unit-list">
      <p className="nd-row-sub nd-unit-list-help">
        Check-ins registrados hoje nesta unidade. Cancelar libera um novo check-in no app.
      </p>

      {entries.length === 0 ? (
        <p className="nd-empty-inline">Nenhum check-in hoje nesta unidade.</p>
      ) : (
        <div className="nd-table-wrap">
          <table className="nd-table">
            <thead>
              <tr>
                <th scope="col">Aluno</th>
                <th scope="col">Horário</th>
                <th scope="col">Tipo</th>
                <th scope="col">Código</th>
                <th scope="col" className="nd-td-actions">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {entries.map((row) => (
                <tr key={row.id}>
                  <td className="nd-td-main">
                    <span className="nd-entity-name">{row.holderName || '—'}</span>
                  </td>
                  <td data-label="Horário">{formatCheckInTime(row.validatedAt)}</td>
                  <td data-label="Tipo">
                    <NdChip tone="muted" dot={false}>
                      {typeLabel(row.type)}
                    </NdChip>
                  </td>
                  <td data-label="Código" className="mono">
                    {row.code}
                  </td>
                  <td className="nd-td-actions">
                    <button
                      type="button"
                      className="btn-ghost btn-sm btn-danger unit-checkin-cancel"
                      disabled={disabled || busyId === row.id}
                      onClick={() => onCancel(row.id)}
                    >
                      {busyId === row.id ? 'Cancelando…' : 'Cancelar check-in'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <SuccessFlashEffect message={message} />
      {error ? (
        <p className="nd-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
