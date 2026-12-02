import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.nexofin.app',
  appName: 'NexoFin',
  webDir: 'dist',
  ios: {
    contentInset: 'never',
    backgroundColor: '#090B10',
    preferredContentMode: 'mobile',
    allowsLinkPreview: false,
  },
};

export default config;
