import type { CapacitorConfig } from '@capacitor/cli';

// 安卓端就是把 dist/ 装进 WebView。appId 建议改成你自己的域名反写，
// 一旦上架应用商店就不能再改。
const config: CapacitorConfig = {
  appId: 'io.github.pickwise.app',
  appName: '挑明白',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
