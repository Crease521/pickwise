// 推荐引擎的行为测试：这些断言就是产品承诺，改算法时必须一起改。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { recommend, normalizeWeights } from '../src/engine/recommend.ts';
import { freshness } from '../src/engine/freshness.ts';
import { usedPriceHint } from '../src/engine/used-price.ts';
import { effectivePrice, priceBasis } from '../src/engine/effective-price.ts';
import { explainWhyNot } from '../src/engine/why-not.ts';

const load = (name) =>
  JSON.parse(readFileSync(new URL(`../data/categories/${name}.json`, import.meta.url), 'utf8'));

const phones = load('phones');
const laptops = load('laptops');
const headphones = load('headphones');
const tablets = load('tablets');
const all = [phones, laptops, headphones, tablets];

const base = { budget: 5000, profiles: ['daily'], features: [], brands: [] };

test('权重归一化后总和为 1', () => {
  for (const category of all) {
    const weights = normalizeWeights(category, [category.fallbackProfile]);
    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(total - 1) < 1e-9, `${category.id} 权重和 ${total}`);
  }
});

test('选两个场景时权重仍然归一化，且两个场景都被照顾到', () => {
  const weights = normalizeWeights(phones, ['gaming', 'photo']);
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
  // 游戏偏性能和屏幕，拍照偏影像，各自都应保留可观权重
  assert.ok(weights.performance > 0.15, `性能权重 ${weights.performance}`);
  assert.ok(weights.camera > 0.15, `影像权重 ${weights.camera}`);
});

test('未知场景退化为等权，不会抛错', () => {
  const weights = normalizeWeights(phones, ['不存在的场景']);
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
});

test('超预算的机型不会出现在推荐里，而是进"差一点"', () => {
  const result = recommend(phones, { ...base, budget: 2600 });
  for (const item of result.picked) {
    assert.ok(item.model.price <= 2600 * 1.12, `${item.model.name} 不该入选`);
  }
  assert.ok(result.nearMiss.some((n) => /超出预算/.test(n.reason)));
  assert.ok(!result.nearMiss.every((n) => n.model.price <= 2600));
});

test('严格预算和弹性预算各自包含上限，旧作答继续使用弹性预算', () => {
  const original = phones.models[0];
  const category = {
    ...phones,
    models: [2000, 2000.05, 2240, 2241].map((price) => ({
      ...original,
      id: String(price),
      price,
      streetPrice: undefined,
    })),
  };
  const answers = { ...base, budget: 2000, purchaseMode: 'new' };
  const strict = recommend(category, { ...answers, allowOverBudget: false });
  assert.deepEqual(strict.picked.map(({ model }) => model.price), [2000]);
  assert.ok(strict.nearMiss.some(({ reason }) => reason === '超出预算 ¥0.05'));
  assert.ok(strict.nearMiss.some(({ reason }) => reason === '超出预算 ¥240'));

  const flexible = recommend(category, { ...answers, allowOverBudget: true });
  assert.deepEqual(flexible.picked.map(({ model }) => model.price), [2000, 2000.05, 2240]);
  assert.deepEqual(recommend(category, answers), flexible);
});

test('硬性要求是硬筛：缺一项就出局', () => {
  const result = recommend(phones, {
    ...base,
    budget: 10000,
    features: ['satellite'],
  });
  for (const item of result.picked) {
    assert.ok(item.model.features.includes('satellite'));
  }
  const excluded = result.nearMiss.filter((n) => /没有/.test(n.reason));
  assert.ok(excluded.length > 0, '应该有因缺少卫星通信被排除的机型');
});

test('换了场景，排序会变——这是"按用途推荐"的核心', () => {
  // 用合成数据测引擎，避免依赖真实数据的具体排名（真实数据会随维护变化）
  const synthetic = {
    id: 'test',
    name: '测试品类',
    tagline: '',
    icon: '',
    dataVersion: '2025-01',
    currency: 'CNY',
    budget: { min: 100, max: 10000, step: 100, default: 5000, presets: [] },
    axes: [
      { id: 'performance', label: '性能', hint: '' },
      { id: 'camera', label: '拍照', hint: '' },
    ],
    profiles: [
      { id: 'gaming', label: '游戏', desc: '', weights: { performance: 1 } },
      { id: 'photo', label: '拍照', desc: '', weights: { camera: 1 } },
    ],
    fallbackProfile: 'gaming',
    features: [],
    models: [
      {
        id: 'perf-king',
        name: '性能机',
        brand: 'A',
        price: 5000,
        priceNote: '',
        released: '2025-01',
        scores: { performance: 95, camera: 60 },
        features: [],
        fitFor: '',
        notFor: '',
        pros: ['', ''],
        cons: ['', ''],
        specs: [],
      },
      {
        id: 'camera-king',
        name: '影像机',
        brand: 'B',
        price: 5000,
        priceNote: '',
        released: '2025-01',
        scores: { performance: 60, camera: 95 },
        features: [],
        fitFor: '',
        notFor: '',
        pros: ['', ''],
        cons: ['', ''],
        specs: [],
      },
    ],
  };

  const gaming = recommend(synthetic, { ...base, profiles: ['gaming'] });
  const photo = recommend(synthetic, { ...base, profiles: ['photo'] });
  assert.equal(gaming.picked[0].model.id, 'perf-king');
  assert.equal(photo.picked[0].model.id, 'camera-king');

  // 同时选两个场景时，两者分数应当接近（权重被摊平）
  const both = recommend(synthetic, { ...base, profiles: ['gaming', 'photo'] });
  const gap = Math.abs(both.picked[0].match - both.picked[1].match);
  assert.ok(gap < 20, `双场景下不该过度偏向某一边，实际差距 ${gap}`);
});

test('品牌偏好是加分项，不会把其他品牌全砍掉', () => {
  const noBrand = recommend(phones, { ...base, budget: 6000, profiles: ['daily'] });
  const withBrand = recommend(phones, {
    ...base,
    budget: 6000,
    profiles: ['daily'],
    brands: ['苹果'],
  });
  assert.ok(withBrand.picked.length > 1);
  assert.ok(withBrand.picked.some((p) => p.model.brand !== '苹果'));
  const appleRank = withBrand.picked.findIndex((p) => p.model.brand === '苹果');
  const appleRankBefore = noBrand.picked.findIndex((p) => p.model.brand === '苹果');
  if (appleRankBefore >= 0) {
    assert.ok(appleRank <= appleRankBefore, '偏好品牌应该排名上升，不该下降');
  }
});

test('每款结果都带可解释信息：强项、短板或缺点、加减分明细', () => {
  for (const category of all) {
    const result = recommend(category, {
      budget: category.budget.default,
      profiles: [category.fallbackProfile],
      features: [],
      brands: [],
    });
    assert.ok(result.picked.length > 0, `${category.id} 没推荐出东西`);
    for (const item of result.picked) {
      assert.ok(item.strengths.length > 0, `${item.model.name} 没有强项说明`);
      assert.ok(item.model.cons.length >= 2);
      assert.ok(Array.isArray(item.adjustments));
      assert.ok(item.match > 0 && item.match <= 99, `${item.model.name} 匹配度 ${item.match}`);
      assert.ok(Math.abs(item.match - item.baseScore) <= 8, '修正幅度不该超过 ±11 分');
    }
    // 结果必须按匹配度降序
    for (let i = 1; i < result.picked.length; i += 1) {
      assert.ok(result.picked[i - 1].match >= result.picked[i].match);
    }
  }
});

test('预算极低时不硬凑，如实返回空推荐 + 差一点', () => {
  const result = recommend(phones, { ...base, budget: 500 });
  assert.equal(result.picked.length, 0);
  assert.ok(result.nearMiss.length > 0);
});

test('相同输入结果稳定（纯函数，无随机）', () => {
  const a = recommend(laptops, { budget: 8000, profiles: ['office'], features: [], brands: [] });
  const b = recommend(laptops, { budget: 8000, profiles: ['office'], features: [], brands: [] });
  assert.deepEqual(
    a.picked.map((p) => p.model.id),
    b.picked.map((p) => p.model.id),
  );
});

test('场景隐含要求会过滤候选，且不会给出空结果', () => {
  const cat = {
    id: 't', name: '测试', fallbackProfile: 'gaming', dataVersion: '2026-12',
    axes: [{ id: 'performance', label: '性能' }],
    profiles: [{ id: 'gaming', label: '打游戏', weights: { performance: 1 }, requires: ['dgpu'] }],
    features: [{ id: 'dgpu', label: '独立显卡' }],
    budget: { min: 0, max: 99999, step: 100, default: 8000, presets: [] },
    models: [
      { id: 'light', name: '核显轻薄本', brand: 'X', price: 6000, priceNote: '', released: '2026',
        scores: { performance: 95 }, features: [], fitFor: '', notFor: '', pros: [], cons: [], specs: [] },
      { id: 'game', name: '游戏本', brand: 'Y', price: 7000, priceNote: '', released: '2026',
        scores: { performance: 70 }, features: ['dgpu'], fitFor: '', notFor: '', pros: [], cons: [], specs: [] },
    ],
  };
  const answers = { budget: 8000, profiles: ['gaming'], features: [], brands: [] };
  const r = recommend(cat, answers);

  // 核显本性能分更高，但"打游戏"必须带独显，所以它不该出现在推荐里
  assert.deepEqual(r.picked.map((p) => p.model.id), ['game']);
  assert.equal(r.profileRequirement.applied, true);
  assert.deepEqual(r.profileRequirement.labels, ['独立显卡']);

  // 预算只够核显本时，放弃这条筛选，让核显本回到结果里，
  // 而不是返回空列表（否则用户看到的是"什么都没有"，而不是"这个预算没有游戏本"）
  const poor = recommend(cat, { ...answers, budget: 5500 });
  assert.equal(poor.profileRequirement.applied, false);
  assert.deepEqual(poor.picked.map((p) => p.model.id), ['light']);
});

test('二手能参与排序：都看时按更便宜的那方式计价', () => {
  const cat = {
    id: 't', name: '测试', fallbackProfile: 'p', dataVersion: '2026-12',
    axes: [{ id: 'performance', label: '性能' }],
    profiles: [{ id: 'p', label: '场景', weights: { performance: 1 } }],
    features: [],
    budget: { min: 0, max: 99999, step: 100, default: 5000, presets: [] },
    models: [
      // 全新 3,000 / 二手 1,500
      { id: 'old', name: '老旗舰', brand: 'A', price: 3000, priceNote: '', released: '2024',
        scores: { performance: 90 }, features: [], fitFor: '', notFor: '', pros: [], cons: [], specs: [],
        usedPrice: { low: 1400, high: 1500, grade: '95新', checkedAt: '2026-12' } },
      // 全新 2,200，无二手数据
      { id: 'newish', name: '新中端', brand: 'B', price: 2200, priceNote: '', released: '2026',
        scores: { performance: 80 }, features: [], fitFor: '', notFor: '', pros: [], cons: [], specs: [] },
    ],
  };
  const base = { budget: 2000, profiles: ['p'], features: [], brands: [] };

  // 只要全新：老旗舰 3,000 超预算，只有新中端
  const onlyNew = recommend(cat, { ...base, purchaseMode: 'new' });
  assert.deepEqual(onlyNew.picked.map((x) => x.model.id), ['newish']);

  // 都看：老旗舰按二手 1,500 算，进预算且分更高
  const any = recommend(cat, { ...base, purchaseMode: 'any' });
  assert.deepEqual(any.picked.map((x) => x.model.id), ['old', 'newish']);

  // 只看二手：没有二手数据的机型不参与
  const onlyUsed = recommend(cat, { ...base, purchaseMode: 'used' });
  assert.deepEqual(onlyUsed.picked.map((x) => x.model.id), ['old']);
  assert.ok(onlyUsed.nearMiss.some((n) => n.model.id === 'newish'), '无二手报价的进差一点');

  const noUsedQuote = recommend(cat, { ...base, purchaseMode: 'used', brands: ['B'] });
  assert.deepEqual(noUsedQuote.brandFallback.requested, ['B']);
  assert.equal(noUsedQuote.brandFallback.cheapest, undefined);

  const strict = recommend(cat, { ...base, purchaseMode: 'any', allowOverBudget: false });
  assert.deepEqual(strict.picked.map(({ model }) => model.id), ['old']);

  // 计价口径
  assert.deepEqual(priceBasis(cat.models[0], 'any'), { value: 1500, basis: 'used' });
  assert.deepEqual(priceBasis(cat.models[0], 'new'), { value: 3000, basis: 'new' });
  assert.deepEqual(priceBasis(cat.models[1], 'any'), { value: 2200, basis: 'new' });
});

test('勾了品牌，该品牌必须排在前面', () => {
  const cat = {
    id: 't', name: '测试', fallbackProfile: 'p', dataVersion: '2026-12',
    axes: [{ id: 'performance', label: '性能' }],
    profiles: [{ id: 'p', label: '场景', weights: { performance: 1 } }],
    features: [],
    budget: { min: 0, max: 99999, step: 100, default: 5000, presets: [] },
    models: [
      { id: 'a', name: '别家高分', brand: '小米', price: 4000, priceNote: '', released: '2026',
        scores: { performance: 98 }, features: [], fitFor: '', notFor: '', pros: [], cons: [], specs: [] },
      { id: 'b', name: '苹果低分', brand: '苹果', price: 4000, priceNote: '', released: '2026',
        scores: { performance: 70 }, features: [], fitFor: '', notFor: '', pros: [], cons: [], specs: [] },
    ],
  };
  const r = recommend(cat, { budget: 5000, profiles: ['p'], features: [], brands: ['苹果'] });
  assert.equal(r.picked[0].model.id, 'b', '选中的品牌排第一，即使分数更低');
  assert.equal(r.picked[1].model.id, 'a', '其他品牌接在后面，不是被删掉');
  assert.equal(r.brandFallback, undefined);

  // 预算内买不到所选品牌时，要明说差多少钱，而不是默默换品牌
  const cat2 = { ...cat, models: [{ ...cat.models[1], price: 9000 }, cat.models[0]] };
  const r2 = recommend(cat2, { budget: 5000, profiles: ['p'], features: [], brands: ['苹果'] });
  assert.equal(r2.picked[0].model.id, 'a', '退回到其他品牌');
  assert.ok(r2.brandFallback, '必须带出品牌回退说明');
  assert.equal(r2.brandFallback.cheapest.name, '苹果低分');
  assert.equal(r2.brandFallback.cheapest.gap, 4000);
});

test('备选要能说清输在哪，而不是只报个百分比', () => {
  const mk = (id, name, price, match, cs) => ({
    model: { id, name, brand: 'B', price, priceNote: '', released: '2026',
      scores: {}, features: [], fitFor: '', notFor: '', pros: [], cons: [], specs: [] },
    match, baseScore: match,
    contributions: cs.map(([axisId, label, points, weight]) => ({ axisId, label, points, score: points / weight, weight })),
    strengths: [], weaknesses: [], adjustments: [],
  });

  const top = mk('a', 'A', 3000, 90, [['battery', '续航', 25, 0.25], ['camera', '影像', 20, 0.2], ['portability', '便携', 10, 0.12]]);
  const second = mk('b', 'B', 2600, 86, [['battery', '续航', 18, 0.25], ['camera', '影像', 18, 0.2], ['portability', '便携', 12, 0.12]]);

  const why = explainWhyNot(top, second);
  assert.equal(why.matchGap, 4);
  // 续航差 7 分，是最大短板，必须被点出来
  assert.equal(why.weaker[0].label, '续航');
  // 便携反超但权重低，要说明"补不回来"
  assert.match(why.text, /便携比它强/);
  assert.match(why.text, /补不回来/);
  // 便宜 400，超过 5%，应当提及
  assert.match(why.text, /便宜 ¥400/);

  top.model.usedPrice = { low: 1400, high: 1500 };
  second.model.streetPrice = { typical: 2300 };
  const any = explainWhyNot(top, second, 'any');
  assert.equal(any.priceGap, 800);
  assert.match(any.text, /还贵 ¥800/);

  // 完全并列时不该硬编一个理由
  assert.equal(explainWhyNot(top, mk('c', 'C', 3000, 90, [['battery', '续航', 25, 0.25]])), null);
});

test('预算按实际到手价筛，不按官方标价', () => {
  const cat = {
    id: 't', name: '测试', fallbackProfile: 'p', dataVersion: '2026-12',
    axes: [{ id: 'performance', label: '性能' }],
    profiles: [{ id: 'p', label: '场景', weights: { performance: 1 } }],
    features: [],
    budget: { min: 0, max: 99999, step: 100, default: 5500, presets: [] },
    models: [
      // 标价 5,999 超预算，但国补后 5,199 买得到
      { id: 'a', name: '标价高到手低', brand: 'X', price: 5999, priceNote: '', released: '2026',
        scores: { performance: 90 }, features: [], fitFor: '', notFor: '', pros: [], cons: [], specs: [],
        streetPrice: { typical: 5199, checkedAt: '2026-12' } },
      // 没有到手价，按标价算，超预算
      { id: 'b', name: '持平', brand: 'Y', price: 6200, priceNote: '', released: '2026',
        scores: { performance: 80 }, features: [], fitFor: '', notFor: '', pros: [], cons: [], specs: [] },
    ],
  };
  const r = recommend(cat, { budget: 5500, profiles: ['p'], features: [], brands: [] });
  assert.deepEqual(r.picked.map((x) => x.model.id), ['a'], '到手价买得起就该入选');
  assert.equal(r.nearMiss[0].model.id, 'b');

  assert.equal(effectivePrice(cat.models[0]), 5199);
  assert.equal(effectivePrice(cat.models[1]), 6200, '没填到手价就退回标价');
});

test('二手劝退以到手价为基准', () => {
  const base = { id: 'x', name: 'X', brand: 'B', priceNote: '', released: '2026',
    scores: {}, features: [], fitFor: '', notFor: '', pros: [], cons: [], specs: [] };
  // 标价 1,899、国补后 1,163；二手 1,000 ~ 1,200
  // 若按标价算，省 37% 显得划算；按到手价算只省 0-14%，应当劝退
  const hint = usedPriceHint({
    ...base, price: 1899,
    streetPrice: { typical: 1163, checkedAt: '2026-12' },
    usedPrice: { low: 950, high: 1200, grade: '9新', checkedAt: '2026-12' },
  });
  assert.equal(hint.tone, 'bad');
});

test('二手价只判断值不值，不参与排序', () => {
  const base = { id: 'x', name: 'X', brand: 'B', priceNote: '', released: '2026',
    scores: {}, features: [], fitFor: '', notFor: '', pros: [], cons: [], specs: [] };

  // 省得多：值得考虑
  const worth = usedPriceHint({ ...base, price: 3000, usedPrice: { low: 1500, high: 1800, grade: '95 新', checkedAt: '2026-12' } });
  assert.equal(worth.tone, 'ok');
  assert.match(worth.text, /省约 ¥1,200（40%）/);

  // 只省 10%：明确劝退，而不是含糊地说"能省一点"
  const barely = usedPriceHint({ ...base, price: 3000, usedPrice: { low: 2600, high: 2700, grade: '99 新', checkedAt: '2026-12' } });
  assert.equal(barely.tone, 'bad');
  assert.match(barely.text, /不值得/);

  // 二手比全新还贵（清仓新机低于二手均价，真实发生过）
  const inverted = usedPriceHint({ ...base, price: 2583, usedPrice: { low: 2400, high: 2600, grade: '95 新', checkedAt: '2026-12' } });
  assert.equal(inverted.tone, 'bad');
  assert.match(inverted.text, /没有买二手的理由/);

  // 没填二手价就不显示，不能造一个空提示
  assert.equal(usedPriceHint({ ...base, price: 3000 }), null);
});

test('价格时效按机型统计，不按品类一刀切', () => {
  const base = { models: [], axes: [], profiles: [], features: [], dataVersion: '2025-01' };
  const mk = (id, at) => ({ id, name: id, brand: 'B', price: 100, priceNote: '', released: '2026-01',
    scores: {}, features: [], fitFor: '', notFor: '', pros: [], cons: [], specs: [], priceCheckedAt: at });

  const mixed = { ...base, models: [mk('a', '2026-12'), mk('b', '2025-01'), mk('c', '2026-12'), mk('d', undefined)] };
  const f = freshness(mixed);
  assert.equal(f.total, 4);
  assert.equal(f.fresh, 2, '两款近期核过');
  assert.equal(f.stale, 2, '一款过期、一款从未核过');
  assert.equal(f.oldest, '2025-01');

  // 全部未核价时，不能假装新鲜
  const none = { ...base, models: [mk('x', undefined), mk('y', undefined)] };
  assert.equal(freshness(none).fresh, 0);
  assert.equal(freshness(none).stale, 2);
});

test('四个品类的数据都能跑出结果且不缺评分', () => {
  for (const category of all) {
    for (const model of category.models) {
      for (const axis of category.axes) {
        assert.equal(
          typeof model.scores[axis.id],
          'number',
          `${category.id} / ${model.name} 缺 ${axis.id}`,
        );
      }
    }
    // 耳机场景里缺降噪这种极端情况也要能算：取最便宜的也应有结果
    const result = recommend(category, {
      budget: category.budget.max,
      profiles: [category.profiles[0].id],
      features: [],
      brands: [],
    });
    assert.ok(result.picked.length >= 1);
  }
});
