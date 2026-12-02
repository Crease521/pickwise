import type { Model } from '../types';

/**
 * 判断预算和性价比时该用的价格。
 *
 * 官方标价 5,999、国补后 5,199 的机型，对"预算 5,500"的用户是买得起的；
 * 只看标价会把它误筛掉。反过来，二手划不划算也要跟到手价比，
 * 而不是跟一个谁都不会按原价买的标价比。
 */
export function effectivePrice(model: Model): number {
  return model.streetPrice?.typical ?? model.price;
}

/** 是否单独核实过到手价；界面据此决定要不要把两个价格都写出来 */
export function hasStreetPrice(model: Model): boolean {
  return typeof model.streetPrice?.typical === 'number' && model.streetPrice.typical > 0;
}
