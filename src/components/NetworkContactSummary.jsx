import { formatPhoneForDisplay, whatsAppHref } from '../utils/whatsapp.js';
import { networkSocialFromNetwork } from '../utils/networkSocial.js';
import { partnerContactsFromNetwork } from '../utils/networkPartnerContacts.js';
import { FormReadonlyPanel, FormReadonlyRow } from './FormReadonlyPanel.jsx';

/** Leitura do contato operacional definido na rede (unidade não duplica). */
export function NetworkContactSummary({ network }) {
  if (!network) return null;

  const social = networkSocialFromNetwork(network);
  const name = network.partnerContactName?.trim();
  const email = network.partnerContactEmail?.trim();
  const phoneRaw = network.partnerContactPhone?.trim() || social.whatsapp?.trim();
  const phone = phoneRaw ? formatPhoneForDisplay(phoneRaw) : '';
  const waHref = whatsAppHref(phoneRaw);

  const extras = partnerContactsFromNetwork(network);
  const empty = !name && !email && !phone && !extras.length;

  const extrasBlock =
    extras.length > 0 ? (
      <ul className="form-readonly-contact-list">
        {extras.map((contact) => {
          const display = contact.phoneDisplay?.trim() || formatPhoneForDisplay(contact.phone);
          const waHref = whatsAppHref(contact.phone || contact.phoneDisplay);
          const label =
            [contact.name?.trim(), contact.role?.trim()].filter(Boolean).join(' · ') || 'Contato';
          return (
            <li key={contact.id} className="form-readonly-contact-list__item">
              <span className="form-readonly-contact-list__who">
                {label}
                {contact.visibleOnSite ? (
                  <span className="form-readonly-contact-list__badge" title="Visível no site na API">
                    site
                  </span>
                ) : null}
              </span>
              <span className="form-readonly-contact-list__phone">
                {waHref ? (
                  <a href={waHref} target="_blank" rel="noopener noreferrer">
                    {display || contact.phone}
                  </a>
                ) : (
                  display || contact.phone
                )}
              </span>
            </li>
          );
        })}
      </ul>
    ) : null;

  return (
    <FormReadonlyPanel
      label="Contato da rede"
      hint="Cadastro da rede (não repete por unidade)."
      empty={empty}
      emptyMessage={
        <>
          Nenhum contato cadastrado na rede ainda. Volte à tela da rede e preencha em <strong>Contato da rede</strong>.
        </>
      }
    >
      {name ? <FormReadonlyRow term="Responsável">{name}</FormReadonlyRow> : null}
      {email ? (
        <FormReadonlyRow term="E-mail">
          <a href={`mailto:${email}`}>{email}</a>
        </FormReadonlyRow>
      ) : null}
      {phone ? (
        <FormReadonlyRow term="WhatsApp / celular">
          {waHref ? (
            <a href={waHref} target="_blank" rel="noopener noreferrer">
              {phone}
            </a>
          ) : (
            phone
          )}
        </FormReadonlyRow>
      ) : null}
      {extras.length > 0 && (name || email || phone) ? (
        <p className="form-readonly-panel__subheading muted">Outros contatos da rede</p>
      ) : null}
      {extrasBlock}
    </FormReadonlyPanel>
  );
}