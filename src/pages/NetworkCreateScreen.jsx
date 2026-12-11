import { useMemo, useState } from 'react';
import { partnerVerticalCopy } from '../utils/partnerVerticalCopy.js';
import { createNetwork, uploadNetworkLogo } from '../api/admin.js';
import { CrudAlerts } from '../components/crud/CrudAlerts.jsx';
import { CrudFormActions } from '../components/crud/CrudFormActions.jsx';
import { NetworkIdentityFields } from '../components/NetworkIdentityFields.jsx';
import { NetworkLogoField } from '../components/NetworkLogoField.jsx';
import { NetworkSocialFields } from '../components/NetworkSocialFields.jsx';
import '../styles/partner-edit.css';
import { PageHeader } from '../components/PageHeader.jsx';
import { emptyNetworkSocial } from '../utils/networkSocial.js';

export function NetworkCreateScreen({ onBack, onCreated, defaultMovlyVertical = 'fitness' }) {
  const [name, setName] = useState('');
  const [movlyVertical, setMovlyVertical] = useState(
    defaultMovlyVertical === 'health' ? 'health' : 'fitness',
  );
  const [social, setSocial] = useState(emptyNetworkSocial);
  const [logoFile, setLogoFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const copy = useMemo(() => partnerVerticalCopy(movlyVertical), [movlyVertical]);

  const onSubmit = async (ev) => {
    ev.preventDefault();
    setBusy(true);
    setError('');
    try {
      const trimmed = name.trim();
      let created = await createNetwork({
        name: trimmed,
        social,
        movlyVertical: movlyVertical === 'health' ? 'health' : 'fitness',
      });
      if (logoFile) {
        created = await uploadNetworkLogo(created.id, logoFile);
      }
      onCreated(created);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-stack">
      <PageHeader
        breadcrumbs={[{ label: 'Parceiros', onClick: onBack }, { label: copy.createBreadcrumb }]}
        title={copy.createPageTitle}
        subtitle={copy.createSubtitle}
      />

      <CrudAlerts error={error} />

      <section className="panel">
        <div className="panel-header">
          <h2>{copy.dataPanelTitle}</h2>
        </div>
        <div className="panel-body">
          <form className="form-grid partner-network-form-standard" onSubmit={onSubmit}>
            <section className="form-section field-span-full">
              <h3 className="form-section-title">Identidade</h3>
              <NetworkIdentityFields
                networkName={name}
                onNetworkNameChange={setName}
                movlyVertical={movlyVertical}
                onMovlyVerticalChange={(v) => setMovlyVertical(v === 'health' ? 'health' : 'fitness')}
                disabled={busy}
                nameLabel={copy.nameCommercial}
                autoFocusName
                logoSlot={<NetworkLogoField onChange={setLogoFile} disabled={busy} />}
              />
            </section>

            <NetworkSocialFields value={social} onChange={setSocial} disabled={busy} />

            <div className="field-span-full form-actions">
              <CrudFormActions busy={busy} onCancel={onBack} submitLabel={copy.createSubmit} />
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
