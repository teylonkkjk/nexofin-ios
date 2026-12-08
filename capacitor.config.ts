import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.nexofin.app',
  appName: 'RS Finance',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#090B10',
    allowMixedContent: false,
    zoomEnabled: false,
    minWebViewVersion: 60,
  },
  ios: {
    contentInset: 'never',
    backgroundColor: '#090B10',
    preferredContentMode: 'mobile',
    allowsLinkPreview: false,
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'native',
      initialViewportFitValueHint: 'cover',
      style: 'DARK',
    },
  },
};

export default config;
