# 技术依据与官方资料

- [`@aparajita/capacitor-secure-storage` npm 文档](https://www.npmjs.com/package/@aparajita/capacitor-secure-storage)：此插件的 8.x 主版本面向 Capacitor 8；iOS 使用系统 Keychain，Android 使用 Android Keystore 生成密钥并以 AES-GCM 加密；插件 Web 实现使用未加密的 localStorage。因此本项目只在 Capacitor 原生平台调用它保存 API Key，普通网页开发模式仅保存在内存。
- [Secure Storage TypeScript API 定义](https://github.com/aparajita/capacitor-secure-storage/blob/main/src/definitions.ts)：`SecureStorage.get()`、`set()`、`remove()` 与 `setKeyPrefix()` 等方法定义。
- [Capacitor 环境配置要求](https://capacitorjs.com/docs/getting-started/environment-setup)：Android Studio、Android SDK、Java 与 Xcode 等原生构建前置条件及平台支持说明。当前工程使用 Android SDK Platform 36 / Build Tools 36.0.0，并以 Xcode 26+ 作为 iOS 构建环境要求。
- [Electron Builder 多平台构建说明](https://www.electron.build/docs/features/multi-platform-build/)：不同平台的桌面安装包构建条件。当前仓库仍以 `windows-latest` Runner 作为 Windows 安装版和便携版的确定性构建目标。

平台二进制是否能在某个本机环境生成，还取决于该环境实际安装的 SDK、Xcode、签名文件与系统工具。请以构建命令的输出和 README 的准备清单为准。
