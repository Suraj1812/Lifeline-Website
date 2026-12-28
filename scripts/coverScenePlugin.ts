import type { Plugin } from 'vite';

const START = '/components/experience/cover/start.ts';

/**
 * Adds the loading screen's 3D plant to index.html as a file of its own. Written in index.html itself, Vite would put it
 * in the same file as the whole site, and it would only start once all of that has arrived.
 */
export function coverScenePlugin(): Plugin {
  let isBuild = false;
  let file = '';
  const isSite = (path: string) => path === '/index.html';
  return {
    name: 'cover-scene',
    configResolved(config) { isBuild = config.command === 'build' && !config.build.ssr; },
    buildStart() { if (isBuild) file = this.emitFile({ type: 'chunk', id: START.slice(1), name: 'cover' }); },
    transformIndexHtml: {
      order: 'post',
      handler(_html, { path, bundle }) {
        if (!isSite(path)) return;
        const made = bundle && Object.values(bundle).find((item) => item.type === 'chunk' && item.facadeModuleId?.endsWith(START));
        if (isBuild && (!file || !made)) return;
        // In the body: an async file in the head can run before the loading screen it looks for has been read.
        return [{ tag: 'script', attrs: { type: 'module', async: true, src: made ? `/${made.fileName}` : START }, injectTo: 'body' as const }];
      },
    },
  };
}
