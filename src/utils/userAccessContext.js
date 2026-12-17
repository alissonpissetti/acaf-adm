import { useCallback, useEffect, useState } from 'react';
import { fetchUserAccessContext } from '../api/users.js';

export const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

/** Carrega os vínculos reais do usuário (papéis, permissões, empresas, parceiros e associação). */
export function useUserAccessContext(userId) {
  const [ctx, setCtx] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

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
          setError(err.message || 'Não foi possível carregar os vínculos.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { ctx, loading, error, reload };
}

/** Resumo de vínculos para o cabeçalho: "2 redes · 1 empresa", "Nenhum" ou "—" enquanto carrega. */
export function summarizeUserLinks(ctx, { loading = false } = {}) {
  if (loading || !ctx) return '—';
  const parts = [];
  const networks = ctx.partnerNetworks?.length ?? 0;
  const companies = ctx.companies?.length ?? 0;
  if (networks) parts.push(plural(networks, 'rede', 'redes'));
  if (companies) parts.push(plural(companies, 'empresa', 'empresas'));
  if (ctx.association) parts.push('1 associação');
  return parts.length ? parts.join(' · ') : 'Nenhum';
}
