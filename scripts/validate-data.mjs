#!/usr/bin/env node
// 校验 data/categories/*.json，PR 提交时由 CI 自动跑。
// 报错信息要能直接告诉贡献者"哪个字段、错在哪、怎么改"。

import { readdirSync, readFileSync } from 'node:fs';
import { join, basename } from 'node:path';

const DIR = new URL('../data/categories/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const errors = [];
const warnings = [];

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const isScore = (v) => typeof v === 'number' && v >= 0 && v <= 100;

function check(file, category) {
  const at = (msg) => errors.push(`${file}: ${msg}`);

  for (const key of ['id', 'name', 'tagline', 'icon', 'dataVersion', 'currency']) {
    if (!isNonEmptyString(category[key])) at(`缺少字段 ${key}`);
  }
  if (!/^\d{4}-\d{2}$/.test(category.dataVersion ?? '')) {
    at(`dataVersion 需形如 2025-06，当前为 ${category.dataVersion}`);
  }

  const budget = category.budget ?? {};
  if (!(budget.min < budget.max)) at('budget.min 必须小于 budget.max');
  if (!(budget.default >= budget.min && budget.default <= budget.max)) {
    at('budget.default 必须在 min 与 max 之间');
  }
  if (!Array.isArray(budget.presets) || budget.presets.length === 0) {
    at('budget.presets 不能为空');
  }

  // 评分轴
  const axisIds = new Set();
  for (const axis of category.axes ?? []) {
    if (!isNonEmptyString(axis.id)) at('存在没有 id 的评分轴');
    if (axisIds.has(axis.id)) at(`评分轴 id 重复：${axis.id}`);
    axisIds.add(axis.id);
    if (!isNonEmptyString(axis.label)) at(`评分轴 ${axis.id} 缺少 label`);
    if (!isNonEmptyString(axis.hint)) at(`评分轴 ${axis.id} 缺少 hint（给小白看的解释）`);
  }
  if (axisIds.size === 0) at('axes 不能为空');

  // 场景画像
  const profileIds = new Set();
  for (const profile of category.profiles ?? []) {
    if (!isNonEmptyString(profile.id)) at('存在没有 id 的场景');
    if (profileIds.has(profile.id)) at(`场景 id 重复：${profile.id}`);
    profileIds.add(profile.id);
    if (!isNonEmptyString(profile.desc)) at(`场景 ${profile.id} 缺少 desc`);
    const entries = Object.entries(profile.weights ?? {});
    if (entries.length === 0) at(`场景 ${profile.id} 没有权重`);
    for (const [axisId, weight] of entries) {
      if (!axisIds.has(axisId)) at(`场景 ${profile.id} 引用了不存在的评分轴：${axisId}`);
      if (!(typeof weight === 'number' && weight > 0)) {
        at(`场景 ${profile.id} 的权重 ${axisId} 必须为正数`);
      }
    }
  }
  if (profileIds.size === 0) at('profiles 不能为空');
  if (!profileIds.has(category.fallbackProfile)) {
    at(`fallbackProfile "${category.fallbackProfile}" 不在 profiles 里`);
  }

  // 硬性要求
  const featureIds = new Set();
  for (const feature of category.features ?? []) {
    if (!isNonEmptyString(feature.id)) at('存在没有 id 的硬性要求');
    if (featureIds.has(feature.id)) at(`硬性要求 id 重复：${feature.id}`);
    featureIds.add(feature.id);
  }

  // 机型
  const modelIds = new Set();
  for (const model of category.models ?? []) {
    const tag = model.id ?? model.name ?? '(未命名)';
    if (!isNonEmptyString(model.id)) at(`机型缺少 id：${tag}`);
    if (modelIds.has(model.id)) at(`机型 id 重复：${model.id}`);
    modelIds.add(model.id);

    for (const key of ['name', 'brand', 'priceNote', 'fitFor', 'notFor']) {
      if (!isNonEmptyString(model[key])) at(`机型 ${tag} 缺少字段 ${key}`);
    }
    if (!(typeof model.price === 'number' && model.price > 0)) {
      at(`机型 ${tag} 的 price 必须是正数`);
    }
    // 允许只写年份：部分机型上市月份未公开，宁缺月份也不要编一个
    if (!/^\d{4}(-\d{2})?$/.test(model.released ?? '')) {
      at(`机型 ${tag} 的 released 需形如 2024-10 或 2024`);
    }

    for (const axisId of axisIds) {
      if (!(axisId in (model.scores ?? {}))) {
        at(`机型 ${tag} 缺少评分轴 ${axisId}（缺一项会让排序失真，请按评分手册补上）`);
      }
    }
    for (const [axisId, score] of Object.entries(model.scores ?? {})) {
      if (!axisIds.has(axisId)) at(`机型 ${tag} 打了不存在的评分轴：${axisId}`);
      if (!isScore(score)) at(`机型 ${tag} 的 ${axisId} 得分需在 0-100 之间，当前 ${score}`);
    }

    for (const featureId of model.features ?? []) {
      if (!featureIds.has(featureId)) {
        at(`机型 ${tag} 声明了未定义的硬性要求：${featureId}`);
      }
    }

    if (!Array.isArray(model.pros) || model.pros.length < 2) {
      at(`机型 ${tag} 至少写 2 条优点`);
    }
    if (!Array.isArray(model.cons) || model.cons.length < 2) {
      at(`机型 ${tag} 至少写 2 条缺点（不能只夸不批评）`);
    }
    if (!Array.isArray(model.specs) || model.specs.length < 3) {
      at(`机型 ${tag} 至少给 3 条参数速览`);
    }
    if (!model.sources || model.sources.length === 0) {
      warnings.push(`${file}: 机型 ${tag} 没有来源链接`);
    }
    if (!model.confidence) {
      warnings.push(`${file}: 机型 ${tag} 未标注 confidence`);
    }
    // 价格时效按机型记录：核过价的写 priceCheckedAt，没核过的留空（界面会如实提示）
    if (model.priceCheckedAt !== undefined && !/^\d{4}-\d{2}$/.test(model.priceCheckedAt)) {
      at(`机型 ${tag} 的 priceCheckedAt 需形如 2026-12，当前为 ${model.priceCheckedAt}`);
    }
    if (model.streetPrice) {
      const sp = model.streetPrice;
      if (!(sp.typical > 0)) at(`机型 ${tag} 的到手价必须大于 0`);
      if (sp.typical > model.price) {
        at(`机型 ${tag} 的到手价（${sp.typical}）高于标价（${model.price}），标价与到手价填反了？`);
      }
      if (!/^\d{4}-\d{2}$/.test(sp.checkedAt ?? '')) {
        at(`机型 ${tag} 的到手价 checkedAt 需形如 2026-12`);
      }
    }
    if (model.usedPrice) {
      const u = model.usedPrice;
      if (!(u.low > 0 && u.high >= u.low)) {
        at(`机型 ${tag} 的二手价 low/high 不合法：${u.low}/${u.high}`);
      }
      // 二手价高于全新价，说明数据填反了或口径错了
      if (u.high >= model.price) {
        warnings.push(`${file}: 机型 ${tag} 的二手价上限（${u.high}）不低于全新价（${model.price}），请复核`);
      }
      if (!/^\d{4}-\d{2}$/.test(u.checkedAt ?? '')) {
        at(`机型 ${tag} 的二手价 checkedAt 需形如 2026-12`);
      }
      if (!u.grade) at(`机型 ${tag} 的二手价缺少 grade（成色口径）`);
    }
    if (!model.priceCheckedAt) {
      warnings.push(`${file}: 机型 ${tag} 尚未标注 priceCheckedAt（价格未核对）`);
    }
  }

  if ((category.models ?? []).length < 3) {
    warnings.push(`${file}: 只收录了 ${(category.models ?? []).length} 款，样本太少推荐会不准`);
  }
}

const files = readdirSync(DIR).filter((f) => f.endsWith('.json'));
if (files.length === 0) {
  console.error('data/categories/ 下没有找到任何品类文件');
  process.exit(1);
}

const summary = [];
for (const file of files) {
  let category;
  try {
    category = JSON.parse(readFileSync(join(DIR, file), 'utf8'));
  } catch (err) {
    errors.push(`${file}: JSON 解析失败 —— ${err.message}`);
    continue;
  }
  check(basename(file), category);
  summary.push({
    file,
    name: category.name,
    models: category.models?.length ?? 0,
    axes: category.axes?.length ?? 0,
    profiles: category.profiles?.length ?? 0,
    version: category.dataVersion,
  });
}

for (const row of summary) {
  console.log(
    `  ${String(row.name).padEnd(6)} 机型 ${row.models}  维度 ${row.axes}  场景 ${row.profiles}  数据版本 ${row.version}`,
  );
}

if (warnings.length > 0) {
  console.log(`\n提示（不阻断合并）：`);
  for (const w of warnings) console.log(`  · ${w}`);
}

if (errors.length > 0) {
  console.error(`\n发现 ${errors.length} 个错误：`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}

console.log(`\n✓ ${files.length} 个品类文件校验通过`);
