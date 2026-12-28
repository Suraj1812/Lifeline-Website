import path from 'node:path';
import { globSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from 'tailwindcss';
import { renderSiteChromeFallback, generatedFallbackModule, GENERATED_FALLBACK_PATH } from './fallback/generate';

// Loaded at runtime: Vite's config bundler can't inline CommonJS files that require() Node built-ins.
const require = createRequire(import.meta.url);
const tailwindConfig: { content: string[] } = require('./tailwind.config.cjs');
const scopeChromeCss: () => import('postcss').Plugin = require('./postcss-scope.cjs');

const root = path.resolve(__dirname, '..');

// Tailwind only generates classes for files listed in `content`; a component added to the chrome without
// being listed would render unstyled, so fail the build instead.
function contentCoverage(): Plugin {
  return {
    name: 'lifeline-site-chrome-content-coverage',
    generateBundle() {
      const listed = new Set(tailwindConfig.content.flatMap(pattern => globSync(pattern)));
      const missing = [...this.getModuleIds()]
        .map(id => id.split('?')[0])
        .filter(id => id.endsWith('.tsx') && !id.includes('/node_modules/') && !listed.has(id));
      if (missing.length) this.error(`Add these files to the content list in site-chrome/tailwind.config.cjs so Tailwind sees their classes:\n${missing.map(id => path.relative(root, id)).join('\n')}`);
    },
    // Hosting serves these two fixed names with no-cache; anything else emitted would never be referenced.
    writeBundle(_options, bundle) {
      const files = Object.keys(bundle).sort();
      if (files.join(',') !== 'chrome.css,chrome.js') this.error(`The site chrome must be exactly chrome.js + chrome.css, got: ${files.join(', ')}`);
    },
  };
}

// Regenerates the committed server fallback (blog/server/siteChromeFallback.generated.ts) from the real
// Navbar and Footer on every chrome build, so the static markup never drifts from the React takeover.
function staticFallback(): Plugin {
  return {
    name: 'lifeline-site-chrome-static-fallback',
    apply: 'build',
    async buildStart() {
      const fallback = await renderSiteChromeFallback(root);
      await writeFile(path.join(root, GENERATED_FALLBACK_PATH), generatedFallbackModule(fallback));
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, '');
  return {
    root,
    envDir: root,
    publicDir: false,
    plugins: [react(), contentCoverage(), staticFallback()],
    css: { postcss: { plugins: [tailwindcss(tailwindConfig), scopeChromeCss()] } },
    define: {
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      // Blog GA4 runs only on the live site's addresses; the blog browser tests set this to run it locally
      // (site-chrome/analyticsLoader.ts). A constant, so a production build drops the test-only code.
      __LIFELINE_GA4_ANY_HOST__: JSON.stringify(env.VITE_GA4_ANY_HOST === 'true'),
    },
    resolve: { alias: { '@': root } },
    build: {
      outDir: path.join(root, 'dist/site-chrome'),
      emptyOutDir: true,
      modulePreload: false,
      cssCodeSplit: false,
      sourcemap: false,
      rollupOptions: {
        input: path.join(root, 'site-chrome/main.tsx'),
        output: {
          format: 'es',
          inlineDynamicImports: true,
          entryFileNames: 'chrome.js',
          assetFileNames: asset => (asset.names.some(name => name.endsWith('.css')) ? 'chrome.css' : 'assets/[name]-[hash][extname]'),
        },
      },
    },
  };
});
