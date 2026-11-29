import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cue.qigouaistudio',
  appName: 'Nestform AI Design Studio',
  webDir: 'dist',
  ios: { contentInset: 'automatic' },
  android: { backgroundColor: '#f6f7fb' }
};

export default config;
