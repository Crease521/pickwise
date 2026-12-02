import type { Model } from '../types';

/**
 * 差价低于这个比例就不建议买二手：
 * 省下的钱抵不过失去保修、电池损耗和验机的时间成本。
 */
export const USED_WORTH_IT_PCT = 0.15;

export interface UsedHint {
  /** ok = 值得考虑；bad = 明确劝退 */
  tone: 'ok' | 'bad';
  text: string;
}

/**
 * 二手价不参与排序，只回答一个问题：为省钱买二手值不值。
 * 差价算的是「全新最低价 − 二手最高价」，即最保守的节省额，
 * 免得拿全新原价对比二手低价，把省钱额度吹大。
 */
export function usedPriceHint(model: Model): UsedHint | null {
  const used = model.usedPrice;
  if (!used) return null;

  const save = model.price - used.high;
  const pct = Math.round((save / model.price) * 100);

  if (save <= 0) {
    return { tone: 'bad', text: `二手价已接近全新（${used.grade}），没有省钱空间` };
  }
  if (pct < USED_WORTH_IT_PCT * 100) {
    return {
      tone: 'bad',
      text: `二手 ${used.grade} 约 ¥${used.low.toLocaleString()}-${used.high.toLocaleString()}，只省 ${pct}%——不值得为这点差价放弃保修`,
    };
  }
  return {
    tone: 'ok',
    text: `二手 ${used.grade} 约 ¥${used.low.toLocaleString()}-${used.high.toLocaleString()}，省约 ¥${save.toLocaleString()}（${pct}%）`,
  };
}
