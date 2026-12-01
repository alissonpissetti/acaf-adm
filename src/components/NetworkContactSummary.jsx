import { formatMobilePhoneDisplay } from '../utils/person.js';
import { networkSocialFromNetwork } from '../utils/networkSocial.js';

/** Leitura do contato operacional definido na rede (unidade não duplica). */
export function NetworkContactSummary({ network }) {
  if (!network) return null;

  const social = networkSocialFromNetwork(network);
  const name = network.partnerContactName?.trim();
  const email = network.partnerContactEmail?.trim();
  const phoneRaw = network.partnerContactPhone?.trim() || social.whatsapp?.trim();
  const phone = phoneRaw ? formatMobilePhoneDisplay(phoneRaw) : '';
  const phoneDigits = phoneRaw?.replace(/\D/g, '') ?? '';
  const waHref =
    phoneDigits.length >= 10
      ? `https://wa.me/55${phoneDigits.length <= 11 ? phoneDigits : phoneDigits.slice(-11)}`
      : null;

  const empty = !name && !email && !phone;

  return (
    <div className="network-contact-summary field-span-2">
      <span className="field-label-block">Contato da rede</span>
      <p className="muted unit-tab-help">
        Responsável, e-mail e WhatsApp ficam no cadastro da <strong>rede</strong>, não por unidade.
      </p>
      {empty ? (
        <p className="network-contact-summary__empty muted">
          Nenhum contato cadastrado na rede ainda. Volte à tela da rede e preencha em{' '}
          <strong>Contato da rede</strong>.
        </p>
      ) : (
        <dl className="network-contact-summary__list">
          {name ? (
            <>
              <dt>Responsável</dt>
              <dd>{name}</dd>
            </>
          ) : null}
          {email ? (
            <>
              <dt>E-mail</dt>
              <dd>
                <a href={`mailto:${email}`}>{email}</a>
              </dd>
            </>
          ) : null}
          {phone ? (
            <>
              <dt>WhatsApp / celular</dt>
              <dd>
                {waHref ? (
                  <a href={waHref} target="_blank" rel="noopener noreferrer">
                    {phone}
                  </a>
                ) : (
                  phone
                )}
              </dd>
            </>
          ) : null}
        </dl>
      )}
    </div>
  );
}