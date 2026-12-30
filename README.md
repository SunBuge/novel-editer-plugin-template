# 写作助手插件模板（novel-editer-plugin-template）

> 模板仓库：<https://github.com/SunBuge/novel-editer-plugin-template>（在仓库页点击 **Use this template** 即可创建自己的插件仓库）。

用这个模板快速创建并发布「写作助手（NovelEditer）」插件。插件包是一个 `.zip`，根目录直接包含：

```
manifest.json      # 必需：元数据、权限与贡献的面板
main.js            # 必需：入口脚本（声明式界面 + 宿主能力）
icon.svg           # 推荐：面板图标（Lucide 单色图标，24×24 viewBox）
signature.json     # 从插件市场安装必需：Ed25519 签名（由 scripts/sign-plugin.mjs 生成，可提交入库随 Release 打包）
scripts/sign-plugin.mjs        # 签名工具（Node.js ≥ 18，无第三方依赖）
.github/workflows/release.yml  # 打 tag 自动打包 / 可选签名 / 发布 Release
```

## 1. 修改清单

- `manifest.json`
  - `id`：全局唯一，反向域名风格（如 `com.yourname.my-plugin`）；与包内目录无关，但同一插件升级时不要改。
  - `name` / `description`：可写单字符串，也可写 `{ "zh-CN": "…", "en": "…" }`。
  - `version`：SemVer；升级必须递增。
  - `permissions`：按需最小化声明（`storage`、`clipboard.write`、`notify`、`net`、`ai`、`work.read`、`chapter.read`、`selection.read`、`editor.insert`、`clipboard.read`、`plugins.read`、`plugins.install`）；未声明的能力调用会直接报错。
  - `contributes.railPanels`：编辑页右侧窄栏面板（适合与写作强相关的功能，最多 3 个）；`contributes.homePanels`：主页左侧导航（工具、市场等弱相关插件）。
  - `repository`：你的 GitHub 仓库地址，用于「检查更新」。
- `main.js`：导出 `activate / render / onAction / onEvent`；界面只能使用 `ui.*` 语义构造器，不能写颜色 / 像素（详见 `docs/PLUGIN_ARCH.md` 第 5 节）。
- `icon.svg`：建议从 <https://lucide.dev/icons/> 下载。

## 2. 本地调试

在应用里打开 设置 → 插件 →「加载开发目录…」，选择本仓库根目录（含 `manifest.json`）即可直接安装并重载；修改代码后重新加载即可生效。也可以在 设置 → 插件 →「从 GitHub 安装」粘贴本仓库地址。

## 3. 打标签发布 Release

```bash
git tag v1.0.0
git push origin v1.0.0
```

`.github/workflows/release.yml` 会：

1. 读取 `manifest.json` 的 `id` 与 tag 版本号；
2. 若仓库配置了签名 Secret（见下），先运行签名工具生成 `signature.json`；
3. 打包 `manifest.json`、`main.js`、`icon.svg`（以及存在时的 `signature.json`）为 `<id>-<version>.zip`；
4. 创建 GitHub Release 并上传该 `.zip`。

如果你增加了额外文件（如 `assets/`），请把文件同时加入 workflow 的签名参数与 `FILES` 列表，保证**签名文件清单与实际打包文件完全一致**。

## 4. Ed25519 签名（从插件市场安装必需）

```bash
# 生成 32 字节私钥种子（只保存在本地，不要提交到仓库）
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 本地签名（会在插件目录生成 signature.json，并打印对应公钥）
node scripts/sign-plugin.mjs . my-publisher <私钥种子hex> manifest.json main.js icon.svg

# 只查看公钥
node scripts/sign-plugin.mjs --pubkey <私钥种子hex>
```

- 在 GitHub 仓库 Settings → Secrets and variables → Actions 中添加 `PLUGIN_SIGNING_KEY`（私钥种子）与变量 `PLUGIN_KEY_ID`（如 `my-publisher`）；之后推送 `v*` tag 会自动签名（生成 `signature.json` 并打包进 zip）。也可以本地签名后把 `signature.json` 提交到仓库随 Release 打包。
- 本机信任与吊销（位于 `%APPDATA%\NovelEditer\plugins\`）：
  - `trusted_keys.json`：`{ "keys": [{ "keyId": "my-publisher", "publicKey": "<64 位十六进制公钥>", "label": "你的名称" }] }`
  - `revocations.json`：`{ "keys": ["被吊销的 keyId"], "packages": ["被吊销的包 SHA-256"] }`
- 应用内置信任官方示例发布者 `sunbuge`（公钥 `a61b378eaaf08bb7732b5be57e8f351f723eda665b5caebe1bfeda4fec54ebdb`）；`trusted_keys.json` 追加你自己的公钥（同 `keyId` 时以本机文件为准），`revocations.json` 仍可吊销内置或本机密钥。
- **从插件市场安装强制要求签名有效且公钥受信任**：未签名、公钥不在受信任列表、签名不匹配或已吊销时，安装确认卡片的「确认安装」按钮会禁用并显示「市场强制签名未通过：原因」；从 zip 文件导入或 GitHub 直链安装时，未签名 / 不受信任只提示、允许确认，签名不匹配 / 已吊销仍禁止安装。

## 5. 发布到插件市场

1. 按第 4 节签名（生成并带上 `signature.json`），把 zip 上传到 GitHub Release；市场安装强制要求签名有效且公钥受信任，索引说明里请给出你的公钥，让用户加入本机 `plugins/trusted_keys.json`；
2. 计算发布 zip 的 SHA-256：`Get-FileHash .\com.yourname.my-plugin-1.0.0.zip -Algorithm SHA256`（或 `sha256sum`）；
3. 在插件市场索引仓库的 `index.json` 的 `plugins` 数组中追加条目（字段说明见索引仓库 README）：

```json
{
  "id": "com.yourname.my-plugin",
  "name": { "zh-CN": "我的插件", "en": "My Plugin" },
  "description": { "zh-CN": "一句话介绍" },
  "author": "your-name",
  "repo": "https://github.com/your-name/novel-editer-my-plugin",
  "latest": "1.0.0",
  "downloadUrl": "https://github.com/your-name/novel-editer-my-plugin/releases/download/v1.0.0/com.yourname.my-plugin-1.0.0.zip",
  "sha256": "<zip 的 SHA-256，64 位十六进制>",
  "permissions": ["storage"],
  "categories": ["写作辅助"],
  "screenshots": ["https://raw.githubusercontent.com/SunBuge/novel-editer-plugins-index/main/screenshots/demo-1.png"],
  "minAppVersion": "0.1.0"
}
```

4. 提交并推送索引仓库；用户在主页「插件市场」重新加载索引后即可看到并一键安装（宿主下载后会校验 SHA-256、`manifest.id` / 版本一致性，并**强制要求签名有效且公钥受信任**，再由用户确认权限后才安装）。
