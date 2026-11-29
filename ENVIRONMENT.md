# 构建环境速查

| 目标 | 最低/推荐工具链 | 命令 | 产物 |
|---|---|---|---|
| Web | Node.js 22 LTS、npm 10+ | `npm run build:web` | `dist/` |
| Windows x64 | Windows 10/11、Node.js 22 | `npm run build:win` | `release/*.exe`（安装版、便携版）|
| Android APK | Android Studio、SDK Platform 36、Build Tools 36.0.0、JDK 21、Node.js 22 | `npm run build:android` | Debug APK |
| iOS 模拟器 | macOS、Xcode 26+、Command Line Tools、Node.js 22 | `npm run build:ios` | DerivedData 模拟器构建 |
| iOS IPA | macOS/Xcode、Apple Developer Distribution 证书、匹配 profile/Team ID/Bundle ID | GitHub Actions 或 Xcode Archive/Export | `.ipa` |

本交付环境为 Linux，未安装 Android SDK/adb，也没有 Xcode；因此可以验证 Web 构建，但不能在此直接产出 Android APK 或签名 iOS IPA。Windows 安装版和便携版可由仓库内 `windows-latest` CI 构建。要获得移动端二进制，请按 README 在本机安装 SDK/Xcode 或在 GitHub Actions 配置签名 secrets 后运行工作流。
