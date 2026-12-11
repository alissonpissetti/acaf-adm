/** Filtro de UI do admin — valores salvos no localStorage (`operacao.redes`). */
export const MOVLY_VERTICAL_FILTER_WELLNESS = 'wellness';
export const MOVLY_VERTICAL_FILTER_HEALTH = 'health';

const FILTER_SET = new Set([MOVLY_VERTICAL_FILTER_WELLNESS, MOVLY_VERTICAL_FILTER_HEALTH]);

export const MOVLY_VERTICAL_FILTER_OPTIONS = [
  { value: MOVLY_VERTICAL_FILTER_WELLNESS, label: 'Wellness' },
  { value: MOVLY_VERTICAL_FILTER_HEALTH, label: 'Saúde' },
];

export function normalizeMovlyVerticalFilter(value) {
  return FILTER_SET.has(value) ? value : MOVLY_VERTICAL_FILTER_WELLNESS;
}

/** Chave de filtro a partir do campo `movlyVertical` da rede (API: `fitness` | `health`). */
export function networkMovlyVerticalFilterKey(network) {
  return network?.movlyVertical === 'health'
    ? MOVLY_VERTICAL_FILTER_HEALTH
    : MOVLY_VERTICAL_FILTER_WELLNESS;
}

export function filterNetworksByMovlyVertical(filterKey, networks) {
  const key = normalizeMovlyVerticalFilter(filterKey);
  return (networks ?? []).filter((n) => networkMovlyVerticalFilterKey(n) === key);
}

export function movlyVerticalFilterLabel(filterKey) {
  const key = normalizeMovlyVerticalFilter(filterKey);
  return MOVLY_VERTICAL_FILTER_OPTIONS.find((o) => o.value === key)?.label ?? key;
}

/** Valor para `createNetwork` / formulários (`fitness` | `health`). */
export function apiMovlyVerticalFromFilter(filterKey) {
  return normalizeMovlyVerticalFilter(filterKey) === MOVLY_VERTICAL_FILTER_HEALTH
    ? 'health'
    : 'fitness';
}

export function movlyVerticalBadgeLabel(network) {
  return networkMovlyVerticalFilterKey(network) === MOVLY_VERTICAL_FILTER_HEALTH ? 'Saúde' : 'Wellness';
}