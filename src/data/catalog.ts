import { Capacitor } from '@capacitor/core';
import type { Category } from '../types';

const catalogPath = 'catalog/v1.json';
const hostedCatalog = `https://crease521.github.io/pickwise/${catalogPath}`;

export type CatalogState =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; categories: Category[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// 完整的品类、机型和字段校验由数据发布 CI 执行。
function isCatalogCategory(value: unknown): value is Category {
  if (!isRecord(value) || !isRecord(value.budget)) return false;
  const { budget } = value;
  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.dataVersion === 'string' &&
    typeof budget.min === 'number' &&
    typeof budget.max === 'number' &&
    typeof budget.step === 'number' &&
    typeof budget.default === 'number' &&
    Array.isArray(budget.presets) &&
    Array.isArray(value.axes) &&
    Array.isArray(value.profiles) &&
    Array.isArray(value.features) &&
    Array.isArray(value.models) &&
    value.models.length > 0
  );
}

export async function fetchCatalog(signal: AbortSignal): Promise<Category[]> {
  const url = Capacitor.isNativePlatform()
    ? hostedCatalog
    : new URL(catalogPath, document.baseURI);
  const response = await fetch(url, { cache: 'no-store', credentials: 'omit', signal });
  if (!response.ok) throw new Error(`Catalog request failed: ${response.status}`);

  const catalog: unknown = await response.json();
  if (
    !isRecord(catalog) ||
    catalog.schemaVersion !== 1 ||
    !Array.isArray(catalog.categories) ||
    catalog.categories.length === 0 ||
    !catalog.categories.every(isCatalogCategory)
  ) {
    throw new Error('Invalid catalog');
  }
  return catalog.categories;
}
