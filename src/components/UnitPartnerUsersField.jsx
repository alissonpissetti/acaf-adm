import { useEffect, useRef, useState } from 'react';
import { appConfirm } from './confirm/appConfirm.js';
import { SuccessFlashEffect } from './flash/FlashMessageProvider.jsx';
import { NdChip, NdEmptyState } from './networks/NetworkDetailParts.jsx';
import { initialsOf } from '../utils/networkDetailFormat.js';
import {
  addUnitPartnerUser,
  getUnitPartnerUsers,
  removeUnitPartnerUser,
  searchPlatformUsers,
} from '../api/admin.js';

function rolesLabel(user) {
  if (user.roleLabels?.length) return user.roleLabels.join(' · ');
  if (user.roles?.includes('admin')) return 'Console admin';
  if (user.roles?.includes('member')) return 'Cliente';
  return 'Usuário';
}

export function UnitPartnerUsersField({
  unitId,
  disabled = false,
  embedded = false,
  /** Layout do padrão nd-* (listas com divisórias, sem caixas aninhadas). */
  layout,
  /** Avisa a tela quando a lista de pessoas com acesso muda (resumo do cabeçalho). */
  onUsersChange,
}) {
  const [users, setUsers] = useState([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searchBusy, setSearchBusy] = useState(false);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [searchError, setSearchError] = useState('');
  const [message, setMessage] = useState('');
  const searchTimer = useRef(null);
  const linkedIds = useRef(new Set());

  const loadUsers = () => {
    getUnitPartnerUsers(unitId)
      .then((rows) => {
        setUsers(rows);
        onUsersChange?.(rows);
        linkedIds.current = new Set(rows.map((user) => user.id));
      })
      .catch((err) => setError(err.message));
  };

  useEffect(() => {
    loadUsers();
  }, [unitId]);

  useEffect(() => {
    window.clearTimeout(searchTimer.current);
    const trimmed = query.trim();

    if (trimmed.length < 2) {
      setResults([]);
      setSearched(false);
      setSearchError('');
      return;
    }

    searchTimer.current = window.setTimeout(async () => {
      setSearchBusy(true);
      setSearchError('');
      try {
        const found = await searchPlatformUsers(trimmed);
        const linkedEmails = new Set(users.map((user) => user.email.toLowerCase()));
        setResults(
          found.filter(
            (user) =>
              !linkedIds.current.has(user.id) &&
              !linkedEmails.has(user.email.toLowerCase()),
          ),
        );
        setSearched(true);
      } catch (err) {
        setSearchError(err.message);
        setResults([]);
        setSearched(true);
      } finally {
        setSearchBusy(false);
      }
    }, 300);

    return () => window.clearTimeout(searchTimer.current);
  }, [query, users]);

  const linkUser = async (user) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await addUnitPartnerUser(unitId, { userId: user.id });
      setMessage('Usuário vinculado ao acesso da unidade.');
      setQuery('');
      setResults([]);
      setSearched(false);
      loadUsers();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const unlinkUser = async (user) => {
    const confirmed = await appConfirm({
      title: 'Remover acesso',
      message: 'Remover o acesso deste usuário à unidade?',
      confirmLabel: 'Remover',
      cancelLabel: 'Cancelar',
      tone: 'danger',
    });
    if (!confirmed) return;

    setBusy(true);
    setError('');
    setMessage('');
    try {
      await removeUnitPartnerUser(unitId, user.id);
      setMessage('Acesso removido.');
      loadUsers();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (layout === 'nd') {
    const personMeta = (user) =>
      [user.email, user.cpf, rolesLabel(user)].filter(Boolean).join(' · ');
    return (
      <div
        className="partner-users-field nd-partner-users"
        onKeyDown={(ev) => {
          if (ev.key === 'Enter') ev.preventDefault();
        }}
      >
        <p className="nd-row-sub nd-partner-users-help">Pessoas que acessam esta unidade no portal do parceiro.</p>

        <div className="nd-partner-users-search">
          <label>
            <span>Buscar usuário</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nome, e-mail ou CPF"
              disabled={disabled || busy}
              autoComplete="off"
              aria-describedby="unit-partner-search-hint"
            />
          </label>
          <small id="unit-partner-search-hint" className="nd-field-hint" aria-live="polite">
            {searchBusy
              ? 'Buscando…'
              : query.trim().length > 0 && query.trim().length < 2
                ? 'Digite ao menos 2 caracteres para buscar.'
                : 'Qualquer pessoa cadastrada na plataforma: clientes, admins ou equipe.'}
          </small>
          {searchError ? (
            <p className="nd-field-error" role="alert">
              {searchError}
            </p>
          ) : null}
          {!searchBusy && searched && !searchError && results.length === 0 ? (
            <p className="nd-empty-inline">Nenhum usuário encontrado.</p>
          ) : null}
          {results.length ? (
            <ul className="nd-people nd-people--results" aria-label="Resultados da busca">
              {results.map((user) => (
                <li key={user.id} className="nd-person nd-person--action">
                  <span className="nd-avatar" aria-hidden="true">
                    {initialsOf(user.name)}
                  </span>
                  <span className="nd-person-id">
                    <span className="nd-person-name">{user.name}</span>
                    <span className="nd-person-mail">{personMeta(user)}</span>
                  </span>
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={() => linkUser(user)}
                    disabled={disabled || busy}
                  >
                    Adicionar
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="nd-partner-users-linked">
          <h3 className="nd-sub-title">
            Com acesso
            <span className="nd-count">{users.length === 1 ? '1 pessoa' : users.length + ' pessoas'}</span>
          </h3>
          {users.length ? (
            <ul className="nd-people" aria-label="Pessoas com acesso à unidade">
              {users.map((user) => (
                <li key={user.id} className="nd-person nd-person--action">
                  <span className="nd-avatar" aria-hidden="true">
                    {initialsOf(user.name)}
                  </span>
                  <span className="nd-person-id">
                    <span className="nd-person-name">
                      {user.name}
                      {user.active === false ? (
                        <>
                          {' '}
                          <NdChip tone="muted">Inativo</NdChip>
                        </>
                      ) : null}
                    </span>
                    <span className="nd-person-mail">{personMeta(user)}</span>
                  </span>
                  <button
                    type="button"
                    className="btn-ghost btn-sm btn-danger"
                    onClick={() => unlinkUser(user)}
                    disabled={disabled || busy}
                  >
                    Remover
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <NdEmptyState
              icon="people"
              title="Ninguém com acesso ainda"
              text="Busque um usuário acima para liberar o portal desta unidade."
            />
          )}
        </div>

        <SuccessFlashEffect message={message} />
        {error ? (
          <p className="nd-field-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={`partner-users-field ${embedded ? 'partner-users-field-embedded' : ''} field-span-full`}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter') ev.preventDefault();
      }}
    >
      {!embedded ? (
        <div>
          <span className="field-label">Acesso ao portal parceiro</span>
          <p className="muted partner-users-help">
            Vincule qualquer pessoa cadastrada na plataforma (clientes, admins ou equipe) para
            acessar esta unidade no portal do parceiro.
          </p>
        </div>
      ) : (
        <p className="muted partner-users-help">
          Vincule qualquer pessoa cadastrada na plataforma (clientes, admins ou equipe) para acessar
          esta unidade no portal do parceiro.
        </p>
      )}

      <div className="partner-users-search">
        <label>
          <span>Buscar usuário</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nome, e-mail ou CPF"
            disabled={disabled || busy}
            autoComplete="off"
          />
        </label>
        {query.trim().length > 0 && query.trim().length < 2 ? (
          <small className="muted">Digite ao menos 2 caracteres para buscar.</small>
        ) : null}
        {searchBusy ? <small className="muted">Buscando…</small> : null}
        {searchError ? <p className="error-text partner-users-search-error">{searchError}</p> : null}
        {!searchBusy && searched && !searchError && results.length === 0 ? (
          <p className="muted partner-users-empty">Nenhum usuário encontrado.</p>
        ) : null}
        {results.length ? (
          <ul className="partner-users-results">
            {results.map((user) => (
              <li key={user.id}>
                <div>
                  <strong>{user.name}</strong>
                  <span className="muted">
                    {user.email}
                    {user.cpf ? ` · ${user.cpf}` : ''}
                    {` · ${rolesLabel(user)}`}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-ghost btn-sm"
                  onClick={() => linkUser(user)}
                  disabled={disabled || busy}
                >
                  Adicionar
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {users.length ? (
        <ul className="partner-users-list">
          {users.map((user) => (
            <li key={user.id}>
              <div>
                <strong>{user.name}</strong>
                <span className="muted">
                  {user.email}
                  {user.cpf ? ` · ${user.cpf}` : ''}
                  {` · ${rolesLabel(user)}`}
                  {user.active === false ? (
                    <>
                      {' '}
                      <span className="badge badge-muted partner-users-inactive-badge">Inativo</span>
                    </>
                  ) : null}
                </span>
              </div>
              <button
                type="button"
                className="btn-ghost btn-sm btn-danger"
                onClick={() => unlinkUser(user)}
                disabled={disabled || busy}
              >
                Remover
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Nenhum usuário com acesso a esta unidade.</p>
      )}

      <SuccessFlashEffect message={message} />
      {error ? <p className="error-text">{error}</p> : null}
    </div>
  );
}
