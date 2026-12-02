import type { PurchaseMode, Recommendation } from '../types';
import { priceBasis } from './effective-price.ts';

export interface AxisDelta {
  axisId: string;
  label: string;
  /** 候选机型在该维度比第一名少/多贡献多少分（正数=落后） */
  delta: number;
  /** 该维度在本次场景里的权重，0-1 */
  weight: number;
}

export interface WhyNot {
  /** 匹配度差距 */
  matchGap: number;
  /** 落后最多的维度（最多 2 个） */
  weaker: AxisDelta[];
  /** 反而更强的维度（最多 1 个） */
  stronger: AxisDelta[];
  /** 价格差（正数=候选更贵） */
  priceGap: number;
  /** 一句话结论 */
  text: string;
}

const DROP_EPSILON = 0.5; // 小于半分不值得拿来解释，噪音

/**
 * 解释"为什么不是第一名"。
 *
 * 只讲用户能感知的差异：输了哪几项、输多少分、有没有反超项。
 * 刻意不罗列全部维度——三项全列出来等于没说，用户抓不住重点。
 */
export function explainWhyNot(
  top: Recommendation,
  candidate: Recommendation,
  mode?: PurchaseMode,
): WhyNot | null {
  const gap = Math.round((top.match - candidate.match) * 10) / 10;
  if (gap <= 0) return null; // 并列第一没有"为什么不是"

  const topByAxis = new Map(top.contributions.map((c) => [c.axisId, c]));

  const deltas: AxisDelta[] = [];
  for (const mine of candidate.contributions) {
    const rival = topByAxis.get(mine.axisId);
    if (!rival) continue;
    const delta = Math.round((rival.points - mine.points) * 10) / 10;
    if (Math.abs(delta) < DROP_EPSILON) continue;
    deltas.push({ axisId: mine.axisId, label: mine.label, delta, weight: mine.weight });
  }

  // 落后项按差距从大到小，反超项同理
  const weaker = deltas
    .filter((d) => d.delta > 0)
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 2);
  const stronger = deltas
    .filter((d) => d.delta < 0)
    .sort((a, b) => a.delta - b.delta)
    .slice(0, 1);

  if (weaker.length === 0) return null;

  const topPrice = priceBasis(top.model, mode).value;
  const priceGap = priceBasis(candidate.model, mode).value - topPrice;
  const fmt = (n: number) => Math.abs(n).toFixed(1);

  const parts: string[] = [];
  // 差不到 1 分时，页面上两个百分比是一样的，再说"低 0.x 分"会让人莫名其妙
  const head =
    gap < 1
      ? `和「${top.model.name}」基本打平（相差 ${gap} 分）`
      : `比「${top.model.name}」低 ${gap} 分`;
  parts.push(
    `${head}，主要差在 ${weaker
      .map((d) => `${d.label}（−${fmt(d.delta)} 分，权重 ${Math.round(d.weight * 100)}%）`)
      .join('、')}`,
  );

  if (stronger.length > 0) {
    const s = stronger[0];
    const lowWeight = s.weight < 0.15;
    parts.push(
      `${s.label}比它强 ${fmt(s.delta)} 分` +
        (lowWeight ? `，但这个场景里权重只有 ${Math.round(s.weight * 100)}%，补不回来` : ''),
    );
  }

  if (Math.abs(priceGap) >= topPrice * 0.05) {
    const amount = Math.abs(priceGap).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
    parts.push(priceGap > 0 ? `还贵 ¥${amount}` : `便宜 ¥${amount}`);
  }

  return {
    matchGap: gap,
    weaker,
    stronger,
    priceGap,
    text: `${parts.join('；')}。`,
  };
}
