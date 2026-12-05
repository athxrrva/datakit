import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

const policy = "default-src 'self'; connect-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob: data:; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'"
export default defineConfig({
  base: process.env.DATAKIT_BASE || '/',
  worker: { format: 'es' },

  plugins: [react(), tailwind(), {
    name: 'datakit-offline',
    apply: 'build',
    transformIndexHtml: html => html.replace('<meta charset="UTF-8">', `<meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="${policy}">`),
    generateBundle(_, bundle) {
      const assets = ['./', './index.html', './manifest.webmanifest', './icon.svg', ...Object.keys(bundle).filter(path => !path.endsWith('.html')).map(path => './' + path)]
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: `
const assets = ${JSON.stringify(assets)};
const assetUrls = new Set(assets.map(path => new URL(path, self.registration.scope).href));
const cachePrefix = 'datakit-' + new URL(self.registration.scope).pathname + '-';
const cacheName = cachePrefix + assets.join('').split('').reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) | 0, 0);
self.addEventListener('install', event => event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets))));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  const key = event.request.mode === 'navigate' ? new URL('./index.html', self.registration.scope).href : event.request.url;
  if (!assetUrls.has(key)) return;
  event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(key, { ignoreVary: true })) || fetch(event.request)));
});` })
    },
  }],
})
