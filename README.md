# 挑明白 · PickWise

> 不懂参数的人，也能买到不后悔的电子产品。

**在线试用** → <https://crease521.github.io/pickwise/>
**安卓安装包** → [最新 Release](https://github.com/Crease521/pickwise/releases/latest)：`.apk` 侧载安装，`.aab` 提交应用商店（Android 7.0+，release 签名）
**隐私政策** → <https://crease521.github.io/pickwise/privacy.html>（不收集任何数据，可对照源码核实）
**变更记录** → [CHANGELOG.md](CHANGELOG.md)

用问答的方式帮非数码爱好者做购买决策：**预算 → 用途 → 硬性要求 → 给出 3 款推荐**，并且对每一款都说清楚「为什么适合你」和「哪里会踩坑」。

不做参数罗列，不做全网比价，不做导购返利。只回答一个问题：**在我这个情况下，该买哪台。**

Web 与安卓共用一份代码、一份数据。

![首页](docs/screenshots/home.png)

---

## 为什么值得做

现有的选购内容有两个问题：

1. **评测是给懂行的人看的。** 「LPDDR5X」「QHD+ 120Hz LTPO」对要买手机的人毫无帮助，他只知道预算 4000、主要拍照。
2. **榜单是给所有人的。** 「4000 元最值得买的 10 款」没有回答「我该买哪一款」——它把决策成本又推回给了用户。

这个项目把决策过程显式化：你的用途决定各项能力的权重，权重乘以评分，得到排序。**排序过程完全透明，可以质疑、可以改。**

---

## 它是怎么算的

推荐分三步，全部在浏览器本地执行（不联网、不上传任何作答）：

```
① 硬筛  超出预算 12% 以上的、缺你勾选的硬性要求的 → 直接出局，进「差一点」名单并写明差在哪
② 加权  你选的场景决定各维度权重 →  匹配分 = Σ(维度权重 × 维度得分)
③ 修正  品牌偏好 +4；同价位性价比 ±3（只做平分裁决，不能盖过用途）
```

每个备选还会写清**为什么不是第一名**：输在哪两项、各差几分、这两项在你要的场景里占多少权重，以及它比第一名便宜或贵多少。看完三张卡片，你是在「用明确的取舍换价钱」，而不是在两个差不多的百分比之间猜。

两个刻意的设计取舍：

- **评分是 0-100 的主观分，不是原始参数。** 一台手机的「拍照」不该由像素数决定。由维护者按 [评分手册](docs/DATA_GUIDE.md) 打分，多人交叉审核，比堆参数更接近真实体验。
- **性价比权重压得很低（±3）。** 早先设 ±6 时，便宜 200 块的机型能把明显更契合用途的机型压下去，推荐结果变得没法解释。价格该是裁决者，不该是决定者。

排序逻辑在 [`src/engine/recommend.ts`](src/engine/recommend.ts)，只有 200 行，带完整测试。

![推荐结果](docs/screenshots/result.png)

---

## 快速开始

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

在 `data/categories/` 下新建 `your-category.json`，然后在 `src/data/index.ts` 里加一行 import，首页就会多一张卡片。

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

目前收录的机型评分与价格是**示例数据**，最近校准时间写在每个品类文件的 `dataVersion` 字段里。数据超过 6 个月时，界面会主动提示「价格可能已变化」。

提示不是缺陷而是设计：**电子产品推荐工具的信用，建立在肯承认数据何时会过期上。**

哪些机型被换掉、价格怎么变的，都记在 [数据更新记录](docs/DATA_HISTORY.md) 里。

---

## 路线图

- [x] 四品类问答式推荐（手机 / 笔记本 / 耳机 / 平板）
- [x] 可解释推荐：强项、短板、加减分明细
- [x] 横向对比、差一点入选
- [x] Web + 安卓共用一套代码
- [ ] 条件生成分享链接（`?c=phones&b=4000&p=photo`），方便发给朋友
- [ ] PWA 离线可用
- [ ] 机型版本追踪（同型号不同内存版本的价差）
- [ ] 评分众包校准：同一机型多人打分，显示分歧度
- [ ] 更多品类：相机、显示器、路由器、电动牙刷

---

## 参与贡献

最有价值的贡献不是写代码，是**补一条你自己用过的真实体验**——参数表哪都能抄，长期使用后的缺点只有用户知道。

请先读 [CONTRIBUTING.md](CONTRIBUTING.md) 与 [评分手册](docs/DATA_GUIDE.md)。所有提交走 PR，CI 会自动校验数据格式。

## 许可

[MIT](LICENSE)
