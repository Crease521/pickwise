import type { Category } from '../types';

/** 数据版本距今天数，用来判断价格是否可能已变 */
export function monthsSince(version: string): number {
  const [year, month] = version.split('-').map(Number);
  if (!year || !month) return 0;
  const then = new Date(year, month - 1, 1).getTime();
  const now = Date.now();
  return Math.max(0, Math.floor((now - then) / (1000 * 60 * 60 * 24 * 30.4)));
}

export interface Freshness {
  total: number;
  /** 已核价且不超过 6 个月的机型数 */
  fresh: number;
  /** 尚未核价，或核价已超过 6 个月的机型数 */
  stale: number;
  /** 最早一次核价的月份，用于说明最旧的数据来自何时 */
  oldest?: string;
}

/**
 * 价格时效按机型统计，而不是按品类。
 * 一个品类里 8 款机型可能分批核价：整体打一个日期只能二选一——
 * 要么谎称全都新鲜，要么让已核过价的机型陪着没核的一起挂警告。
 */
export function freshness(category: Category, thresholdMonths = 6): Freshness {
  let fresh = 0;
  let stale = 0;
  let oldest: string | undefined;
  for (const model of category.models) {
    const at = model.priceCheckedAt;
    if (!at || monthsSince(at) > thresholdMonths) {
      stale += 1;
    } else {
      fresh += 1;
    }
    if (at && (!oldest || at < oldest)) oldest = at;
  }
  return { total: category.models.length, fresh, stale, oldest };
}
