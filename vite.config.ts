import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base 用相对路径，这样同一份构建产物既能放 GitHub Pages 子目录，
// 也能被 Capacitor 塞进安卓 WebView（file:// 协议）里正常加载。
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    target: 'es2020',
  },
});
