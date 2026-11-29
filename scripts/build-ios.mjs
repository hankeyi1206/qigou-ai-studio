import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

if (process.platform !== 'darwin') {
  console.error('iOS 工程同步已完成，但 IPA 必须在 macOS + Xcode 环境构建。请在 Mac 执行 npm run build:ios，或使用 GitHub Actions 的 macOS 工作流。');
  process.exit(2);
}
const project = resolve('ios/App/App.xcodeproj');
if (!existsSync(project)) {
  console.error('未找到 ios/App/App.xcodeproj。请先运行：npx cap add ios');
  process.exit(1);
}
const result = spawnSync('xcodebuild', [
  '-project', project,
  '-scheme', 'App',
  '-destination', 'generic/platform=iOS Simulator',
  '-configuration', 'Debug',
  '-derivedDataPath', resolve('build/ios-simulator'),
  'build'
], { stdio: 'inherit' });
if (result.error) {
  console.error(`无法启动 Xcode：${result.error.message}。请安装 Xcode 与 Command Line Tools。`);
  process.exit(1);
}
if (result.status !== 0) process.exit(result.status ?? 1);
console.log('iOS 模拟器构建完成。签名 IPA 请在 macOS 使用 Apple Developer 证书/描述文件，或运行 GitHub Actions 构建工作流。');
