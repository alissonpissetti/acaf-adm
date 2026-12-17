import { Copy, ExternalLink, Search, Stethoscope, Building2, Users } from 'lucide-react';
import { CrudPagination } from '../crud/CrudListToolbar.jsx';
import { formatDateBr, initialsOf, inviteLinkStatus } from '../../utils/networkDetailFormat.js';

/** Chip (pill) com contraste AA. tone: success | warning | muted | vertical. */
export function NdChip({ tone = 'muted', dot = true, title, children }) {
  const cls = ['nd-chip', `nd-chip--${tone}`, dot ? '' : 'nd-chip--nodot'].filter(Boolean).join(' ');
  return (
    <span className={cls} title={title}>
      {children}
    </span>
  );
}

/** Cabeçalho de identidade da rede/clínica (consulta e edição). */
export function NetworkDetailHeader({
  name,
  logoUrl,
  isHealth,
  hasPartnerAccess,
  stats = [],
  onBack,
  onEdit,
  /** 'view' | 'edit' */
  mode = 'view',
  /** Edição: volta para a visualização (botão "Visualizar"). */
  onView,
  /** Edição: id do <form> que o botão "Salvar alterações" envia. */
  formId,
  busy = false,
}) {
  const isEdit = mode === 'edit';
  return (
    <section className="nd-hero" aria-labelledby="nd-title">
      <div className="nd-hero-top">
        <nav className="breadcrumbs nd-breadcrumbs" aria-label="Navegação">
          <span className="breadcrumb-item">
            {onBack ? (
              <button type="button" className="breadcrumb-link" onClick={onBack}>
                Parceiros
              </button>
            ) : (
              <span>Parceiros</span>
            )}
            <span className="breadcrumb-sep" aria-hidden="true">
              /
            </span>
          </span>
          <span className="breadcrumb-current" aria-current="page">
            {name}
          </span>
        </nav>
        <NdChip tone="muted" dot={false}>
          {isEdit ? 'Editando' : 'Somente leitura'}
        </NdChip>
      </div>
      <div className="nd-hero-main">
        <div className="nd-logo" aria-hidden={logoUrl ? undefined : 'true'}>
          {logoUrl ? <img src={logoUrl} alt={`Logo de ${name}`} /> : initialsOf(name)}
        </div>
        <div className="nd-id">
          <span className="nd-eyebrow">{isHealth ? 'Clínica parceira' : 'Rede parceira'}</span>
          <h1 id="nd-title" className="nd-title">
            {name}
          </h1>
          <div className="nd-chips">
            <NdChip tone="vertical" dot={false}>
              {isHealth ? 'Saúde' : 'Wellness'}
            </NdChip>
            <NdChip tone={hasPartnerAccess ? 'success' : 'warning'}>
              {hasPartnerAccess ? 'Portal ativo' : 'Portal pendente'}
            </NdChip>
          </div>
        </div>
        <div className={isEdit ? 'nd-actions nd-actions--edit' : 'nd-actions'}>
          {isEdit ? (
            <>
              <button type="submit" form={formId} className="btn-primary" disabled={busy}>
                {busy ? 'Salvando…' : 'Salvar alterações'}
              </button>
              {onView ? (
                <button type="button" className="btn-ghost" onClick={onView} disabled={busy}>
                  Visualizar
                </button>
              ) : null}
            </>
          ) : onEdit ? (
            <button type="button" className="btn-primary" onClick={onEdit}>
              Editar
            </button>
          ) : null}
          {onBack ? (
            <button type="button" className="btn-ghost" onClick={onBack} disabled={busy}>
              Voltar para lista
            </button>
          ) : null}
        </div>
      </div>
      {stats.length ? (
        <dl className="nd-stats">
          {stats.map((stat) => (
            <div className="nd-stat" key={stat.label}>
              <dt>{stat.label}</dt>
              <dd title={typeof stat.value === 'string' ? stat.value : undefined}>{stat.value ?? '—'}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}

/** Faixa do link de convite: status, URL, validade, Copiar e Abrir. */
export function NdInviteLink({ linkMeta, onCopy }) {
  const status = inviteLinkStatus(linkMeta);
  if (!status) return null;
  const expires = formatDateBr(linkMeta.expiresAt, { withTime: true });
  return (
    <div className="nd-link">
      <NdChip tone={status.tone}>{status.label}</NdChip>
      <code className="nd-link-url" title={linkMeta.inviteUrl}>
        {linkMeta.inviteUrl}
      </code>
      {expires ? <span className="nd-link-exp">até {expires}</span> : null}
      <span className="nd-link-actions">
        <button type="button" className="btn-ghost btn-sm" onClick={() => void onCopy?.()}>
          <Copy size={14} aria-hidden="true" /> Copiar
        </button>
        <a className="btn-ghost btn-sm" href={linkMeta.inviteUrl} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={14} aria-hidden="true" /> Abrir
        </a>
      </span>
    </div>
  );
}

function ClinicManagersPeople({ managers, loading, error, onRemove, removingUserId, locked }) {
  if (loading) {
    return <p className="nd-empty-inline">Carregando gestores…</p>;
  }
  if (error) {
    return (
      <p className="nd-empty-inline nd-empty-inline--error" role="alert">
        {error}
      </p>
    );
  }
  if (!managers.length) {
    return (
      <p className="nd-empty-inline">
        Nenhum gestor vinculado ainda. Gere um link de acesso e envie ao responsável da clínica.
      </p>
    );
  }
  return (
    <ul className="nd-people" aria-label="Gestores vinculados à clínica">
      {managers.map((manager) => {
        const linkedAt = formatDateBr(manager.linkedAt);
        const linkedAtFull = formatDateBr(manager.linkedAt, { withTime: true });
        const name = manager.name || 'Usuário sem nome';
        return (
          <li
            key={manager.id ?? manager.userId}
            className={onRemove ? 'nd-person nd-person--removable' : 'nd-person'}
          >
            <span className="nd-avatar" aria-hidden="true">
              {initialsOf(name)}
            </span>
            <span className="nd-person-id">
              <span className="nd-person-name">{name}</span>
              <span className="nd-person-mail">{manager.email || 'Sem e-mail'}</span>
            </span>
            <NdChip tone={manager.active ? 'success' : 'muted'}>{manager.active ? 'Ativo' : 'Inativo'}</NdChip>
            {linkedAt ? (
              <span className="nd-person-date" title={linkedAtFull}>
                Vinculado em {linkedAt}
              </span>
            ) : (
              <span className="nd-person-date" />
            )}
            {onRemove ? (
              <button
                type="button"
                className="btn-ghost btn-sm btn-danger"
                disabled={locked || Boolean(removingUserId)}
                aria-label={`Remover vínculo de ${name}`}
                onClick={() => void onRemove(manager)}
              >
                {removingUserId && removingUserId === manager.userId ? 'Removendo…' : 'Remover vínculo'}
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Card "Portal parceiro" (modo consulta) — Saúde: gestores + link; Wellness: onboarding + equipe. */
export function PartnerPortalSection({
  isHealth,
  hasPartnerAccess,
  partnerUserCount = 0,
  inviteSentToday,
  locked,
  feedback,
  onCopy,
  // Saúde
  managers = [],
  managersLoading,
  managersError,
  clinicManagerLink,
  clinicManagerLinkBusy,
  onGenerateManagerLink,
  onRemoveManager,
  removingManagerUserId,
  // Wellness
  onboardingLink,
  teamLink,
  onboardingLinkBusy,
  teamLinkBusy,
  emailBusy,
  onGenerateLink,
  onSendEmail,
  unitsCount = 0,
  unitsLoading,
}) {
  const managerCountLabel = managers.length === 1 ? '1 gestor' : `${managers.length} gestores`;
  const managerStatus = inviteLinkStatus(clinicManagerLink);
  const managerLinkActive = managerStatus?.label === 'Ativo';

  return (
    <section className="nd-card" aria-labelledby="nd-portal-title">
      <div className="nd-card-head">
        <h2 id="nd-portal-title" className="nd-card-title">
          Portal parceiro
          {isHealth && !managersLoading ? <span className="nd-count">{managerCountLabel}</span> : null}
        </h2>
        <div className="nd-card-tools nd-card-tools--chips">
          <NdChip tone={hasPartnerAccess ? 'success' : 'warning'}>{hasPartnerAccess ? 'Ativo' : 'Pendente'}</NdChip>
          {!isHealth ? (
            <NdChip tone="muted" dot={false} title="Até 1 envio automático por dia; reenvio pede confirmação.">
              {inviteSentToday ? 'E-mail já enviado hoje' : 'E-mail ainda não enviado hoje'}
            </NdChip>
          ) : null}
        </div>
      </div>
      <div className="nd-card-body">
        {feedback ? (
          <p
            className={`nd-feedback nd-feedback--${feedback.kind}`}
            role="status"
            aria-live="polite"
          >
            {feedback.text}
          </p>
        ) : null}

        {isHealth ? (
          <>
            <div className="nd-portal-row">
              <div>
                <h3 className="nd-row-title">Gestores da clínica</h3>
                <p className="nd-row-sub">Acesso ao portal para gerenciar equipe, profissionais e agenda.</p>
              </div>
              <button
                type="button"
                className={`${managerLinkActive ? 'btn-ghost' : 'btn-primary'} btn-sm`}
                disabled={locked}
                onClick={() => void onGenerateManagerLink?.()}
              >
                {clinicManagerLinkBusy
                  ? 'Gerando…'
                  : clinicManagerLink?.inviteUrl
                    ? 'Gerar novo link'
                    : 'Gerar link de acesso'}
              </button>
            </div>
            {clinicManagerLink?.inviteUrl ? (
              <NdInviteLink linkMeta={clinicManagerLink} onCopy={() => onCopy?.(clinicManagerLink.inviteUrl)} />
            ) : null}
            <ClinicManagersPeople
              managers={managers}
              loading={managersLoading}
              error={managersError}
              onRemove={onRemoveManager}
              removingUserId={removingManagerUserId}
              locked={locked}
            />
          </>
        ) : (
          <div className="nd-invite-list">
            <div className="nd-invite">
              <div>
                <h3 className="nd-row-title">
                  Onboarding
                  {hasPartnerAccess ? (
                    <NdChip tone="muted" dot={false}>
                      Concluído
                    </NdChip>
                  ) : null}
                </h3>
                <p className="nd-row-sub">Primeiro acesso da rede · link válido por 14 dias.</p>
              </div>
              <div className="nd-invite-actions">
                <button
                  type="button"
                  className={`${hasPartnerAccess ? 'btn-ghost' : 'btn-primary'} btn-sm`}
                  disabled={locked}
                  onClick={() => void onGenerateLink?.('onboarding')}
                >
                  {onboardingLinkBusy ? 'Gerando…' : onboardingLink?.inviteUrl ? 'Exibir link' : 'Gerar link'}
                </button>
                {!hasPartnerAccess ? (
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    disabled={locked}
                    onClick={() => void onSendEmail?.()}
                  >
                    {emailBusy ? 'Enviando…' : inviteSentToday ? 'Reenviar boas-vindas' : 'Enviar boas-vindas'}
                  </button>
                ) : null}
              </div>
              {onboardingLink?.inviteUrl ? (
                <NdInviteLink linkMeta={onboardingLink} onCopy={() => onCopy?.(onboardingLink.inviteUrl)} />
              ) : null}
            </div>

            <div className="nd-invite">
              <div>
                <h3 className="nd-row-title">
                  Equipe
                  {hasPartnerAccess && partnerUserCount > 0 ? (
                    <NdChip tone="muted" dot={false}>
                      {partnerUserCount === 1 ? '1 acesso' : `${partnerUserCount} acessos`}
                    </NdChip>
                  ) : null}
                </h3>
                <p className="nd-row-sub">Convite para novos membros, sem repetir o cadastro inicial.</p>
              </div>
              <div className="nd-invite-actions">
                <button
                  type="button"
                  className={`${hasPartnerAccess ? 'btn-primary' : 'btn-ghost'} btn-sm`}
                  disabled={locked}
                  onClick={() => void onGenerateLink?.('team')}
                >
                  {teamLinkBusy ? 'Gerando…' : teamLink?.inviteUrl ? 'Exibir link' : 'Gerar link'}
                </button>
                {hasPartnerAccess ? (
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    disabled={locked}
                    onClick={() => void onSendEmail?.()}
                  >
                    {emailBusy ? 'Enviando…' : inviteSentToday ? 'Reenviar por e-mail' : 'Enviar por e-mail'}
                  </button>
                ) : null}
              </div>
              {teamLink?.inviteUrl ? (
                <NdInviteLink linkMeta={teamLink} onCopy={() => onCopy?.(teamLink.inviteUrl)} />
              ) : null}
            </div>

            {unitsLoading ? (
              <p className="nd-empty-inline">Carregando unidades… os convites ficam disponíveis em seguida.</p>
            ) : unitsCount === 0 ? (
              <p className="nd-empty-inline">Cadastre ao menos uma unidade para liberar os convites.</p>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}

/** Busca em pill no cabeçalho da seção. */
export function NdSearchField({ value, onChange, placeholder }) {
  return (
    <label className="nd-search">
      <Search size={15} aria-hidden="true" />
      <input
        type="search"
        value={value ?? ''}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
    </label>
  );
}

export function NdSortSelect({ options = [], sortKey, sortDirection, onChange }) {
  if (options.length < 2 || !onChange) return null;
  return (
    <select
      className="nd-sort"
      value={`${sortKey}:${sortDirection}`}
      aria-label="Ordenar listagem"
      onChange={(e) => {
        const [key, direction] = e.target.value.split(':');
        onChange(key, direction);
      }}
    >
      {options.map((option) => (
        <option key={`${option.key}:${option.direction}`} value={`${option.key}:${option.direction}`}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/** Contador em pill ao lado do título: "3" ou, com busca, "1 de 3". */
export function NdCount({ total, filtered, query, nounSingular, nounPlural }) {
  const searching = Boolean(String(query ?? '').trim());
  const noun = total === 1 ? nounSingular : nounPlural;
  const text = searching ? `${filtered} de ${total}` : String(total);
  const aria = searching ? `${filtered} de ${total} ${nounPlural}` : `${total} ${noun}`;
  return (
    <span className="nd-count" aria-label={aria}>
      {text}
    </span>
  );
}

const EMPTY_ICONS = { health: Stethoscope, units: Building2, people: Users };

export function NdEmptyState({ icon = 'units', title, text, action }) {
  const Icon = EMPTY_ICONS[icon] ?? Building2;
  return (
    <div className="nd-empty">
      <span className="nd-empty-ico" aria-hidden="true">
        <Icon size={20} />
      </span>
      <h3>{title}</h3>
      {text ? <p>{text}</p> : null}
      {action ?? null}
    </div>
  );
}

/** Rodapé da lista: contagem + paginação só quando há mais de uma página. */
export function NdListFoot({ label, page, pageSize, totalItems, totalPages, onPageChange }) {
  const paginate = totalItems > pageSize;
  return (
    <div className="nd-foot">
      <span>{label}</span>
      {paginate ? (
        <CrudPagination
          page={page}
          pageSize={pageSize}
          totalItems={totalItems}
          totalPages={totalPages}
          onPageChange={onPageChange}
        />
      ) : null}
    </div>
  );
}

function ddValue(value) {
  const text = typeof value === 'string' ? value.trim() : value;
  return text ? text : '—';
}

const SOCIAL_LABELS = [
  ['website', 'Site'],
  ['instagram', 'Instagram'],
  ['facebook', 'Facebook'],
  ['tiktok', 'TikTok'],
  ['youtube', 'YouTube'],
  ['linkedin', 'LinkedIn'],
];

function socialHref(key, raw) {
  const value = String(raw ?? '').trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (key === 'instagram' && value.startsWith('@')) return `https://instagram.com/${value.slice(1)}`;
  if (key === 'tiktok' && value.startsWith('@')) return `https://tiktok.com/${value}`;
  if (/^[\w.-]+\.[a-z]{2,}/i.test(value)) return `https://${value}`;
  return null;
}

/**
 * Dados cadastrais em modo consulta: <details> fechado por padrão, lista de definição somente
 * leitura (sem inputs desabilitados nem textos de ajuda de edição).
 */
export function NetworkReadonlyDetails({
  title,
  name,
  isHealth,
  commercialOwnerName,
  contactName,
  contactEmail,
  contactPhone,
  partnerContacts = [],
  social = {},
  fees = [],
  summaryFee,
}) {
  const filledSocial = SOCIAL_LABELS.filter(([key]) => String(social?.[key] ?? '').trim());
  const summary = ['Contato', 'Presença online', summaryFee].filter(Boolean).join(' · ');
  return (
    <details className="nd-card nd-details">
      <summary>
        <span className="nd-card-title">{title}</span>
        <span className="nd-summary-meta">{summary}</span>
        <span className="nd-caret" aria-hidden="true">
          <span className="nd-caret-show">Mostrar ▾</span>
          <span className="nd-caret-hide">Ocultar ▴</span>
        </span>
      </summary>
      <div className="nd-card-body">
        <dl className="nd-dl">
          <div className="nd-subhead nd-subhead--first">Identidade</div>
          <div>
            <dt>{isHealth ? 'Nome da clínica' : 'Nome comercial'}</dt>
            <dd>{ddValue(name)}</dd>
          </div>
          <div>
            <dt>Vertical</dt>
            <dd>
              <NdChip tone="vertical" dot={false}>
                {isHealth ? 'Saúde' : 'Wellness'}
              </NdChip>
            </dd>
          </div>
          <div>
            <dt>Responsável comercial</dt>
            <dd>{ddValue(commercialOwnerName)}</dd>
          </div>

          <div className="nd-subhead">Contato</div>
          <div>
            <dt>Contato principal</dt>
            <dd>{ddValue(contactName)}</dd>
          </div>
          <div>
            <dt>E-mail</dt>
            <dd>{contactEmail ? <a href={`mailto:${contactEmail}`}>{contactEmail}</a> : '—'}</dd>
          </div>
          <div>
            <dt>Celular / WhatsApp</dt>
            <dd>{ddValue(contactPhone)}</dd>
          </div>
          {partnerContacts.length ? (
            <div className="nd-dl-full">
              <dt>Outros contatos</dt>
              <dd>
                <ul className="nd-dl-list">
                  {partnerContacts.map((c) => (
                    <li key={c.id}>
                      <strong>{c.name || 'Sem nome'}</strong>
                      {c.role ? ` · ${c.role}` : ''}
                      {c.phoneDisplay || c.phone ? ` · ${c.phoneDisplay || c.phone}` : ''}
                      {c.visibleOnSite ? (
                        <>
                          {' '}
                          <NdChip tone="muted" dot={false}>
                            Visível no site
                          </NdChip>
                        </>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          ) : null}

          <div className="nd-subhead">Presença online</div>
          {filledSocial.length ? (
            filledSocial.map(([key, label]) => {
              const href = socialHref(key, social[key]);
              return (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>
                    {href ? (
                      <a href={href} target="_blank" rel="noopener noreferrer">
                        {social[key]}
                      </a>
                    ) : (
                      social[key]
                    )}
                  </dd>
                </div>
              );
            })
          ) : (
            <div className="nd-dl-full">
              <dd className="nd-dl-muted">Nenhum link cadastrado.</dd>
            </div>
          )}

          <div className="nd-subhead">Taxa da plataforma</div>
          {fees.map((fee) => (
            <div key={fee.label}>
              <dt>{fee.label}</dt>
              <dd className="nd-dl-fee">
                <span>{fee.value}</span>
                <NdChip tone={fee.fixed ? 'success' : 'muted'} dot={false}>
                  {fee.fixed ? (isHealth ? 'Fixado na clínica' : 'Fixado na rede') : 'Padrão global'}
                </NdChip>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </details>
  );
}
