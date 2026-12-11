import { CatalogModalitiesPage } from './catalog/CatalogModalitiesPage.jsx';
import { WELLNESS_CATALOG_MODALITIES_CONFIG } from './catalog/catalogModalitiesConfig.js';

export function ModalitiesPage() {
  return <CatalogModalitiesPage config={WELLNESS_CATALOG_MODALITIES_CONFIG} />;
}