import { LIST_PREFERENCE_KEYS } from '../../utils/listPreferencesStorage.js';

/** @typedef {'wellness' | 'health'} ModalityCatalogId */

/**
 * @typedef {Object} CatalogModalitiesLabels
 * @property {string} singular
 * @property {string} plural
 * @property {string} listTitle
 * @property {string} listSubtitle
 * @property {string} formPanelTitle
 * @property {string} namePlaceholder
 * @property {string} searchPlaceholder
 * @property {string} columnName
 * @property {string} columnNameHint
 * @property {string} emptyMessage
 * @property {string} addLabel
 * @property {string} createSubtitle
 * @property {string} submitCreate
 * @property {string} submitUpdate
 * @property {string} createdMessage
 * @property {string} updatedMessage
 * @property {string} removedMessage
 * @property {string} notFoundMessage
 * @property {string} loadingOneMessage
 */

/** @type {CatalogModalitiesLabels} */
const WELLNESS_LABELS = {
  singular: 'modalidade',
  plural: 'Modalidades',
  listTitle: 'Modalidades',
  listSubtitle:
    'Catálogo global de academias e bem-estar. Parceiros escolhem um subconjunto em unidades, planos, diárias e agenda.',
  formPanelTitle: 'Dados da modalidade',
  namePlaceholder: 'Ex.: Natação',
  searchPlaceholder: 'Buscar por nome da modalidade',
  columnName: 'Modalidade',
  columnNameHint: 'Nome exibido no app e nos cadastros das academias.',
  emptyMessage: 'Nenhuma modalidade cadastrada. Clique em Adicionar modalidade para começar.',
  addLabel: 'Adicionar modalidade',
  createSubtitle: 'Informe o nome exibido no app e nos cadastros das academias.',
  submitCreate: 'Salvar modalidade',
  submitUpdate: 'Salvar alterações',
  createdMessage: 'Modalidade cadastrada.',
  updatedMessage: 'Modalidade atualizada.',
  removedMessage: 'Modalidade removida.',
  notFoundMessage: 'Modalidade não encontrada.',
  loadingOneMessage: 'Carregando modalidade…',
};

/** @type {CatalogModalitiesLabels} */
const HEALTH_LABELS = {
  singular: 'especialidade',
  plural: 'Especialidades',
  listTitle: 'Especialidades',
  listSubtitle:
    'Catálogo global de especialidades (Nutrição, Psicologia, etc.). Profissionais e clínicas escolhem no perfil e nos cadastros.',
  formPanelTitle: 'Dados da especialidade',
  namePlaceholder: 'Ex.: Nutrição',
  searchPlaceholder: 'Buscar por nome da especialidade',
  columnName: 'Especialidade',
  columnNameHint: 'Nome exibido no app, no perfil do profissional e nos filtros de busca.',
  emptyMessage: 'Nenhuma especialidade cadastrada. Clique em Adicionar especialidade para começar.',
  addLabel: 'Adicionar especialidade',
  createSubtitle: 'Informe o nome usado no app e no portal parceiro de saúde.',
  submitCreate: 'Salvar especialidade',
  submitUpdate: 'Salvar alterações',
  createdMessage: 'Especialidade cadastrada.',
  updatedMessage: 'Especialidade atualizada.',
  removedMessage: 'Especialidade removida.',
  notFoundMessage: 'Especialidade não encontrada.',
  loadingOneMessage: 'Carregando especialidade…',
};

export const WELLNESS_CATALOG_MODALITIES_CONFIG = {
  catalog: /** @type {ModalityCatalogId} */ ('wellness'),
  listPreferenceKey: LIST_PREFERENCE_KEYS.modalities,
  pageClassName: 'operacao-modalidades-page',
  labels: WELLNESS_LABELS,
};

export const HEALTH_CATALOG_MODALITIES_CONFIG = {
  catalog: /** @type {ModalityCatalogId} */ ('health'),
  listPreferenceKey: LIST_PREFERENCE_KEYS.specialties,
  pageClassName: 'operacao-especialidades-page',
  labels: HEALTH_LABELS,
};