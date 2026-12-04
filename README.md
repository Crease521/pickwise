<p align="center">
  <img src="assets/branding/store-icon-512.png" width="144" height="144" alt="挑明白应用图标">
</p>

<h1 align="center">挑明白 · PickWise</h1>

<p align="center"><strong>不懂参数，也能挑到适合自己的电子产品。</strong></p>

<p align="center">
  一款开源的在线数码选购助手，支持手机、笔记本、耳机和平板。<br>
  填写预算、用途和选购条件，最多推荐 5 款机型，并说明推荐理由和需要取舍的地方。
</p>

<p align="center">
  <a href="https://github.com/Crease521/pickwise/releases/latest"><img src="https://img.shields.io/badge/release-v0.2.4-19735f?style=flat-square" alt="最新版本"></a>
  <a href="https://github.com/Crease521/pickwise/stargazers"><img src="https://img.shields.io/github/stars/Crease521/pickwise?style=flat-square&amp;logo=github&amp;color=19735f" alt="GitHub 星标"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-19735f?style=flat-square" alt="MIT 许可证"></a>
  <a href="https://crease521.github.io/pickwise/"><img src="https://img.shields.io/badge/platform-Web%20%7C%20Android-19735f?style=flat-square" alt="支持 Web 和 Android"></a>
  <img src="https://img.shields.io/badge/React-TypeScript-3178c6?style=flat-square&amp;logo=react" alt="React 和 TypeScript">
  <img src="https://img.shields.io/badge/Capacitor-Android-119eff?style=flat-square&amp;logo=capacitor" alt="Android 由 Capacitor 打包">
</p>

<p align="center">
  <a href="https://crease521.github.io/pickwise/"><strong>在线试用</strong></a> ·
  <a href="https://crease521.github.io/pickwise/?demo=photo-phone">选购示例</a> ·
  <a href="https://github.com/Crease521/pickwise/releases/latest"><strong>下载最新版</strong></a> ·
  <a href="#界面预览">界面预览</a> ·
  <a href="#功能与推荐逻辑">功能</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#参与贡献">参与贡献</a>
</p>

<p align="center">
  <a href="https://crease521.github.io/pickwise/privacy.html">隐私政策</a> ·
  <a href="CHANGELOG.md">变更记录</a>
</p>

---

## 界面预览

<p align="center">
  <img src="docs/screenshots/home.png" width="880" alt="挑明白首页，提供手机、笔记本、耳机和平板四个入口">
</p>

<details>
<summary>查看问答和推荐结果</summary>

<p align="center">
  <img src="docs/screenshots/quiz.png" width="320" alt="手机选购的预算步骤，可输入金额或选择快捷档位">
</p>

<p align="center">
  <img src="docs/screenshots/result.png" width="880" alt="手机推荐列表，逐行显示型号、参考价与匹配度，可展开详情或加入对比">
</p>

</details>

## 为什么值得做

不做参数罗列，不做全网比价，不做导购返利。只回答一个问题：**在我这个情况下，该买哪台。**

现有的选购内容有两个问题：

1. **评测是给懂行的人看的。** 「LPDDR5X」「QHD+ 120Hz LTPO」对要买手机的人毫无帮助，他只知道预算 4000、主要拍照。
2. **榜单是给所有人的。** 「4000 元最值得买的 10 款」没有回答「我该买哪一款」——它把决策成本又推回给了用户。

这个项目把决策过程显式化：你的用途决定各项能力的权重，权重乘以评分，得到排序。**排序过程完全透明，可以质疑、可以改。**

---

## 功能与推荐逻辑

网页和 Android 应用共用同一份在线机型库。打开网页或启动应用时会联网加载目录。选购作答留在设备上，推荐分三步在设备上计算。

```
① 硬筛  超过预算上限或缺少硬性要求的机型会被排除。主动开启预算弹性后，上限增加 12%。
② 加权  你选的场景决定各维度权重 →  匹配分 = Σ(维度权重 × 维度得分)
③ 修正  性价比分最多上下浮动 3 分。偏好品牌加 4 分，符合条件的偏好品牌优先显示。
```

预算筛选、推荐列表和对比表采用同一参考价。全新价优先使用已核实的到手价，二手价取估价上限。选择「都看」时，每款机型按可用价格中较低的金额计算。

推荐列表支持按推荐顺序、价格或匹配度排序。每款机型都能展开查看理由和评分，备选详情也会说明与首选的主要得分差异和明显价差。可以选 2 至 3 款并排对比。

两个刻意的设计取舍：

- **评分是 0-100 的主观分，不是原始参数。** 一台手机的「拍照」不该由像素数决定。由维护者按 [评分手册](docs/DATA_GUIDE.md) 打分，多人交叉审核，比堆参数更接近真实体验。
- **性价比权重压得很低（±3）。** 早先设 ±6 时，便宜 200 块的机型能把明显更契合用途的机型压下去，推荐结果变得没法解释。价格该是裁决者，不该是决定者。

排序逻辑在 [`src/engine/recommend.ts`](src/engine/recommend.ts)，只有 200 行，带完整测试。

---

## 快速开始

可以直接[在线试用](https://crease521.github.io/pickwise/)，也可以在 [GitHub Releases](https://github.com/Crease521/pickwise/releases/latest) 下载签名安装包。`.apk` 可侧载到 Android 7.0 及以上设备，`.aab` 用于提交应用商店。在线版随主线部署，安卓安装包随版本标签发布。

仓库要求 Node.js 22.18 或更高版本。

```bash
git clone https://github.com/Crease521/pickwise.git
cd pickwise
npm install
npm run dev          # 本地开发，默认 http://localhost:5173
```

其他命令：

```bash
npm run build        # 构建 Web 产物到 dist/
npm run validate     # 校验 data/categories/*.json 的数据是否合规
npm test             # 跑推荐引擎的行为测试
npm run android:sync # 构建并把产物同步进安卓工程
```

安卓打包（需要 JDK 21 + Android SDK，或用仓库里的 CI）：

```bash
npm run android:sync                  # 构建并同步进安卓工程
cd android && ./gradlew assembleRelease   # 签名 APK（侧载）
cd android && ./gradlew bundleRelease     # 签名 AAB（上架）
```

签名密钥、版本号规则与各商店提交要求见 [发布与上架](docs/RELEASE.md)。签名密钥丢失将导致应用永久无法更新。

---

## 加一个品类要改什么

**只加一个 JSON 文件，不改任何前端代码。** 前端不认识「手机」或「耳机」，只认识评分轴、场景、硬性要求、机型。

在 `data/categories/` 下新建 `your-category.json`。通过数据校验并部署后，新品类会随在线目录出现在两端首页。

```jsonc
{
  "id": "cameras",
  "name": "相机",
  "axes": [
    { "id": "image", "label": "画质", "hint": "暗光下噪点多不多、细节够不够" }
  ],
  "profiles": [
    { "id": "travel", "label": "旅行随拍", "desc": "轻便、直出好看",
      "weights": { "image": 0.6, "portability": 0.4 } }
  ],
  "features": [{ "id": "ibis", "label": "机身防抖" }],
  "models": [
    {
      "id": "example-cam", "name": "示例相机", "brand": "某牌",
      "price": 6999, "priceNote": "单机身", "released": "2025-03",
      "scores": { "image": 88, "portability": 70 },
      "features": ["ibis"],
      "fitFor": "想要直出好看、不爱修图的人",
      "notFor": "需要长焦打鸟的人",
      "pros": ["…", "…"], "cons": ["…", "…"],
      "specs": [{ "label": "重量", "value": "530g" }],
      "sources": [{ "label": "官网", "url": "https://…" }]
    }
  ]
}
```

字段说明见 [数据手册](docs/DATA_GUIDE.md)。提交前跑 `npm run validate`，CI 会再挡一次。

---

## 仓库结构

```
data/categories/     产品数据，一个品类一个 JSON —— 项目的核心资产
src/engine/          推荐引擎（纯函数，可测试）
src/components/      界面：品类选择 / 问答 / 结果 / 对比
src/types.ts         数据协议（加字段先改这里）
scripts/             数据校验 + 引擎测试
android/             Capacitor 生成的安卓工程
docs/                数据手册、更新记录与截图
```

---

## 数据时效

清单中的评分与价格供参考。每款机型的核价月份记在 `priceCheckedAt` 字段里，单独核对的到手价和二手价则各带自己的核对月份。全新参考价超过 6 个月未核对时，界面会提示价格可能已变化。

提示不是缺陷而是设计：**电子产品推荐工具的信用，建立在肯承认数据何时会过期上。**

哪些机型被换掉、价格怎么变的，都记在 [数据更新记录](docs/DATA_HISTORY.md) 里。

[在线目录](https://crease521.github.io/pickwise/catalog/v1.json) 随 GitHub Pages 自动部署。维护者发布机型、评分或核价更新后，已安装的 Android 用户重新启动应用即可获取更新。清单价格是按核对月份记录的参考价。

---

## 路线图

- [x] 四品类问答式推荐（手机 / 笔记本 / 耳机 / 平板）
- [x] 可解释推荐：强项、短板、加减分明细
- [x] 横向对比、差一点入选
- [x] Web + 安卓共用一套代码
- [ ] 条件生成分享链接（`?c=phones&b=4000&p=photo`），方便发给朋友
- [x] Web 和 Android 共用在线机型库
- [ ] 机型版本追踪（同型号不同内存版本的价差）
- [ ] 评分众包校准：同一机型多人打分，显示分歧度
- [ ] 更多品类：相机、显示器、路由器、电动牙刷

---

## 参与贡献

最有价值的贡献不是写代码，是**补一条你自己用过的真实体验**——参数表哪都能抄，长期使用后的缺点只有用户知道。

请先读 [CONTRIBUTING.md](CONTRIBUTING.md) 与 [评分手册](docs/DATA_GUIDE.md)。所有提交走 PR，CI 会自动校验数据格式。

## 许可

[MIT](LICENSE)
