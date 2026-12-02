import type { Category } from '../types';
import phones from '../../data/categories/phones.json';
import laptops from '../../data/categories/laptops.json';
import headphones from '../../data/categories/headphones.json';
import tablets from '../../data/categories/tablets.json';

// 顺序即首页卡片顺序。新增品类只需在这里 import 一行。
export const categories = [phones, laptops, headphones, tablets] as unknown as Category[];

export function getCategory(id: string): Category | undefined {
  return categories.find((c) => c.id === id);
}

/** 数据版本距今天数，用来提示"价格可能已变" */
export function monthsSince(version: string): number {
  const [year, month] = version.split('-').map(Number);
  if (!year || !month) return 0;
  const then = new Date(year, month - 1, 1).getTime();
  const now = Date.now();
  return Math.max(0, Math.floor((now - then) / (1000 * 60 * 60 * 24 * 30.4)));
}

/** 从机型里反推出品牌列表，加新品牌不用改代码 */
export function brandsOf(category: Category): string[] {
  const seen = new Map<string, number>();
  for (const model of category.models) {
    seen.set(model.brand, (seen.get(model.brand) ?? 0) + 1);
  }
  return [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([brand]) => brand);
}
