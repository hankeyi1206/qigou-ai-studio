import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cue.qigouaistudio',
  appName: '栖构 AI 设计工坊',
  webDir: 'dist',
  ios: { contentInset: 'automatic' },
  android: { backgroundColor: '#f6f7fb' }
};

export default config;
