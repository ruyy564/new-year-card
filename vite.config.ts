import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/**
 * Сборка в один самодостаточный файл: JS и CSS инлайнятся в dist/index.html.
 * Такой файл работает даже при открытии двойным кликом (file://), без сервера,
 * и его можно переслать в мессенджере как обычную открытку.
 */
function inlineSingleFile(): Plugin {
  let outDir = 'dist';
  return {
    name: 'ny-inline-single-file',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const htmlPath = resolve(outDir, 'index.html');
      if (!existsSync(htmlPath)) return;

      let html = readFileSync(htmlPath, 'utf8');

      html = html.replace(
        /<link\s+rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/g,
        (_match, href: string) => {
          const css = readFileSync(resolve(outDir, href), 'utf8');
          return `<style>${css}</style>`;
        },
      );

      html = html.replace(
        /<script\s+type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>/g,
        (_match, src: string) => {
          const js = readFileSync(resolve(outDir, src), 'utf8').replace(/<\/script/gi, '<\\/script');
          return `<script type="module">${js}</script>`;
        },
      );

      writeFileSync(htmlPath, html);

      const assets = resolve(outDir, 'assets');
      if (existsSync(assets)) rmSync(assets, { recursive: true, force: true });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [inlineSingleFile()],
  server: { host: true },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
  },
});
