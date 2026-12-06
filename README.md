# 栖构 AI 设计工坊 · Nestform AI Design Studio

一套简体中文设计工具源码：Vite + 原生 JavaScript 作为共享界面，Electron 打包 Windows 安装版/便携版，Capacitor 生成 Android 与 iOS 工程。AI 请求由应用直接发往你配置的服务商，不经过项目后端。官网支持简体中文与英文切换；项目从中英双语起步，致力于服务全球创作者。

## 功能

- OpenAI 兼容、Anthropic、智谱 BigModel 与自定义接口配置；连接测试和中文错误提示。
- AI 先产出可编辑的 JSON 设计方案，确认后才生成 HTML 或 SVG 设计稿。
- 桌面/手机预览，自然语言续改、版本历史与回退。
- 导出 HTML、SVG、PNG；Capacitor 原生端通过系统分享面板分享文件。
- 可视化搭建：用“需求 → 页面区块 → 网页组件 → 生成预览”的有向节点流程安排步骤；节点带编号、输入/输出说明和可编辑内容，连线箭头清楚标出 AI 处理顺序。拖放导航栏、主视觉、卡片、按钮、双栏与页脚等网页组件后，可让一只鼠标指针在预览中依次添加主要页面区块；动画可跳过，并遵从系统的减少动态效果设置。
- 节点图与网页草稿只保存在当前设备；不会把 API Key 写入画布，也不会通过项目后端转发 AI 请求。可视化编辑器按需加载，不影响首次打开原工作台。
- 设计历史保存在本机。API Key 不写入设计历史或普通设置：Electron 使用 `safeStorage` 系统加密；Android 使用 Android Keystore + AES-GCM；iOS 使用 Keychain。浏览器开发模式仅在当前会话内暂存 Key。安全存储插件的 Web 实现本身是明文 localStorage，因此本项目不会在 Web 模式调用它保存密钥。
- 生成内容会校验格式并净化，禁止脚本、表单、嵌入对象；预览运行在隔离 iframe 内。格式校验失败会自动重试一次。生成请求可取消。

网页搭建提示词是为栖构原创编写的结构化中文指令，强调保留用户意图、按节点顺序组织内容、明确输出约束和无障碍质量。设计时仅参考了 Claude Fable 5 与 Fable 5.2 官方页面公开展示的通用提示词设计思路；没有复制或近似改写其中的提示词文本：[Fable 5 系统提示页面](https://platform.claude.com/docs/en/release-notes/system-prompts/claude-fable-5)、[Fable 5.2 系统提示页面](https://platform.claude.com/docs/en/release-notes/system-prompts/claude-fable-5-2)。

> 安全提醒：应用将 API Key 直接发给你选择的服务商。请使用可信服务商与 HTTPS Base URL；生成的设计内容仅保存在当前设备。部署或分发前，请检查服务商的数据处理条款及所需的应用商店隐私披露。

## 本地使用

### 要求

- Node.js 22.12+ LTS 或 24+（CI 使用 Node 22）；Node 23 不在 Vite 8 支持范围内。
- npm 10+。
- Windows 构建需 Windows 10/11 x64；Electron Builder 可在 Windows CI 产出 NSIS 安装程序和便携 EXE。
- Android：Android Studio、Android SDK Platform 36、Build Tools 36.0.0、JDK 21、`ANDROID_HOME` / `ANDROID_SDK_ROOT`。Capacitor 8 支持 Android 原生工程；真机调试还需启用开发者选项。
- iOS：macOS、Xcode 26+ 与 Command Line Tools。签名 IPA 需要 Apple Developer Program、Apple Distribution `.p12` 证书、匹配的 provisioning profile、Team ID 和正确的 Bundle ID。Windows/Linux 不能本机构建 iOS IPA。

### 安装与启动

```bash
npm ci
npm test
npm run build:web
npm run dev
```

`npm run dev` 会启动网页热更新服务与 Electron 桌面窗口。也可只在浏览器查看：`npm run build:web` 后使用 `npm run preview`。浏览器模式适合开发和测试；不要在共享/不可信电脑中输入 Key。

首次生成原生工程（项目已包含生成后的 `android/`、`ios/` 目录时无需重复）：

```bash
npx cap add android
npx cap add ios
```

同步网页更新到原生工程：

```bash
npm run cap:sync
```

### 各平台命令

```bash
npm run build:web       # 输出 dist/ 网页
npm run build:win       # 输出 release/*.exe：NSIS 安装版与便携版
npm run build:android   # 输出 Android Debug APK（android/app/build/outputs/apk/debug/）
npm run build:android:release # 本地 Release APK（签名取决于 Android 工程配置）
npm run build:ios       # macOS 上编译 iOS 模拟器 Debug 工程；IPA 使用下方 CI 签名流程
```

`build:android` 需要本机 Android SDK/JDK。`build:ios` 在非 macOS 环境会给出提示并退出；签名 IPA 需要有效证书和描述文件，推荐用 GitHub Actions 工作流或在 Xcode 中配置签名。

## 配置 API

1. 打开侧栏“API 与安全设置”；移动端点右上角齿轮按钮。
2. 选择 OpenAI 兼容格式、Anthropic 格式、智谱 BigModel 或自定义；选择智谱后会预填官方兼容接口与 `glm-5.3-flash` 模型，可按套餐调整模型名称。
3. 填写 Base URL、模型名称和 API Key，点“测试连接”，再保存。
4. Key 输入框默认掩码。桌面/移动原生端写入系统安全存储；网页开发模式关闭页面后 Key 会丢失，需要重新输入。

智谱预设使用官方 OpenAI 兼容 Base URL `https://open.bigmodel.cn/api/paas/v4/`，由应用直接请求 `/chat/completions`。设置页提供默认 30 次/日的本机计数保护，可调低至 1–30 次；连接测试、正常生成和格式校验重试都会计入。该计数仅存于当前设备，不能替代智谱账户实际套餐额度；官方账户用量和套餐规则为准。本机上限不会触发付费回退或自动充值。此预设面向模型标准 API（普通资源包）；智谱官方说明，标准 API、个人套餐和团队套餐新建的 API Key 不互通，GLM Coding Plan 另用专属端点，因此请确认 Key 类型与套餐相符，避免误用资源或产生意外费用：[API Key 分类说明](https://docs.bigmodel.cn/cn/coding-plan/notice/api-key-management)、[Coding Plan 快速开始](https://docs.bigmodel.cn/cn/coding-plan/quick-start)。

常见 Base URL：

- OpenAI 兼容：`https://api.openai.com/v1`（也可填兼容服务商提供的 Base URL）
- 智谱 BigModel：`https://open.bigmodel.cn/api/paas/v4/`，默认模型 `glm-5.3-flash`
- Anthropic：`https://api.anthropic.com`
- 自定义：按服务商文档选择协议并填写 HTTPS Base URL。

智谱官方参考：[OpenAI API 兼容接入](https://docs.bigmodel.cn/cn/guide/develop/openai/introduction.md)、[HTTP API 地址与调用示例](https://docs.bigmodel.cn/cn/guide/develop/http/introduction.md)、[GLM-5.3-Flash 模型说明](https://docs.bigmodel.cn/cn/guide/models/vlm/glm-5.3-flash.md)。

浏览器开发与 Capacitor WebView 可能受服务商跨域（CORS）策略限制；这不是密钥错误。Electron 桌面端通过应用自身受限的主进程 HTTPS 通道直接连接配置的服务商，不经过第三方代理；浏览器和移动 WebView 则由 WebView 直接请求，需服务商允许对应来源。Electron 通道禁止跨域重定向，仅允许 HTTPS（本机回环地址除外）。

## Windows 打包

```powershell
npm ci
npm run build:win
```

需要 Windows x64 与 Node.js。输出位于 `release/`。本工作流不配置代码签名，因此首次下载的 Windows EXE 可能显示 SmartScreen 未知发布者提示；若要发布，应使用自己的代码签名证书，并在 CI 安全配置证书与密码（不要提交证书到仓库）。

## Android APK 签名

本地 Debug APK 可直接用 `npm run build:android` 构建。正式发布 APK 不要使用 Debug 密钥。CI Release 构建从 GitHub Secrets 读取以下变量，不把密钥文件提交到仓库：

- `ANDROID_KEYSTORE_BASE64`：JKS/PKCS12 keystore 文件的 Base64 内容
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

可在本机将 keystore 编码为 Base64 后，通过仓库 **Settings → Secrets and variables → Actions → New repository secret** 添加。keystore 本身请离线备份；丢失可能导致后续版本无法使用同一签名身份。Android Gradle 配置从 `ANDROID_KEYSTORE_PATH`、`ANDROID_KEYSTORE_PASSWORD`、`ANDROID_KEY_ALIAS`、`ANDROID_KEY_PASSWORD` 环境变量读取签名材料；本机可临时设置同名变量后运行 `npm run build:android:release`。初次发布前请验证签名身份与目标商店要求相符。

## iOS IPA 签名

`.github/workflows/build.yml` 使用 macOS Runner，读取：

- `IOS_CERTIFICATE_BASE64`：Apple Distribution `.p12` 文件 Base64
- `IOS_CERTIFICATE_PASSWORD`
- `IOS_PROVISIONING_PROFILE_BASE64`：与 `com.cue.qigouaistudio` 匹配的 `.mobileprovision` Base64
- `IOS_TEAM_ID`

证书需包含私钥且未过期；profile 必须匹配应用 Bundle ID、Team、分发方式及证书。建议先在 Apple Developer/Xcode 中创建并验证一套 App Store Connect 分发证书和 profile，再将其加入 GitHub Actions Secrets。添加后在 GitHub Actions 页面手动运行 `Build desktop and mobile apps`，或推送 `v*` 标签触发全平台构建。若更改 Bundle ID，也必须同步更新 `capacitor.config.ts`、工作流中的 Bundle ID 和 Apple profile。

## GitHub Actions：触发和下载

1. 将整个项目推送到 GitHub。
2. 在仓库 Settings → Secrets and variables → Actions 添加上述 Android/iOS secrets。Windows 构建不需要签名 secret。
3. 打开 **Actions → Build desktop and mobile apps → Run workflow**，或推送形如 `v1.0.0` 的 Git tag。
4. 构建完成后打开运行记录页，在 **Artifacts** 下载 `windows-exe`、`android-apk`、`ios-ipa`。Artifacts 默认保留 14 天。

如果某个平台没有配置所需 secret，该平台任务会失败；Windows 任务仍可独立产物。工作流首次运行前，请确认 Apple profile 的分发类型与导出方式相符，并在 GitHub Runner 上验证 Apple/Xcode 当前工具链设置。

## 目录

```text
www/                         共享 HTML、CSS、原生 JavaScript
  app.js                     现有设计工作台、密钥与 AI provider 直连
  workflow-view.js           可视化节点流程与拖放网页编辑器
  workflow.css               可视化搭建页样式
 electron/                   Electron 主进程和受限 preload
 android/                    Capacitor Android 原生工程
 ios/                        Capacitor iOS 原生工程
 scripts/                    Android/iOS 本地构建脚本
 .github/workflows/build.yml 跨平台 CI
 dist/                       网页构建输出（自动生成）
 release/                    桌面安装包/便携包与 IPA（自动生成）
```

## 隐私与密钥边界

所有模型调用从应用客户端直连所选 API。Key 不进入 URL、历史记录、日志或仓库。Electron 通过 `safeStorage` 加密文件保存；移动原生端通过 Keychain/Keystore。网页端不能提供等同系统密钥链的安全保障，所以开发模式只保留内存态。保存的设计历史使用本地 `localStorage`，不含 API Key。请不要把包含真实 Key 的屏幕截图或调试日志公开分享。

安全存储插件 API、Capacitor 原生构建环境和 Electron 多平台打包的参考链接整理在 [SOURCES.md](./SOURCES.md)。

## 可视化搭建使用的开源项目

- [LiteGraph.js](https://github.com/jagenjo/litegraph.js)：MIT 许可的原生 JavaScript 节点画布，用于流程节点、拖动、缩放和连线。
- [GrapesJS](https://github.com/GrapesJS/grapesjs)：BSD 3-Clause 许可的网页可视化构建器，用于拖放网页区块与编辑页面样式。

两项依赖均随 npm 安装，许可证文本随依赖包保留。节点编辑用于描述网页结构，不会将 API Key 放进节点或发往新服务器；最终 AI 请求继续从应用直连用户选择的服务商。
