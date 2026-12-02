import { readFileSync } from 'node:fs';

const readProjectFile = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const { version } = JSON.parse(readProjectFile('package.json'));
const tag = `v${version}`;

const androidVersion = readProjectFile('android/app/build.gradle')
  .match(/^\s*versionName\s+["']([^"']+)["']/m)?.[1];
// Shields 的版本徽章每次发布都会换 URL。双连字符是徽章路径里的连字符转义。
const badgeVersion = readProjectFile('README.md')
  .match(/https:\/\/img\.shields\.io\/badge\/release-(v[^"?]*)-[^"?-]+(?=[?"])/)?.[1]
  .replaceAll('--', '-');

const checks = [
  { field: 'Android versionName', actual: androidVersion, expected: version },
  { field: 'README 版本徽章', actual: badgeVersion, expected: tag },
];

if (process.env.GITHUB_REF_TYPE === 'tag') {
  checks.push({ field: 'Git 标签', actual: process.env.GITHUB_REF_NAME, expected: tag });
}

const mismatches = checks.filter(({ actual, expected }) => actual !== expected);
if (mismatches.length === 0) {
  console.log(`✓ 发布版本一致 · ${tag}`);
} else {
  for (const { field, actual, expected } of mismatches) {
    console.error(`${field} 应为 ${expected}，当前为 ${actual ?? '未找到版本'}`);
  }
  process.exitCode = 1;
}
