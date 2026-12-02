# 发布与上架

## 一、签名密钥

**签名密钥一旦丢失，应用将永久无法更新。**

应用商店只认签名证书。换一个密钥重新签名，等于发布了一个全新的应用：老用户装不上更新，评分和下载量从零开始，且没有任何补救手段。

因此签名密钥必须满足：

1. 密钥库和口令**不进入版本库**（已在 `.gitignore` 中排除 `*.jks` 与 `keystore.properties`）。
2. 至少备份到两处离线介质：密码管理器 + 一个加密 U 盘或离线网盘。
3. 备份需包含三部分：密钥库文件、store 口令、别名 `pickwise`。
4. 口令不通过即时通讯工具传递。

密钥库存放在仓库之外的任意目录，构建时通过 `android/keystore.properties` 指向它：

```
<密钥库目录>/
├── pickwise-release.jks      # 4096 位 RSA，有效期 10000 天
└── passwords.json            # 口令与别名（使用口令管理器时可省略）
```

证书指纹（用于核对各渠道签名是否一致）：

```
SHA-256: F5:72:76:E2:E5:24:7D:77:D6:92:7D:44:61:3D:1A:25:7F:6C:37:1C:3B:EC:AC:CB:83:4F:FA:AA:CE:0C:E5:19
```

> debug 签名版与 release 签名版互不兼容，切换时需先卸载。此后所有版本都使用同一个 release 密钥，才能正常覆盖升级。

## 二、本地出包

签名信息从 `android/keystore.properties` 读取（同样不进仓库）：

```properties
storeFile=<密钥库目录>/pickwise-release.jks
storePassword=****
keyAlias=pickwise
keyPassword=****
```

```bash
npm run build && npx cap sync android
cd android
./gradlew assembleRelease   # 侧载用的 APK
./gradlew bundleRelease     # 上架用的 AAB
```

产物在 `android/app/build/outputs/`。

校验签名（每次发布前务必跑一次）：

```bash
$ANDROID_HOME/build-tools/*/apksigner verify --print-certs \
  app/build/outputs/apk/release/app-release.apk
```

## 三、CI 自动出包

推 `v*` 标签即自动构建，并把 APK + AAB 附到 GitHub Release：

```bash
git tag -a v0.1.1 -m "v0.1.1"
git push origin v0.1.1
```

需要的 Secrets（已配置）：

| 名称 | 内容 |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | 密钥库的 base64：`base64 -w0 pickwise-release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | store 口令 |
| `ANDROID_KEY_ALIAS` | `pickwise` |
| `ANDROID_KEY_PASSWORD` | key 口令（PKCS12 下与 store 口令相同） |

生成密钥库的 base64（在密钥库所在目录执行）：

```bash
base64 -w0 pickwise-release.jks    # macOS 用 base64 -i pickwise-release.jks
```

新增或更换密钥库后，用 GitHub CLI 写入 Secrets：

```bash
gh secret set ANDROID_KEYSTORE_BASE64 < <(base64 -w0 pickwise-release.jks)
gh secret set ANDROID_KEYSTORE_PASSWORD
gh secret set ANDROID_KEY_ALIAS --body pickwise
gh secret set ANDROID_KEY_PASSWORD
```

**版本号规则**：`versionCode` 每次上架必须递增（改 `android/app/build.gradle`），`versionName` 与 git tag 保持一致。商店会拒收 versionCode 不增的包。

更新应用版本时，同时更新 `package.json`、`package-lock.json` 和 README 顶部发布徽章 URL 中的版本号。徽章随版本更换 URL，便于 GitHub 重新加载图片。`npm run validate` 会检查 README、Android 和项目版本是否一致，在标签构建时也会核对 Git 标签。

## 四、上架前必须具备的材料

缺任何一项都会被退回，这些无法由代码解决：

| 材料 | 说明 |
| --- | --- |
| 开发者账号 | 各商店分别注册，需企业或个人实名（个人号部分商店限制类目） |
| **软件著作权证书** | 华为、小米、OPPO、vivo、应用宝基本都要，办理约 1-2 个月。**这是最大的时间成本** |
| 应用图标 | 512×512 PNG，已在 `assets/branding/store-icon-512.png` |
| 截图 | 每个商店 3-5 张，手机截图即可，建议覆盖：首页、问答、推荐结果 |
| 隐私政策 | 必须能公开访问的 URL。本项目不收集任何数据，照实写即可 |
| 应用简介 | 一句话 + 一段话，说明「帮不懂参数的人选电子产品」 |
| 权限说明 | 本应用不申请任何敏感权限，填「无」 |

## 五、各商店要点

- **华为应用市场**：审核最严，要求软著 + 隐私政策 + 内容合规。AAB 支持。
- **小米应用商店**：软著 + 需提供测试账号（本项目免登录，说明即可）。
- **OPPO / vivo**：软著 + 企业/个人实名，vivo 对「工具类」审核较快。
- **应用宝（腾讯）**：软著 + 可能需要提供网站备案。
- **Google Play**：需要 512×512 图标 + 特色图片 1024×500，AAB 必填，且必须填写「数据安全」表单（本项目选「不收集数据」）。

> 国内商店普遍要求 **AAB 或 APK** 都行，但部分渠道只收 APK。两个产物 CI 都会给。

## 六、常见退回原因

| 现象 | 原因 |
| --- | --- |
| 签名不一致，无法更新 | 换了 keystore。**不可逆** |
| versionCode 重复 | 忘了递增 |
| 图标是默认安卓机器人 | 未替换 `mipmap-*` 资源（本项目已替换） |
| 隐私政策打不开 | 用 GitHub Pages 托管一个 `privacy.html` 即可 |
| 缺少软著 | 提前 1-2 个月办理 |
| 内容涉及「推荐/导购」被要求资质 | 强调不涉及交易、无返利链接、不含广告 |

## 七、发布检查清单

- [ ] `npm test` / `npm run validate` 通过
- [ ] `versionCode` 已递增，`versionName` 与 tag 一致
- [ ] `apksigner verify` 显示证书指纹与上文一致
- [ ] 真机安装后走通一次完整问答
- [ ] 数据 `dataVersion` 已更新（否则页面会提示价格可能过期——这在审核时是减分项）
- [ ] 隐私政策 URL 可访问
- [ ] 截图已更新到当前版本界面
