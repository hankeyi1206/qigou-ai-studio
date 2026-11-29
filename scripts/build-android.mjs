import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const release = process.argv.includes('--release');
const gradle = resolve('android', process.platform === 'win32' ? 'gradlew.bat' : 'gradlew');
if (!existsSync(gradle)) {
  console.error('未找到 Android 原生工程。请先运行：npm run cap:add（或 npx cap add android）');
  process.exit(1);
}
const defaultSdk = process.platform === 'win32'
  ? join(process.env.LOCALAPPDATA || homedir(), 'Android', 'Sdk')
  : process.platform === 'darwin'
    ? join(homedir(), 'Library', 'Android', 'sdk')
    : join(homedir(), 'Android', 'Sdk');
const sdkPath = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || defaultSdk;
if (!existsSync(sdkPath)) {
  console.error(`未找到 Android SDK：${sdkPath}\n请安装 Android Studio 与 Android SDK Platform 36 / Build Tools 36.0.0，并设置 ANDROID_HOME 或 ANDROID_SDK_ROOT。`);
  process.exit(1);
}
process.env.ANDROID_HOME ||= sdkPath;
process.env.ANDROID_SDK_ROOT ||= sdkPath;
const task = release ? 'assembleRelease' : 'assembleDebug';
const result = spawnSync(gradle, [task], { cwd: resolve('android'), stdio: 'inherit', shell: process.platform === 'win32' });
if (result.error) {
  console.error(`无法启动 Gradle：${result.error.message}。请安装 Android Studio、Android SDK，并设置 ANDROID_HOME。`);
  process.exit(1);
}
if (result.status !== 0) process.exit(result.status ?? 1);
console.log(`Android ${release ? 'Release' : 'Debug'} APK 已生成：android/app/build/outputs/apk/${release ? 'release' : 'debug'}/app-${release ? 'release' : 'debug'}.apk`);
if (release && !process.env.ANDROID_KEYSTORE_PATH) console.log('提示：未提供 ANDROID_KEYSTORE_PATH，此 Release APK 将未签名；勿将签名文件提交到仓库。');
