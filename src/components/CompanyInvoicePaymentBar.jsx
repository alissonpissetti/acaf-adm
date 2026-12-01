import { useState } from 'react';
import { createCompanyInvoiceCheckoutLink } from '../api/admin.js';
import { formatMoney } from '../utils/finance.js';

const INVOICE_STATUS_LABEL = {
  paid: 'Paga',
  open: 'Em aberto',
};

function invoiceStatusClass(status) {
  return status === 'paid' ? 'badge badge-success' : 'badge badge-muted';
}

export function CompanyInvoicePaymentBar({ companyId, monthKey, invoice, onRefresh }) {
  const [checkoutUrl, setCheckoutUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const isPaid = invoice?.status === 'paid';

  const generateLink = async (copy = true) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await createCompanyInvoiceCheckoutLink(companyId, monthKey);
      setCheckoutUrl(res.checkoutUrl ?? '');
      if (copy && res.checkoutUrl) {
        await navigator.clipboard.writeText(res.checkoutUrl);
        setNotice('Link de pagamento copiado. O cliente quita no portal corporativo (acaf-corporate).');
      }
      if (res.status === 'paid') {
        onRefresh?.();
      }
    } catch (err) {
      setError(err.message || 'Não foi possível gerar o link.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`company-invoice-checkout-bar${isPaid ? ' company-invoice-checkout-bar--paid' : ''}`}
    >
      <div className="company-invoice-checkout-bar-copy">
        <h4 className="company-invoice-checkout-bar-title">Pagamento</h4>
        {!isPaid ? (
          <p className="muted company-invoice-checkout-bar-lead">
            Link público no portal corporativo (cartão, PIX ou boleto).
          </p>
        ) : (
          <p className="muted company-invoice-checkout-bar-lead">Confirmado via gateway.</p>
        )}
      </div>
      <div className="company-invoice-checkout-bar-amount">
        <span>Total</span>
        <strong>{formatMoney(invoice?.totalAmount)}</strong>
        <span className={invoiceStatusClass(invoice?.status)}>
          {INVOICE_STATUS_LABEL[invoice?.status] ?? invoice?.status}
        </span>
      </div>
      {!isPaid ? (
        <div className="company-invoice-checkout-bar-actions">
          <button
            type="button"
            className="btn-primary btn-sm"
            disabled={busy}
            onClick={() => void generateLink(true)}
          >
            {busy ? 'Gerando…' : invoice?.hasCheckoutLink ? 'Copiar link' : 'Gerar link'}
          </button>
          {checkoutUrl ? (
            <a
              className="btn-ghost btn-sm"
              href={checkoutUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Abrir checkout
            </a>
          ) : null}
        </div>
      ) : null}
      {notice ? <p className="company-invoice-checkout-bar-notice">{notice}</p> : null}
      {error ? <p className="error-text company-invoice-checkout-bar-error">{error}</p> : null}
      {checkoutUrl && !isPaid ? (
        <input className="input company-invoice-checkout-bar-url" readOnly value={checkoutUrl} />
      ) : null}
    </div>
  );
}