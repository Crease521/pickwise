import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// base 用相对路径，这样同一份构建产物既能放 GitHub Pages 子目录，
// 也能被 Capacitor 塞进安卓 WebView（file:// 协议）里正常加载。
export default defineConfig({
  // 与 Rollup 解析的入口文件使用同一个真实路径，兼容 Windows 目录联接。
  root: realpathSync(fileURLToPath(new URL('.', import.meta.url))),
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    target: 'es2020',
  },
});
