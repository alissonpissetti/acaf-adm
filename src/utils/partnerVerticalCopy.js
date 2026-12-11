/** Textos do admin para parceiro Wellness (fitness) vs Saúde (health). */

export function isHealthPartnerVertical(movlyVertical) {
  return movlyVertical === 'health';
}

/**
 * @param {'fitness' | 'health' | undefined | null} movlyVertical
 */
export function partnerVerticalCopy(movlyVertical) {
  const health = isHealthPartnerVertical(movlyVertical);

  if (health) {
    return {
      badge: 'Saúde',
      nameCommercial: 'Nome da clínica',
      namePlaceholder: 'Ex.: Clínica Michele Pissetti',
      editPageTitle: 'Editar clínica',
      dataPanelTitle: 'Dados da clínica',
      createPageTitle: 'Adicionar clínica',
      createBreadcrumb: 'Nova clínica',
      createSubmit: 'Cadastrar clínica',
      createSubtitle: 'Cadastre uma clínica ou consultório parceiro de saúde.',
      saveNameRequired: 'Informe o nome da clínica.',
      feeScopeNoun: 'clínica',
      feeScopeClient: 'clínica',
      feeIntro:
        'Ajuste por clínica: valores valem para todos os pontos de atendimento, salvo quando o próprio ponto definir um valor próprio.',
      feeFixedBadge: 'Fixado na clínica',
      feeEffectivePrefix: 'Efeito nesta clínica',
      dailyFeeTitle: 'Taxa de repasse (consultas)',
      unitsPanelTitle: 'Profissionais',
      addUnit: 'Adicionar profissional',
      unitColumnLabel: 'Profissional',
      unitsSearchPlaceholder: 'Buscar por nome ou especialidade',
      unitsEmptyMessage:
        'Nenhum profissional nesta clínica. Cada profissional tem agenda própria e login no portal saúde.',
      professionalsPanelLead:
        'Profissionais atendem no app com agenda e preço por consulta (sem planos nem tela de «diárias» como no Wellness).',
      unitsCount: (n) => `${n} ponto(s) de atendimento`,
      portalInvitesTitle: 'Portal parceiro · Saúde',
      unitCreateTitle: 'Adicionar ponto de atendimento',
      unitCreateBreadcrumb: 'Novo ponto',
      unitCreateSubtitle: (clinicName) => `Clínica ${clinicName}`,
      unitDataPanel: 'Dados do ponto',
      unitNameLabel: 'Nome do ponto',
      unitNamePlaceholder: 'Ex.: Consultório centro',
      unitEditBack: 'Voltar para clínica',
      unitTabDados: 'Dados do ponto',
      unitLoading: 'Carregando ponto…',
      unitNotFound: 'Ponto não encontrado.',
      unitFiscalTitle: 'Cadastro fiscal deste ponto',
      unitFiscalSubtitle: 'Cadastro fiscal do ponto',
      kpiNetworksLabel: 'Clínicas cadastradas',
      kpiNetworksHint: 'Redes de saúde (clínicas e consultórios) no cadastro operacional',
      kpiSecondaryLabel: 'Profissionais ativos',
      kpiSecondaryHint:
        'Com vínculo pendente ou ativo em clínica, ou consultório autônomo (solo) configurado',
      kpiPortalHint:
        'Clínicas com cadastro concluído no portal parceiro e visíveis no app do aluno',
      healthFeeIntro:
        'Percentual retido pela plataforma nas consultas agendadas. Padrão global em Sistema → Configurações («Saúde · taxa de repasse»). Deixe em branco para herdar o padrão nesta clínica.',
    };
  }

  return {
    badge: 'Wellness',
    nameCommercial: 'Nome comercial da rede',
    namePlaceholder: 'Ex.: Academia H2O',
    editPageTitle: 'Editar rede',
    dataPanelTitle: 'Dados da rede',
    createPageTitle: 'Adicionar rede',
    createBreadcrumb: 'Nova rede',
    createSubmit: 'Cadastrar rede',
    createSubtitle: 'Cadastre uma nova rede parceira (academia ou bem-estar).',
    saveNameRequired: 'Informe o nome comercial da rede.',
    feeScopeNoun: 'rede',
    feeScopeClient: 'cliente (rede)',
    feeIntro:
      'Ajuste por cliente (rede): valores valem para todas as unidades deste parceiro, salvo quando a própria unidade definir um valor próprio.',
    feeFixedBadge: 'Fixado na rede',
    feeEffectivePrefix: 'Efeito nesta rede',
    dailyFeeTitle: 'Diárias avulsas',
    unitsPanelTitle: 'Unidades da rede',
    addUnit: 'Adicionar unidade',
    unitColumnLabel: 'Unidade',
    unitsSearchPlaceholder: 'Buscar unidade por nome ou endereço',
    unitsEmptyMessage: 'Nenhuma unidade nesta rede. Clique em Adicionar unidade para começar.',
    unitsCount: (n) => `${n} unidade(s)`,
    portalInvitesTitle: 'Links do portal do parceiro',
    unitCreateTitle: 'Adicionar unidade',
    unitCreateBreadcrumb: 'Nova unidade',
    unitCreateSubtitle: (networkName) => `Rede ${networkName}`,
    unitDataPanel: 'Dados da unidade',
    unitNameLabel: 'Nome da unidade',
    unitNamePlaceholder: 'Unidade Portão',
    unitEditBack: 'Voltar para rede',
    unitTabDados: 'Dados da unidade',
    unitLoading: 'Carregando unidade…',
    unitNotFound: 'Unidade não encontrada.',
    unitFiscalTitle: 'Cadastro fiscal desta unidade',
    unitFiscalSubtitle: 'Cadastro fiscal da unidade',
    kpiNetworksLabel: 'Redes cadastradas',
    kpiNetworksHint: 'Redes Wellness (academias e bem-estar) no cadastro operacional',
    kpiSecondaryLabel: 'Unidades cadastradas',
    kpiSecondaryHint: 'Filiais e pontos de atendimento das redes Wellness',
    kpiPortalHint:
      'Redes com cadastro concluído no portal parceiro e visíveis no app do aluno',
  };
}