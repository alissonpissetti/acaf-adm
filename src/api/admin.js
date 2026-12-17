import { fetchApi, fetchApiUpload } from './client.js';

export function getAdminOverview() {
  return fetchApi('/api/admin/overview');
}

/** Padrões globais de taxa (Sistema → Configurações). */
export function getPlatformFeeDefaults() {
  return getConnectDomain().then((d) => ({
    connectFeePercent: d.connectFeePercent ?? 20,
    dailyFeePercent: d.dailyFeePercent ?? d.connectFeePercent ?? 20,
    healthFeePercent: d.healthFeePercent ?? d.dailyFeePercent ?? d.connectFeePercent ?? 20,
  }));
}

export function getNetworks() {
  return fetchApi('/api/admin/networks');
}

/** Redes/unidades e profissionais (saúde) por vertical — KPIs da lista Parceiros. */
export function getPartnersVerticalKpis() {
  return fetchApi('/api/admin/partners/vertical-kpis');
}

export function createNetwork(payload) {
  return fetchApi('/api/admin/networks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateNetwork(id, payload) {
  return fetchApi(`/api/admin/networks/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteNetwork(id) {
  return fetchApi(`/api/admin/networks/${id}`, {
    method: 'DELETE',
  });
}

/** Une várias redes: unidades passam para `keeperNetworkId`; as demais redes somem da lista. */
export function mergeNetworks(payload) {
  return fetchApi('/api/admin/networks/merge', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Uma rede por unidade selecionada (copia logo/links da rede de origem). */
export function detachUnitsToOwnNetworks(networkId, unitIds) {
  return fetchApi(`/api/admin/networks/${encodeURIComponent(networkId)}/detach-units`, {
    method: 'POST',
    body: JSON.stringify({ unitIds }),
  });
}

/** Redes importadas pela planilha ACAF (`net_acaf_*`, p.ex. `net_acaf_grp_*`). Mesmas regras que deleteNetwork. */
export function purgeAcafImportedNetworks() {
  return fetchApi('/api/admin/networks/purge-acaf-import', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

/** Gera ou reutiliza link persistido do portal parceiro (14 dias) — `onboarding` ou `team`. */
export function createPartnerOnboardingInvite(networkId, kind = 'onboarding') {
  return fetchApi(`/api/admin/networks/${encodeURIComponent(networkId)}/partner-onboarding-invite`, {
    method: 'POST',
    body: JSON.stringify({ kind }),
  });
}

/** Envia convite por e-mail (1× por dia por academia/rede, ou com `forceResend` após confirmação no admin). */
export function sendPartnerOnboardingInviteEmail(networkId, { forceResend = false } = {}) {
  return fetchApi(
    `/api/admin/networks/${encodeURIComponent(networkId)}/partner-onboarding-invite-email`,
    {
      method: 'POST',
      body: JSON.stringify(forceResend ? { forceResend: true } : {}),
    },
  );
}

export function importAcafAssociates(
  file,
  { syncMissing = false, updateExisting = false, associationSlug = 'acaf' } = {},
) {
  const formData = new FormData();
  formData.append('file', file);
  const params = new URLSearchParams();
  if (syncMissing) params.set('syncMissing', '1');
  if (updateExisting) params.set('updateExisting', '1');
  if (associationSlug && associationSlug !== 'acaf') {
    params.set('associationSlug', associationSlug);
  }
  const q = params.toString();
  return fetchApiUpload(`/api/admin/associates/import${q ? `?${q}` : ''}`, formData);
}

export function fetchAssociations() {
  return fetchApi('/api/admin/associations');
}

export function createAssociation(payload) {
  return fetchApi('/api/admin/associations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAssociation(id, payload) {
  return fetchApi(`/api/admin/associations/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function fetchAssociationUsers(associationId) {
  return fetchApi(`/api/admin/associations/${encodeURIComponent(associationId)}/users`);
}

export function testAssociationMemberConsult(associationId, cnpj) {
  return fetchApi(`/api/admin/associations/${encodeURIComponent(associationId)}/member-consult/test`, {
    method: 'POST',
    body: JSON.stringify({ cnpj }),
  });
}

export function syncAssociationMembers(associationId, body = {}) {
  return fetchApi(`/api/admin/associations/${encodeURIComponent(associationId)}/member-consult/sync`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function fetchAssociationPortalAccessLogs(associationId, { limit = 50, offset = 0 } = {}) {
  const params = new URLSearchParams();
  if (limit) params.set('limit', String(limit));
  if (offset) params.set('offset', String(offset));
  const q = params.toString();
  return fetchApi(
    `/api/admin/associations/${encodeURIComponent(associationId)}/portal-access-logs${q ? `?${q}` : ''}`,
  );
}

export const PARTNER_LEGAL_SLUG_ONBOARDING = 'partner_onboarding';
export const HEALTH_PARTNER_LEGAL_SLUG_PROFESSIONAL = 'health_partner_professional';
export const HEALTH_PARTNER_LEGAL_SLUG_CLINIC = 'health_partner_clinic';
export const CORPORATE_LEGAL_SLUG_ONBOARDING = 'corporate_onboarding';

const BUILTIN_ONBOARDING_DOCUMENT_SLUGS = new Set([
  PARTNER_LEGAL_SLUG_ONBOARDING,
  HEALTH_PARTNER_LEGAL_SLUG_PROFESSIONAL,
  HEALTH_PARTNER_LEGAL_SLUG_CLINIC,
  CORPORATE_LEGAL_SLUG_ONBOARDING,
]);

export function isBuiltinOnboardingDocumentSlug(slug) {
  return BUILTIN_ONBOARDING_DOCUMENT_SLUGS.has(slug);
}
export const DOCUMENTS_VIEW_PERMISSION = 'operacao.termos-parceiro';
export const DOCUMENTS_MANAGE_PERMISSION = 'operacao.termos-parceiro.manage';
export const DOCUMENTS_ADMIN_ROUTE = '/m/operacao/documentos';

export const BUILTIN_LEGAL_DOCUMENT_TYPES = [
  {
    slug: PARTNER_LEGAL_SLUG_ONBOARDING,
    label: 'Termos de parceiro',
    description: 'Minuta de parceria comercial aceita no onboarding do portal parceiro.',
    builtIn: true,
    usedInOnboarding: true,
  },
  {
    slug: CORPORATE_LEGAL_SLUG_ONBOARDING,
    label: 'Contrato corporativo (B2B)',
    description: 'Contrato de benefício corporativo aceito no onboarding do portal Movly Empresas.',
    builtIn: true,
    usedInOnboarding: true,
  },
  {
    slug: HEALTH_PARTNER_LEGAL_SLUG_PROFESSIONAL,
    label: 'Saúde — profissional',
    description:
      'Minuta no onboarding Movly Saúde para profissionais (solo ou vinculados à clínica).',
    builtIn: true,
    usedInOnboarding: true,
  },
  {
    slug: HEALTH_PARTNER_LEGAL_SLUG_CLINIC,
    label: 'Saúde — clínica (gestor)',
    description: 'Minuta no onboarding Movly Saúde para gestores da clínica/rede jurídica.',
    builtIn: true,
    usedInOnboarding: true,
  },
];

/** Fallback local (espelha o catálogo do backend) caso a API ainda não exponha /catalog. */
export const DOCUMENT_TEMPLATE_VARIABLES = [
  { key: 'movlyLegalName', hint: 'Razão social Movly' },
  { key: 'movlyCnpj', hint: 'CNPJ Movly' },
  { key: 'partnerLegalName', hint: 'Razão social do parceiro' },
  { key: 'partnerTradeName', hint: 'Nome fantasia da rede' },
  { key: 'partnerCnpj', hint: 'CNPJ do parceiro' },
  { key: 'partnerAddress', hint: 'Endereço da unidade principal' },
  { key: 'partnerCity', hint: 'Cidade' },
  { key: 'partnerState', hint: 'UF' },
  { key: 'partnerZip', hint: 'CEP' },
  { key: 'networkName', hint: 'Nome da rede' },
  { key: 'networkId', hint: 'ID da rede' },
  { key: 'primaryUnitName', hint: 'Unidade de referência' },
  { key: 'responsibleName', hint: 'Responsável (usuário logado)' },
  { key: 'responsibleEmail', hint: 'E-mail do responsável' },
  { key: 'responsibleCpf', hint: 'CPF do responsável' },
  { key: 'connectFeePercent', hint: '% taxa planos' },
  { key: 'dailyFeePercent', hint: '% taxa diárias' },
  { key: 'documentTitle', hint: 'Título do documento' },
  { key: 'documentVersion', hint: 'Versão publicada' },
  { key: 'effectiveAt', hint: 'Data de vigência' },
  { key: 'signedName', hint: 'Preenchido na assinatura' },
  { key: 'signedDocument', hint: 'CPF na assinatura' },
  { key: 'signedAt', hint: 'Data da assinatura' },
  { key: 'almLegalName', hint: 'Razão social ALM LTDA.' },
  { key: 'almCnpj', hint: 'CNPJ ALM' },
  { key: 'almAddress', hint: 'Endereço sede ALM' },
  { key: 'acafLegalName', hint: 'Razão social ACAF' },
  { key: 'acafCnpj', hint: 'CNPJ ACAF' },
  { key: 'companyLegalName', hint: 'Razão social da empresa' },
  { key: 'companyTradeName', hint: 'Nome fantasia da empresa' },
  { key: 'companyCnpj', hint: 'CNPJ da empresa' },
  { key: 'companyAddressFull', hint: 'Endereço completo da empresa' },
  { key: 'companyEmail', hint: 'E-mail da empresa' },
  { key: 'companyPhone', hint: 'Telefone da empresa' },
  { key: 'signatoryQualification', hint: 'Representante legal (nome, cargo, CPF)' },
  { key: 'managerName', hint: 'Gestor (usuário logado)' },
  { key: 'managerEmail', hint: 'E-mail do gestor' },
  { key: 'managerCpf', hint: 'CPF do gestor' },
  { key: 'contractMonth', hint: 'Mês de referência' },
  { key: 'contractYear', hint: 'Ano de referência' },
  { key: 'contractCity', hint: 'Cidade (foro)' },
  { key: 'contractState', hint: 'UF (foro)' },
  { key: 'summaryPlanProduct', hint: 'Quadro-resumo: plano/produto' },
  { key: 'summaryBeneficiaryCount', hint: 'Quadro-resumo: beneficiários' },
  { key: 'summaryMonthlyAmountPerBeneficiary', hint: 'Quadro-resumo: valor/mês' },
  { key: 'summaryCompanySubsidy', hint: 'Quadro-resumo: subsídio empresa' },
  { key: 'summaryBeneficiaryCopay', hint: 'Quadro-resumo: coparticipação' },
  { key: 'summaryBillingCycle', hint: 'Quadro-resumo: faturamento' },
  { key: 'summaryDueDay', hint: 'Quadro-resumo: vencimento' },
  { key: 'summaryDepositGuarantee', hint: 'Quadro-resumo: garantia' },
  { key: 'summaryFinancialExposureLimit', hint: 'Quadro-resumo: limite exposição' },
  { key: 'summaryCurePeriod', hint: 'Quadro-resumo: prazo de cura' },
  { key: 'summaryBeneficiarySuspension', hint: 'Quadro-resumo: suspensão' },
  { key: 'summaryTerminationForDefault', hint: 'Quadro-resumo: rescisão' },
  { key: 'summaryNotificationChannel', hint: 'Quadro-resumo: notificações' },
  { key: 'summaryContractDuration', hint: 'Quadro-resumo: vigência' },
  { key: 'summaryEarlyTerminationFee', hint: 'Quadro-resumo: multa rescisão' },
  { key: 'summaryAcafRole', hint: 'Quadro-resumo: papel ACAF' },
];

export function getLegalDocumentTypes() {
  return fetchApi('/api/admin/partner-legal-terms/catalog');
}

export function createLegalDocumentType(payload) {
  return fetchApi('/api/admin/partner-legal-terms/catalog', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getPartnerLegalTermsCurrent(slug = PARTNER_LEGAL_SLUG_ONBOARDING) {
  const q = new URLSearchParams({ slug });
  return fetchApi(`/api/admin/partner-legal-terms/current?${q}`);
}

export function getPartnerLegalTermsVersions(slug = PARTNER_LEGAL_SLUG_ONBOARDING) {
  const q = new URLSearchParams({ slug });
  return fetchApi(`/api/admin/partner-legal-terms/versions?${q}`);
}

export function publishPartnerLegalTerms(payload) {
  return fetchApi('/api/admin/partner-legal-terms/publish', {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      slug: payload?.slug || PARTNER_LEGAL_SLUG_ONBOARDING,
    }),
  });
}

export function previewPartnerLegalTermsRender(contentHtml) {
  return fetchApi('/api/admin/partner-legal-terms/preview-render', {
    method: 'POST',
    body: JSON.stringify({ contentHtml }),
  });
}

export function uploadNetworkLogo(id, file) {
  const formData = new FormData();
  formData.append('logo', file);
  return fetchApiUpload(`/api/admin/networks/${id}/logo`, formData);
}

export function getUnits(networkId) {
  const query = networkId ? `?networkId=${encodeURIComponent(networkId)}` : '';
  return fetchApi(`/api/admin/units${query}`);
}

export function lookupZip(zip) {
  const digits = String(zip).replace(/\D/g, '');
  return fetchApi(`/api/admin/addresses/zip/${digits}`);
}

export function createUnit(payload) {
  return fetchApi('/api/admin/units', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateUnit(id, patch) {
  return fetchApi(`/api/admin/units/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export function cancelUnitCheckIn(unitId, entryId) {
  return fetchApi(`/api/admin/units/${unitId}/check-ins/${entryId}`, {
    method: 'DELETE',
  });
}

export function getUnitCheckIns(unitId, { todayOnly = true } = {}) {
  const query = todayOnly ? '?today=1' : '?today=0';
  return fetchApi(`/api/admin/units/${unitId}/check-ins${query}`);
}

export function getUnitPrimaryMembers(unitId) {
  return fetchApi(`/api/admin/units/${unitId}/primary-members`);
}

export function deleteUnit(id) {
  return fetchApi(`/api/admin/units/${id}`, {
    method: 'DELETE',
  });
}

export function uploadUnitHeroPhoto(id, file) {
  const formData = new FormData();
  formData.append('photo', file);
  return fetchApiUpload(`/api/admin/units/${id}/photos/hero`, formData);
}

export function uploadUnitGalleryPhotos(id, files) {
  const formData = new FormData();
  for (const file of files) {
    formData.append('photos', file);
  }
  return fetchApiUpload(`/api/admin/units/${id}/photos/gallery`, formData);
}

export function removeUnitHeroPhoto(id) {
  return fetchApi(`/api/admin/units/${id}/photos/hero`, {
    method: 'DELETE',
  });
}

export function setUnitHeroFromGallery(id, galleryIndex) {
  return fetchApi(`/api/admin/units/${id}/photos/hero`, {
    method: 'PATCH',
    body: JSON.stringify({ galleryIndex }),
  });
}

export function removeUnitGalleryPhoto(id, index) {
  return fetchApi(`/api/admin/units/${id}/photos/gallery/${index}`, {
    method: 'DELETE',
  });
}

export function searchPlatformUsers(query) {
  const q = encodeURIComponent(query);
  return fetchApi(`/api/admin/platform-users/search?q=${q}`);
}

export function createPlatformUser(payload) {
  return fetchApi('/api/admin/platform-users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getUnitPartnerUsers(unitId) {
  return fetchApi(`/api/admin/units/${unitId}/partner-users`);
}

export function addUnitPartnerUser(unitId, payload) {
  return fetchApi(`/api/admin/units/${unitId}/partner-users`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function removeUnitPartnerUser(unitId, userId) {
  return fetchApi(`/api/admin/units/${unitId}/partner-users/${userId}`, {
    method: 'DELETE',
  });
}

export function getConnectDomain() {
  return fetchApi('/api/admin/connect-domain');
}

export function updateConnectDomain(payload) {
  return fetchApi('/api/admin/connect-domain', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

/** @param {'wellness' | 'health'} catalog */
export function listModalities(catalog = 'wellness') {
  const cat = catalog === 'health' ? 'health' : 'wellness';
  return fetchApi(`/api/admin/modalities?catalog=${encodeURIComponent(cat)}`);
}

/** @param {'wellness' | 'health'} [catalog] */
export function createModality(name, catalog = 'wellness') {
  return fetchApi('/api/admin/modalities', {
    method: 'POST',
    body: JSON.stringify({
      name,
      catalog: catalog === 'health' ? 'health' : 'wellness',
    }),
  });
}

/** Convite profissional autônomo (movly.saúde) — link único para onboarding no portal saúde. */
export function createSoloHealthProfessionalInvite() {
  return fetchApi('/api/admin/health/invites/solo-professional', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

/** Convite gestor da clínica (rede health). */
export function createHealthClinicManagerInvite(networkId) {
  return fetchApi(
    `/api/admin/health/networks/${encodeURIComponent(networkId)}/invites/clinic-manager`,
    {
      method: 'POST',
      body: JSON.stringify({}),
    },
  );
}

/** Gestores vinculados à clínica (portal saúde) — detalhe do parceiro Saúde. */
export function listHealthClinicManagers(networkId) {
  return fetchApi(
    '/api/admin/health/networks/' + encodeURIComponent(networkId) + '/managers',
  );
}

/** Remove o vínculo do gestor com a clínica (não exclui o usuário da plataforma). */
export function removeHealthClinicManager(networkId, userId) {
  return fetchApi(
    `/api/admin/health/networks/${encodeURIComponent(networkId)}/managers/${encodeURIComponent(userId)}`,
    { method: 'DELETE' },
  );
}

/** Equipe administrativa (secretária) da clínica — acesso ao portal só para agenda/pacientes. */
export function listHealthClinicStaff(networkId) {
  return fetchApi(`/api/admin/health/networks/${encodeURIComponent(networkId)}/staff`);
}

/** Cria acesso de secretária: vínculo imediato (e-mail de conta existente) ou link de convite. */
export function createHealthClinicStaff(networkId, payload = {}) {
  return fetchApi(`/api/admin/health/networks/${encodeURIComponent(networkId)}/staff`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function removeHealthClinicStaff(networkId, userId) {
  return fetchApi(
    `/api/admin/health/networks/${encodeURIComponent(networkId)}/staff/${encodeURIComponent(userId)}`,
    { method: 'DELETE' },
  );
}

export function listHealthClinicProfessionals(networkId) {
  return fetchApi(
    `/api/admin/health/networks/${encodeURIComponent(networkId)}/professionals`,
  );
}

/** Prévia por e-mail: usuário/plataforma, perfil profissional ou conta nova (convite portal saúde). */
export function lookupHealthProfessionalEmail(email) {
  const q = new URLSearchParams({ email: String(email ?? '').trim() });
  return fetchApi(`/api/admin/health/professionals/lookup?${q}`);
}

export function resendHealthClinicProfessionalInvite(networkId, linkId) {
  return fetchApi(
    `/api/admin/health/networks/${encodeURIComponent(networkId)}/professionals/${encodeURIComponent(linkId)}/invite`,
    { method: 'POST', body: JSON.stringify({}) },
  );
}

export function createHealthClinicProfessional(networkId, payload) {
  return fetchApi(
    `/api/admin/health/networks/${encodeURIComponent(networkId)}/professionals`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export function removeHealthClinicProfessional(networkId, linkId) {
  return fetchApi(
    `/api/admin/health/networks/${encodeURIComponent(networkId)}/professionals/${encodeURIComponent(linkId)}`,
    { method: 'DELETE' },
  );
}

export function updateModality(id, payload) {
  return fetchApi(`/api/admin/modalities/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteModality(id) {
  return fetchApi(`/api/admin/modalities/${id}`, {
    method: 'DELETE',
  });
}

export function getCompanies(status) {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return fetchApi(`/api/admin/companies${query}`);
}

export function createCompany(payload) {
  return fetchApi('/api/admin/companies', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getCompany(id) {
  return fetchApi(`/api/admin/companies/${id}`);
}

export function patchCompanyBenefitBounds(companyId, body) {
  return fetchApi(`/api/admin/companies/${encodeURIComponent(companyId)}/benefit-subsidy-bounds`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function updateCompanyStatus(id, status) {
  return fetchApi(`/api/admin/companies/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function createCompanyManagerOnboardingInvite(companyId) {
  return fetchApi(`/api/admin/companies/${encodeURIComponent(companyId)}/manager-onboarding-invite`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function sendCompanyManagerOnboardingInviteEmail(companyId, body = {}) {
  return fetchApi(
    `/api/admin/companies/${encodeURIComponent(companyId)}/manager-onboarding-invite-email`,
    {
      method: 'POST',
      body: JSON.stringify(body),
    },
  );
}

export function addCompanyManager(companyId, userId) {
  return fetchApi(`/api/admin/companies/${companyId}/access`, {
    method: 'POST',
    body: JSON.stringify({ userId }),
  });
}

export function removeCompanyManager(companyId, userId) {
  return fetchApi(`/api/admin/companies/${companyId}/access/${userId}`, {
    method: 'DELETE',
  });
}

export function deleteCompany(id) {
  return fetchApi(`/api/admin/companies/${id}`, {
    method: 'DELETE',
  });
}

export function forceDeleteCompany(id) {
  return fetchApi(`/api/admin/companies/${id}/force-delete`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function removeCompanyEmployee(companyId, employeeId) {
  return fetchApi(`/api/admin/companies/${companyId}/employees/${employeeId}`, {
    method: 'DELETE',
  });
}

/** Desvincula da empresa e limpa rastros de uso no app (connect / check-in / diária). */
export function forceRemoveCompanyEmployee(companyId, employeeId) {
  return fetchApi(
    `/api/admin/companies/${companyId}/employees/${employeeId}/force-remove`,
    { method: 'POST', body: JSON.stringify({}) },
  );
}

export function getCompanyEmployeeProfile(companyId, employeeId) {
  return fetchApi(`/api/admin/companies/${companyId}/employees/${employeeId}/profile`);
}

export function getCompanyUsageOverview(companyId) {
  return fetchApi(`/api/admin/companies/${companyId}/usage-overview`);
}

export function listCompanyMonthlyStatements(companyId) {
  return fetchApi(`/api/admin/companies/${companyId}/monthly-statements`);
}

export function getCompanyMonthlyStatement(companyId, monthKey) {
  return fetchApi(
    `/api/admin/companies/${companyId}/monthly-statements/${encodeURIComponent(monthKey)}`,
  );
}

export function getCompanyMonthlyStatementEmployeeCheckIns(companyId, monthKey, employeeId) {
  return fetchApi(
    `/api/admin/companies/${companyId}/monthly-statements/${encodeURIComponent(monthKey)}/employees/${encodeURIComponent(employeeId)}/check-ins`,
  );
}

export function createCompanyInvoiceCheckoutLink(companyId, monthKey) {
  return fetchApi(
    `/api/admin/companies/${companyId}/monthly-statements/${encodeURIComponent(monthKey)}/checkout-link`,
    { method: 'POST' },
  );
}

export function listCompanyMembershipFees(companyId) {
  return fetchApi(`/api/admin/companies/${companyId}/membership-fees`);
}

export function listNetworkMembershipFees(networkId) {
  return fetchApi(`/api/admin/networks/${networkId}/membership-fees`);
}

export function patchCompanyEmployeeCpf(companyId, employeeId, cpf) {
  return fetchApi(`/api/admin/companies/${companyId}/employees/${employeeId}`, {
    method: 'PATCH',
    body: JSON.stringify({ cpf }),
  });
}
