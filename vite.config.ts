import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const catalogPath = 'catalog/v1.json';
const catalogDirectory = fileURLToPath(new URL('./data/categories/', import.meta.url));
const primaryCategories = ['phones.json', 'laptops.json', 'headphones.json', 'tablets.json'];

function buildCatalog(): string {
  const files = readdirSync(catalogDirectory).filter((file) => file.endsWith('.json')).sort();
  const orderedFiles = [
    ...primaryCategories.filter((file) => files.includes(file)),
    ...files.filter((file) => !primaryCategories.includes(file)),
  ];
  const categories = orderedFiles.map((file) => JSON.parse(readFileSync(join(catalogDirectory, file), 'utf8')));
  return JSON.stringify({ schemaVersion: 1, categories });
}

function catalogPlugin(): Plugin {
  return {
    name: 'pickwise-catalog',
    configureServer(server) {
      server.middlewares.use(`/${catalogPath}`, (_request, response) => {
        try {
          const catalog = buildCatalog();
          response.setHeader('Content-Type', 'application/json; charset=utf-8');
          response.setHeader('Cache-Control', 'no-store');
          response.end(catalog);
        } catch (error) {
          server.config.logger.error(String(error));
          response.statusCode = 500;
          response.end();
        }
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: catalogPath, source: buildCatalog() });
    },
  };
}

// 相对路径同时支持 GitHub Pages 子目录和 Android WebView。
export default defineConfig(({ mode }) => ({
  // 与 Rollup 解析的入口文件使用同一个真实路径，兼容 Windows 目录联接。
  root: realpathSync(fileURLToPath(new URL('.', import.meta.url))),
  base: './',
  plugins: mode === 'android' ? [react()] : [react(), catalogPlugin()],
  build: {
    outDir: 'dist',
    target: 'es2020',
  },
}));
