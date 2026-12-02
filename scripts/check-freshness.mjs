#!/usr/bin/env node
/**
 * 扫描各品类的机型核价日期，列出距离上次核价超过 threshold 个月的机型。
 *
 * 用法：
 *   node scripts/check-freshness.mjs                    # 按当前时间算
 *   node scripts/check-freshness.mjs --as-of=2027-08    # 按指定月份算，用来预览"半年后会怎样"
 *
 * 输出：把 Markdown 报告写到 freshness-report.md，并在标准输出打印过期机型数量。
 */

import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const DATA_DIR = path.join(process.cwd(), 'data', 'categories');
const REPORT_PATH = path.join(process.cwd(), 'freshness-report.md');
const THRESHOLD_MONTHS = 6;

/** 与 src/engine/freshness.ts 保持同一口径：只按年月算，不精确到天 */
function monthsSince(month, now = new Date()) {
  const [year, mon] = month.split('-').map(Number);
  if (!year || !mon) return 0;
  return Math.max(
    0,
    (now.getFullYear() - year) * 12 + (now.getMonth() + 1 - mon),
  );
}

function parseArgs(argv) {
  const asOf = argv.find((a) => a.startsWith('--as-of='))?.split('=')[1];
  if (!asOf) return new Date();
  const [y, m] = asOf.split('-').map(Number);
  if (!y || !m) throw new Error(`--as-of 需形如 2027-08，收到 ${asOf}`);
  return new Date(y, m - 1, 15);
}

async function loadCategories() {
  const files = (await readdir(DATA_DIR)).filter((f) => f.endsWith('.json')).sort();
  const out = [];
  for (const file of files) {
    const raw = await readFile(path.join(DATA_DIR, file), 'utf8');
    out.push({ file, ...JSON.parse(raw) });
  }
  return out;
}

function evaluate(category, now) {
  const stale = [];
  const missing = [];
  for (const model of category.models) {
    if (!model.priceCheckedAt) {
      missing.push(model);
      continue;
    }
    const age = monthsSince(model.priceCheckedAt, now);
    if (age > THRESHOLD_MONTHS) stale.push({ model, age });
  }
  stale.sort((a, b) => b.age - a.age);
  return { stale, missing };
}

function buildReport(rows, now) {
  const total = rows.reduce((n, r) => n + r.category.models.length, 0);
  const staleCount = rows.reduce((n, r) => n + r.stale.length + r.missing.length, 0);
  const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const lines = [
    `按 ${stamp} 计算，共有 **${staleCount} / ${total}** 款机型的价格超过 ${THRESHOLD_MONTHS} 个月未核对，或从未核价。`,
    '',
    '价格会随渠道、国补和促销变化，过期数据会让推荐失真。核对后更新该机型的 `priceCheckedAt` 字段即可。',
    '',
    '核对方式见 [DATA_GUIDE](docs/DATA_GUIDE.md)：以京东自营、官网或比价站为准，查不到可信价格就留空，不要估。',
    '',
  ];

  for (const row of rows) {
    const items = [
      ...row.stale.map(({ model, age }) => `| ${model.name} | ${model.priceCheckedAt} | ${age} 个月 |`),
      ...row.missing.map((model) => `| ${model.name} | 未标注 | — |`),
    ];
    if (items.length === 0) continue;
    lines.push(
      `### ${row.category.name}（${items.length} 款）`,
      '',
      '| 机型 | 最后核价 | 距今 |',
      '| --- | --- | --- |',
      ...items,
      '',
    );
  }

  const fresh = rows.filter((r) => r.stale.length === 0 && r.missing.length === 0);
  if (fresh.length > 0) {
    lines.push(`数据仍新鲜：${fresh.map((r) => r.category.name).join('、')}。`);
  }
  lines.push('', '---', '', '此 Issue 由 GitHub Actions 每月自动更新，核对完成后无需手动关闭。');
  return { markdown: lines.join('\n'), staleCount, total };
}

const now = parseArgs(process.argv.slice(2));
const categories = await loadCategories();
const rows = categories.map((category) => ({
  category,
  ...evaluate(category, now),
}));
const { markdown, staleCount } = buildReport(rows, now);

await writeFile(REPORT_PATH, `${markdown}\n`, 'utf8');
// 标准输出只打印数量，方便 workflow 取值
console.log(staleCount);
