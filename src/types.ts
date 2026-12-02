// 数据协议：所有品类共用同一套结构，前端不认识"手机"或"耳机"，
// 只认识 axes / profiles / features / models。加品类 = 加 JSON 文件。

/** 评分轴：一项 0-100 的主观综合分，由维护者按 docs/DATA_GUIDE.md 的评分手册打分 */
export interface Axis {
  /** 机器标识，model.scores 里的 key */
  id: string;
  /** 展示名，如"拍照" */
  label: string;
  /** 一句话向小白解释这个轴在评什么 */
  hint: string;
}

/** 使用场景画像：决定各评分轴的权重 */
/**
 * 实际到手价：算上国补、平台券、促销后大多数人的真实成交价。
 * 与 price（官方标价/参考价）分开存，因为两者常差 10-30%，
 * 混用会让预算筛选和"二手划不划算"的判断同时失真。
 */
export interface StreetPrice {
  /** 常见到手价（元） */
  typical: number;
  /** 优惠构成说明，如 "国补 15% 封顶 500" */
  note?: string;
  /** 最后核对月份（YYYY-MM） */
  checkedAt: string;
  /** 报价出处 */
  source?: string;
}

export interface UsedPrice {
  /** 常见成交价的低值（元） */
  low: number;
  /** 常见成交价的高值（元） */
  high: number;
  /** 成色与容量口径，如 "95 新 12+256" */
  grade: string;
  /** 最后核对月份（YYYY-MM） */
  checkedAt: string;
  /** 报价出处，便于日后复查 */
  source?: string;
}

export interface Profile {
  /**
   * 该场景隐含的硬性要求（如"重度游戏"必须带独显）。
   * 放在数据里而不是写死在引擎里，换品类不用改代码。
   */
  requires?: string[];
  id: string;
  label: string;
  /** 小白视角的描述，比如"每天通勤挤地铁，想安静一点" */
  desc: string;
  /** 权重表，会自动归一化，不必凑成 1 */
  weights: Record<string, number>;
}

/** 硬性要求（必选项），模型需在 features 里声明自己具备 */
export interface Feature {
  id: string;
  label: string;
  /** 选填：为什么有人需要它 */
  hint?: string;
}

export interface ModelLink {
  label: string;
  url: string;
}

export interface Model {
  id: string;
  /** 型号全名，如"小米 15" */
  name: string;
  brand: string;
  /** 参考价（元）。需要在 README 里承诺定期校准 */
  price: number;
  /** 价格对应哪个版本，如"12GB+256GB"，不写会被用户误解 */
  priceNote: string;
  /** 上市时间 YYYY-MM，用来提示"是否该等下一代" */
  released: string;
  /** 各评分轴得分 0-100，缺省轴按 50 处理 */
  scores: Record<string, number>;
  /** 具备的硬性要求 id */
  features: string[];
  /** 一句人话：这台机器最适合谁 */
  fitFor: string;
  /** 一句人话：什么人别买 */
  notFor: string;
  pros: string[];
  cons: string[];
  /** 参数速览，纯展示，不参与打分。3-5 条，用小白看得懂的单位 */
  specs: { label: string; value: string }[];
  /** 来源：评测/官方页，用于可信度追溯 */
  sources?: ModelLink[];
  /** 数据可信度标记，见 DATA_GUIDE */
  confidence?: 'high' | 'medium' | 'low';
  /** 该机型价格最后一次核对的月份（YYYY-MM）。缺省表示尚未核价。 */
  priceCheckedAt?: string;
  /**
   * 二手参考价。只用来展示"买二手能省多少"，不参与推荐排序：
   * 二手没有保修、电池有损耗、成色不可控，风险结构和全新机不同，
   * 要不要承担这个风险应该由用户自己决定，不该被算进匹配度。
   */
  usedPrice?: UsedPrice;
  /** 实际到手价。缺省表示该机型没有单独核实过到手价，按 price 计。 */
  streetPrice?: StreetPrice;
}

export interface Category {
  id: string;
  name: string;
  /** 首页卡片上的一句话定位 */
  tagline: string;
  /** emoji 图标，避免引入图标库 */
  icon: string;
  /** 数据版本 YYYY-MM，用于"数据可能过期"提醒 */
  dataVersion: string;
  currency: 'CNY';
  budget: {
    min: number;
    max: number;
    step: number;
    /** 默认值，通常取该品类主流预算 */
    default: number;
    /** 预算档位快捷按钮 */
    presets: { label: string; value: number }[];
  };
  axes: Axis[];
  profiles: Profile[];
  /** 没选场景时使用的兜底画像 id */
  fallbackProfile: string;
  features: Feature[];
  models: Model[];
}

/** 用户在问答页的作答 */
/** 购买方式：只看全新 / 都看（二手更便宜时按二手算）/ 只看二手 */
export type PurchaseMode = 'new' | 'any' | 'used';

export interface Answers {
  budget: number;
  /** 使用场景，1-2 个 */
  profiles: string[];
  /** 硬性要求 */
  features: string[];
  /** 品牌偏好；空数组表示不限品牌 */
  brands: string[];
  purchaseMode?: PurchaseMode;
}

export interface Contribution {
  axisId: string;
  label: string;
  /** 该轴实际贡献的分数（已乘权重） */
  points: number;
  score: number;
  weight: number;
}

export interface Recommendation {
  model: Model;
  /** 0-100 匹配度 */
  match: number;
  /** 去掉所有加减分前的纯加权分，用于对比表 */
  baseScore: number;
  contributions: Contribution[];
  /** 权重最高的三项，用于解释"为什么推荐它" */
  strengths: Contribution[];
  /** 权重不低但分数拉胯的项，即"短板" */
  weaknesses: Contribution[];
  /** 加分/扣分的明细，如"同价位性价比高 +4.2" */
  adjustments: { label: string; delta: number }[];
}

export interface NearMiss {
  model: Model;
  /** 差在哪，人话，如"超预算 ¥600" */
  reason: string;
  /** 差多少分 */
  gap: number;
}

export interface ProfileRequirement {
  /** 命中的要求名称，如 ["独立显卡"] */
  labels: string[];
  /** 是否真的用它做了筛选（预算内没有符合机型时会放弃筛选） */
  applied: boolean;
}

export interface BrandFallback {
  /** 用户勾选的品牌 */
  requested: string[];
  /** 该品牌里最便宜的一款（可能仍超预算） */
  cheapest?: { name: string; price: number; gap: number };
}

export interface RecommendResult {
  picked: Recommendation[];
  nearMiss: NearMiss[];
  profileRequirement?: ProfileRequirement;
  /** 勾了品牌但预算内没有合格机型时，用于如实说明 */
  brandFallback?: BrandFallback;
  /** 品类内被排除的机型总数，用于"共筛掉 N 款"的说明 */
  screenedOut: number;
  /** 数据版本提示 */
  dataVersion: string;
}
