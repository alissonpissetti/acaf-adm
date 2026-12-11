import { CatalogModalitiesPage } from './catalog/CatalogModalitiesPage.jsx';
import { HEALTH_CATALOG_MODALITIES_CONFIG } from './catalog/catalogModalitiesConfig.js';

export function SpecialtiesPage() {
  return <CatalogModalitiesPage config={HEALTH_CATALOG_MODALITIES_CONFIG} />;
}