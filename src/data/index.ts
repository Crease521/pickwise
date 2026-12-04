import type { Category } from '../types';

/** 该品类是否有可用的二手报价——没有的话不该给用户"只看二手"这个死胡同 */
export function hasUsedData(category: Category): boolean {
  return category.models.some((m) => m.usedPrice);
}

/** 数据版本距今天数，用来提示"价格可能已变" */
export { monthsSince, freshness } from '../engine/freshness';
export type { Freshness } from '../engine/freshness';

/** 从机型里反推出品牌列表，加新品牌不用改代码 */
export function brandsOf(category: Category): string[] {
  const seen = new Map<string, number>();
  for (const model of category.models) {
    seen.set(model.brand, (seen.get(model.brand) ?? 0) + 1);
  }
  return [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([brand]) => brand);
}
