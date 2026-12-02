import type { Model, PurchaseMode } from '../types';

export interface PriceBasis {
  /** 参与预算与性价比计算的金额 */
  value: number;
  /** 这个金额是按全新算的还是按二手算的 */
  basis: 'new' | 'used';
}

/**
 * 全新机该用多少钱算。
 * 有到手价用到手价，否则用标价——官方标价 5,999、国补后 5,199 的机型，
 * 对"预算 5,500"的用户是买得起的，只看标价会误筛。
 */
function newPrice(model: Model): number {
  return model.streetPrice?.typical ?? model.price;
}

/**
 * 某款机型在给定购买方式下，该用哪个价参与计算。
 *
 * - new：只认全新价
 * - used：只认二手价（没有二手数据的机型会被排除）
 * - any：谁便宜按谁算。二手取区间上限，保守估计，避免把省钱额度吹大
 *
 * 二手价代表的是"同样的东西花更少的钱"，所以它该参与排序——
 * 预算两千的人买不到像样的新机，却能买到一台二手旗舰，
 * 把二手只当装饰信息等于把正确答案藏起来。
 */
export function priceBasis(model: Model, mode: PurchaseMode = 'new'): PriceBasis {
  const fresh = newPrice(model);
  const used = model.usedPrice;

  if (mode === 'new' || !used) {
    return { value: fresh, basis: 'new' };
  }
  if (mode === 'used') {
    return { value: used.high, basis: 'used' };
  }
  // any：二手更便宜就按二手算
  return used.high < fresh
    ? { value: used.high, basis: 'used' }
    : { value: fresh, basis: 'new' };
}

/** 兼容旧调用：按全新价取 */
export function effectivePrice(model: Model): number {
  return priceBasis(model, 'new').value;
}

/** 是否单独核实过到手价；界面据此决定要不要把两个价格都写出来 */
export function hasStreetPrice(model: Model): boolean {
  return typeof model.streetPrice?.typical === 'number' && model.streetPrice.typical > 0;
}

export function priceLabel(model: Model, basis: PriceBasis['basis']): string {
  if (basis === 'used') return '二手估价上限';
  return hasStreetPrice(model) ? '全新参考到手价' : '全新参考价';
}
