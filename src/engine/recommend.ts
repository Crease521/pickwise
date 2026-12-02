import type {
  Answers,
  BrandFallback,
  PurchaseMode,
  Category,
  Contribution,
  Model,
  NearMiss,
  RecommendResult,
  Recommendation,
} from '../types';
import { priceBasis } from './effective-price.ts';

/** 用户允许放宽预算时，最多增加 12%。 */
export const BUDGET_TOLERANCE = 0.12;

export function budgetLimit(budget: number, allowOverBudget = true): number {
  return allowOverBudget ? Number((budget + budget * BUDGET_TOLERANCE).toFixed(2)) : budget;
}
/** 品牌偏好是"软加分"，不硬砍，因为很多人本来就想换品牌试试 */
const BRAND_BONUS = 4;
/**
 * 性价比加减分上限（±）。
 * 刻意压得很低：它只该在场景分接近时当"平分裁决"，不能盖过"用途"本身。
 * 早先设 ±6 时，价格便宜 200 块就能把更契合用途的机型压下去，推荐会变得不可解释。
 */
const VALUE_BONUS_CAP = 3;
/** 结果页最多展示几款 */
/**
 * 展示几款。原先 3 款：库里只有十款时够用，补齐到二十多款之后，
 * 前三名往往只是同一价位段的三款，用户会觉得"选择面就这么窄"。
 */
const MAX_RESULTS = 5;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/**
 * 把选中的场景画像合并成一份归一化的轴权重表。
 * 选了两个场景（比如"打游戏"+"拍照"）时权重会叠加，所以两个诉求都照顾得到。
 */
export function normalizeWeights(
  category: Category,
  profileIds: string[],
): Record<string, number> {
  const ids = profileIds.length > 0 ? profileIds : [category.fallbackProfile];
  const raw: Record<string, number> = {};
  for (const axis of category.axes) raw[axis.id] = 0;

  let matched = 0;
  for (const id of ids) {
    const profile = category.profiles.find((p) => p.id === id);
    if (!profile) continue;
    matched += 1;
    for (const [axisId, weight] of Object.entries(profile.weights)) {
      if (axisId in raw && Number.isFinite(weight) && weight > 0) raw[axisId] += weight;
    }
  }

  const total = Object.values(raw).reduce((sum, w) => sum + w, 0);

  // 兜底：画像缺失或权重全为 0 时退化成等权，保证永远能出结果
  if (matched === 0 || total <= 0) {
    const equal = 1 / category.axes.length;
    const result: Record<string, number> = {};
    for (const axis of category.axes) result[axis.id] = equal;
    return result;
  }

  const result: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) result[k] = v / total;
  return result;
}

function contributionsOf(
  category: Category,
  model: Model,
  weights: Record<string, number>,
): Contribution[] {
  return category.axes.map((axis) => {
    const score = clamp(model.scores[axis.id] ?? 50, 0, 100);
    const weight = weights[axis.id] ?? 0;
    return { axisId: axis.id, label: axis.label, score, weight, points: score * weight };
  });
}

const baseOf = (list: Contribution[]) => list.reduce((sum, c) => sum + c.points, 0);

/** 把一批候选项按"分/元"的比值排成 0-1 的百分位，用来判断性价比 */
function valuePercentiles(
  scored: { model: Model; base: number }[],
  mode: PurchaseMode,
): Map<string, number> {
  const map = new Map<string, number>();
  if (scored.length < 3) return map;
  const ratios = scored
    .map((s) => {
      // 每元买到多少分，按实际到手价算 —— 用标价会让国补机型显得不划算
      const spend = priceBasis(s.model, mode).value;
      return { id: s.model.id, ratio: spend > 0 ? s.base / spend : 0 };
    })
    .sort((a, b) => a.ratio - b.ratio);
  ratios.forEach((r, index) => map.set(r.id, (index + 0.5) / ratios.length));
  return map;
}

function missingFeatures(category: Category, model: Model, wanted: string[]): string[] {
  if (wanted.length === 0) return [];
  return wanted
    .filter((id) => !model.features.includes(id))
    .map((id) => category.features.find((f) => f.id === id)?.label ?? id);
}

/**
 * 核心推荐流程：
 *   1) 硬筛：超预算 / 缺硬性要求 → 进"差一点"名单，并写清差在哪
 *   2) 打分：场景权重 × 各轴得分
 *   3) 修正：品牌偏好软加分、同价位性价比加减分
 *   4) 产出可解释的结果（每款都带上"为什么"和"短板在哪"）
 */
export function recommend(category: Category, answers: Answers): RecommendResult {
  const weights = normalizeWeights(category, answers.profiles);
  const budgetCap = budgetLimit(answers.budget, answers.allowOverBudget);

  /**
   * 场景隐含要求：例如"重度游戏"必须带独显。
   * 不满足的机型直接不参与排序——把核显轻薄本排进游戏推荐，
   * 比"预算内没有游戏本"更伤人。但若预算内一台都不满足，就放弃这条筛选，
   * 由"差一点入选"告诉用户差在哪，而不是给一个空结果。
   */
  const requiredByProfile = [
    ...new Set(
      answers.profiles.flatMap(
        (id) => category.profiles.find((p) => p.id === id)?.requires ?? [],
      ),
    ),
  ];
  const requirementLabels = requiredByProfile.map(
    (id) => category.features.find((f) => f.id === id)?.label ?? id,
  );

  /**
   * 顺序很重要：先按预算和用户勾选的硬性要求分池，再套场景隐含要求。
   * 反过来的话，"预算内买不到独显本"会被误判成"已按独显筛选"，
   * 结果是返回空推荐而不是告诉用户预算不够。
   */
  const blocked: { model: Model; reason: string }[] = [];
  const eligible: Model[] = [];
  for (const model of category.models) {
    // 只看二手时，没有二手数据的机型无法参与——不能拿新机价冒充
    if (answers.purchaseMode === 'used' && !model.usedPrice) {
      blocked.push({ model, reason: '暂无二手报价' });
      continue;
    }
    const spend = priceBasis(model, answers.purchaseMode).value;
    if (spend > budgetCap) {
      const gap = (spend - answers.budget).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
      blocked.push({ model, reason: `超出预算 ¥${gap}` });
      continue;
    }
    const missing = missingFeatures(category, model, answers.features);
    if (missing.length > 0) {
      blocked.push({ model, reason: `没有「${missing.join('、')}」` });
      continue;
    }
    eligible.push(model);
  }

  let pool = eligible;
  let profileRequirementApplied = false;
  if (requiredByProfile.length > 0) {
    const strict = eligible.filter((m) =>
      requiredByProfile.every((id) => m.features.includes(id)),
    );
    if (strict.length > 0) {
      pool = strict;
      profileRequirementApplied = true;
    }
  }

  const qualified: { model: Model; base: number; contributions: Contribution[] }[] = [];
  for (const model of pool) {
    const contributions = contributionsOf(category, model, weights);
    qualified.push({ model, base: baseOf(contributions), contributions });
  }

  const percentiles = valuePercentiles(qualified, answers.purchaseMode ?? 'new');

  const scored: Recommendation[] = qualified.map(({ model, base, contributions }) => {
    const adjustments: { label: string; delta: number }[] = [];

    const pct = percentiles.get(model.id);
    if (pct !== undefined) {
      const delta = (pct - 0.5) * 2 * VALUE_BONUS_CAP;
      if (Math.abs(delta) >= 0.5) {
        adjustments.push({
          label: delta > 0 ? '同价位里更能打，性价比加分' : '同类产品里有更划算的选择',
          delta,
        });
      }
    }

    if (answers.brands.includes(model.brand)) {
      adjustments.push({ label: `符合你偏好的品牌（${model.brand}）`, delta: BRAND_BONUS });
    }

    const bonus = adjustments.reduce((sum, a) => sum + a.delta, 0);
    const match = clamp(base + bonus, 0, 99);

    // 权重排前 40% 且分数不低的轴 = 强项；权重不低但分数垫底的 = 短板
    const byWeight = [...contributions].sort((a, b) => b.weight - a.weight);
    const strengths = byWeight.filter((c) => c.weight >= 0.12 && c.score >= 72).slice(0, 3);
    const weaknesses = byWeight
      .filter((c) => c.weight >= 0.12 && c.score < 70)
      .sort((a, b) => a.score - b.score)
      .slice(0, 2);

    return {
      model,
      match: Math.round(match * 10) / 10,
      baseScore: Math.round(base * 10) / 10,
      contributions,
      strengths: strengths.length > 0 ? strengths : byWeight.slice(0, 2),
      weaknesses,
      adjustments,
    };
  });

  /**
   * 品牌：用户勾了品牌就是明确约束，不是"同等条件下加分"。
   * 先在同品牌内按匹配度排，再把其他品牌接在后面；
   * 这样即便别家分数更高，也不会把用户已经选定的品牌挤下去。
   */
  const byMatch = (a: { match: number; model: Model }, b: { match: number; model: Model }) =>
    b.match - a.match ||
    priceBasis(a.model, answers.purchaseMode).value -
      priceBasis(b.model, answers.purchaseMode).value;
  const wantedBrands = answers.brands;
  const preferred = scored.filter((r) => wantedBrands.includes(r.model.brand)).sort(byMatch);
  const others = scored.filter((r) => !wantedBrands.includes(r.model.brand)).sort(byMatch);
  scored.length = 0;
  scored.push(...preferred, ...others);

  const best = scored[0]?.match ?? 0;
  const nearMiss: NearMiss[] = blocked
    .map(({ model, reason }) => {
      const contributions = contributionsOf(category, model, weights);
      const base = baseOf(contributions);
      return { model, reason, gap: Math.round((best - base) * 10) / 10 };
    })
    .sort((a, b) => a.gap - b.gap)
    .slice(0, 3);

  /**
   * 勾了品牌但预算内一台都不合格时，不能默默换成别家——
   * 要告诉用户"你选的品牌差多少钱"，让他自己决定加预算还是换品牌。
   */
  let brandFallback: BrandFallback | undefined;
  if (wantedBrands.length > 0 && preferred.length === 0) {
    const cheap = category.models
      .filter((m) => wantedBrands.includes(m.brand) && (answers.purchaseMode !== 'used' || m.usedPrice))
      .sort(
        (a, b) =>
          priceBasis(a, answers.purchaseMode).value - priceBasis(b, answers.purchaseMode).value,
      );
    brandFallback = { requested: wantedBrands };
    const [cheapest] = cheap;
    if (cheapest) {
      const price = priceBasis(cheapest, answers.purchaseMode).value;
      brandFallback.cheapest = {
        name: cheapest.name,
        price,
        gap: Number((price - answers.budget).toFixed(2)),
      };
    }
  }

  return {
    picked: scored.slice(0, MAX_RESULTS),
    brandFallback,
    nearMiss,
    profileRequirement:
      requiredByProfile.length > 0
        ? { labels: requirementLabels, applied: profileRequirementApplied }
        : undefined,
    screenedOut: category.models.length - pool.length,
    dataVersion: category.dataVersion,
  };
}

/** 结果页的一句话结论，比如"这 3 款能满足你 85% 的需求" */
export function verdict(result: RecommendResult): string {
  if (result.picked.length === 0) {
    return '暂时没有符合条件的机型';
  }
  const top = result.picked[0];
  return `优先推荐 ${top.model.name}`;
}
