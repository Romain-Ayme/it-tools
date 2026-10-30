import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { defineNuxtModule } from '@nuxt/kit';
import { generateSW } from 'workbox-build';

// Ports the VitePWA block of vite.config.ts. vite-plugin-pwa and @vite-pwa/nuxt both emit the
// worker during the *client* build, whose output Nuxt serves from `/_nuxt/`, and before Nitro has
// prerendered the HTML shell -- so `sw.js` would land under the wrong URL and index.html would
// never be precached. Generating it from Nitro's `compiled` hook, against the final
// `.output/public`, gives the same `sw.js` + `manifest.webmanifest` the Vite build produced.
//
// Registration stays manual (app/plugins/pwa.client.ts), like `injectRegister: false` before.

const manifest = {
  name: 'IT Tools',
  short_name: 'IT Tools',
  description: 'Aggregated set of useful tools for developers.',
  display: 'standalone',
  // Every URL is relative to the manifest itself, which the browser fetches from the app root,
  // so the manifest does not need to know where that root is.
  start_url: './?utm_source=pwa&utm_medium=pwa',
  scope: './',
  orientation: 'any',
  theme_color: '#18a058',
  background_color: '#f1f5f9',
  icons: [
    { src: './favicon-16x16.png', type: 'image/png', sizes: '16x16' },
    { src: './favicon-32x32.png', type: 'image/png', sizes: '32x32' },
    { src: './android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
    { src: './android-chrome-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
  ],
};

export default defineNuxtModule({
  meta: { name: 'it-tools:pwa' },
  setup(_options, nuxt) {
    nuxt.options.app.head.link ||= [];
    nuxt.options.app.head.link.push({ rel: 'manifest', href: 'manifest.webmanifest' });

    nuxt.hook('nitro:init', (nitro) => {
      if (nitro.options.dev) {
        return;
      }

      nitro.hooks.hook('compiled', async () => {
        const publicDir = nitro.options.output.publicDir;

        await mkdir(publicDir, { recursive: true });
        await writeFile(join(publicDir, 'manifest.webmanifest'), `${JSON.stringify(manifest)}\n`);

        const fullPrecache = process.env.VITE_PWA_FULL_PRECACHE === 'true' && !process.env.VITE_VERCEL_DEPLOY;

        const { count, size, warnings } = await generateSW({
          globDirectory: publicDir,
          swDest: join(publicDir, 'sw.js'),
          skipWaiting: true,
          clientsClaim: true,
          // Precache only the app shell so the service worker doesn't download every
          // tool chunk and WASM binary (~160 MB) on first visit; hashed assets are
          // cached on demand as tools are opened. Set VITE_PWA_FULL_PRECACHE=true to
          // restore full offline precaching of everything.
          globPatterns: fullPrecache ? ['**/*.{js,wasm,css,html}'] : ['**/*.{css,html}'],
          maximumFileSizeToCacheInBytes: 25 * 1024 ** 2,
          // Runtimes and data that only one tool needs and that are far too big to download up front, even for a full
          // precache: ffmpeg core (~31 MB), the ONNX runtime used by the transformers.js tools (~21 MB), tesseract
          // cores (~3.7 MB each) and OCR language data. They are fetched when their tool runs and kept by the runtime
          // caches below once used (OCR language data by tesseract.js itself, in IndexedDB).
          globIgnores: [
            '**/node_modules/**/*',
            '**/ffmpeg-core-*',
            '**/ort-wasm-simd-threaded*',
            '**/tesseract-core-*',
            '**/*.traineddata*',
          ],
          // Relative, like every other precache entry: workbox resolves them against the
          // service worker's own URL, so the same sw.js works under any deployment path.
          navigateFallback: 'index.html',
          runtimeCaching: [
            {
              urlPattern: ({ sameOrigin, request }) =>
                sameOrigin && (request.destination === 'script' || request.destination === 'worker'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'app-chunks',
                expiration: { maxEntries: 2000, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: ({ sameOrigin, url }) => sameOrigin && url.pathname.endsWith('.wasm'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'app-wasm',
                expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        });

        warnings.forEach((warning) => console.warn(`[pwa] ${warning}`));
        console.info(`[pwa] sw.js precaches ${count} files (${(size / 1024).toFixed(1)} KiB)`);
      });
    });
  },
});
