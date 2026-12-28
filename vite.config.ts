import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { coverScenePlugin } from './scripts/coverScenePlugin';

// This copy of the site always runs in test mode: test payments, and orders and leads in the test collections.
process.env.VITE_STAGING_MODE = 'true';
process.env.VITE_API_URL = '/api';

export default defineConfig({
  appType: 'spa',
  build: {
    rollupOptions: {
      input: { main: path.resolve(__dirname, 'index.html'), blog: path.resolve(__dirname, 'blog-studio/index.html') },
    },
  },
  server: { port: 3000 },
  plugins: [react(), coverScenePlugin()],
  define: { __META_PIXEL_ANY_HOST__: 'false' },
  resolve: { alias: { '@': path.resolve(__dirname, '.') } },
});
