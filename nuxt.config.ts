import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import VueI18n from '@intlify/unplugin-vue-i18n/vite';
import { NaiveUiResolver } from 'unplugin-vue-components/resolvers';
import IconsResolver from 'unplugin-icons/resolver';
import AutoImport from 'unplugin-auto-import/vite';
import Components from 'unplugin-vue-components/vite';
import Icons from 'unplugin-icons/vite';
import markdown from 'unplugin-vue-markdown/vite';
import Unocss from 'unocss/vite';
import svgLoader from 'vite-svg-loader';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import wasm from 'vite-plugin-wasm';
import { visualizer } from 'rollup-plugin-visualizer';
import fg from 'fast-glob';
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import Sitemap from 'vite-plugin-sitemap';

// Single app config (the former vite.config.ts was folded into this file). PWA lives in modules/pwa.ts.

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const appDir = resolve(rootDir, 'app');
const emptyShim = resolve(appDir, '_empty.ts');
const hostname = process.env.HOSTNAME;

// Locales are code-split: only en is bundled eagerly, the rest become lazy chunks.
const includeLocales = [resolve(rootDir, 'app/tools/*/locales/**'), resolve(rootDir, 'locales/**')];

function sitemapRoutes(): string[] {
  const paths = ['/', '/about'];
  fg.sync('app/tools/*/index.ts', { cwd: rootDir, absolute: true }).forEach((file) => {
    const content = readFileSync(file, 'utf-8');
    const pathMatch = content.match(/path:\s*['"`]([^'"`]+)['"`]/);
    if (pathMatch) {
      paths.push(pathMatch[1]);
    }
    const redirectMatch = content.match(/redirectFrom:\s*\[([^\]]+)\]/);
    if (redirectMatch?.[1]) {
      redirectMatch[1].match(/['"`]([^'"`]+)['"`]/g)?.forEach(p => paths.push(p.replace(/['"`]/g, '')));
    }
  });
  return paths;
}

// Where the app is served from; only seeds the `<base href>` (see app/utils/base-url.ts). The Docker image
// leaves it at `/` and nginx.conf rewrites the exact string `<base href="/">` per request.
function normalizeBaseUrl(value: string | undefined): string {
  const segments = (value ?? '').replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);

  if (segments.some(segment => segment === '..' || !/^[\w.~-]+$/.test(segment))) {
    throw new Error(`BASE_URL must be a plain path such as "/it-tools/", got ${JSON.stringify(value)}`);
  }

  return segments.length === 0 ? '/' : `/${segments.join('/')}/`;
}

// Runs before first paint: avoids a light flash for dark-mode users.
const darkModeScript = `(function () {
  try {
    var mode = localStorage.getItem('vueuse-color-scheme') || 'auto';
    if (mode === 'dark' || (mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
      // Unhead emits <meta name="theme-color"> after this script, so it may not exist yet.
      var setThemeColor = function () {
        var meta = document.querySelector('meta[name="theme-color"]');
        if (meta) { meta.setAttribute('content', '#1c1c1c'); }
        return !!meta;
      };
      if (!setThemeColor()) { document.addEventListener('DOMContentLoaded', setThemeColor); }
    }
  }
  catch (e) {}
})();`;

const darkModeStyle = `html { color-scheme: light; }
html.dark { color-scheme: dark; }
html, body { background-color: #f1f5f9; }
html.dark, html.dark body { background-color: #1c1c1c; }`;

const siteUrl = 'https://sharevb-it-tools.vercel.app';
const siteTitle = 'IT Tools - Handy online tools for developers';

function clientOnly(plugin: Plugin): Plugin {
  return { ...plugin, applyToEnvironment: env => env.name === 'client' };
}

export default defineNuxtConfig({
  ssr: false,
  future: {
    compatibilityVersion: 4,
  },
  nitro: {
    preset: 'static',
  },

  // Product code lives in app/; `@` points there (Nuxt's default `@` is srcDir, i.e. app/ too).
  // (Kept explicit so the alias does not depend on Nuxt's srcDir default.)
  alias: {
    '@': appDir,
  },

  // app/plugins/ and app/layouts/ are real Nuxt conventions now. i18n.plugin.ts is a plain module
  // (tools import `translate` from it), wrapped by i18n.client.ts: keep Nuxt from registering it.
  ignore: ['app/plugins/*.plugin.ts'],

  app: {
    // Ported from the former index.html. Hrefs stay relative: they resolve against `<base href>`.
    head: {
      htmlAttrs: { lang: 'en' },
      title: siteTitle,
      base: { href: normalizeBaseUrl(process.env.BASE_URL) },
      meta: [
        { charset: 'UTF-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1.0' },
        { name: 'theme-color', content: '#f1f5f9' },
        { name: 'msapplication-TileColor', content: '#da532c' },
        { property: 'og:url', content: `${siteUrl}/` },
        { property: 'og:type', content: 'website' },
        { property: 'og:image', content: `${siteUrl}/banner.png?v=2` },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:site', content: '@ittoolsdottech' },
        { name: 'twitter:creator', content: '@cthmsst' },
        { name: 'twitter:image', content: `${siteUrl}/banner.png?v=2` },
        { name: 'twitter:image:alt', content: siteTitle },
      ],
      style: [{ key: 'color-scheme', innerHTML: darkModeStyle }],
      script: [{ key: 'dark-mode', innerHTML: darkModeScript, tagPosition: 'head', tagPriority: 'high' }],
      link: [
        { rel: 'icon', href: 'favicon.ico' },
        { rel: 'author', href: 'humans.txt' },
        { rel: 'canonical', href: siteUrl },
        { rel: 'apple-touch-icon', sizes: '180x180', href: 'apple-touch-icon.png' },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: 'favicon-32x32.png' },
        { rel: 'icon', type: 'image/png', sizes: '16x16', href: 'favicon-16x16.png' },
        { rel: 'mask-icon', href: 'safari-pinned-tab.svg', color: '#18a058' },
        { rel: 'preload', href: 'home.custom.md', as: 'fetch', crossorigin: 'anonymous' },
        { rel: 'preload', href: 'tools-filter.json', as: 'fetch', crossorigin: 'anonymous' },
        { rel: 'preload', href: 'external-tools.json', as: 'fetch', crossorigin: 'anonymous' },
        { rel: 'preload', href: 'tools-settings.json', as: 'fetch', crossorigin: 'anonymous' },
      ],
    },
  },

  css: ['virtual:uno.css'],

  // unplugin-auto-import / unplugin-vue-components own auto-imports for now.
  imports: { autoImport: false },
  components: { dirs: [] },

  vite: {
    // `.md` files are compiled to Vue components by unplugin-vue-markdown.
    vue: {
      include: [/\.vue$/, /\.md$/],
    },
    plugins: [
      VueI18n({
        runtimeOnly: true,
        compositionOnly: true,
        fullInstall: true,
        include: includeLocales,
        strictMessage: false,
        escapeHtml: true,
      }),
      AutoImport({
        imports: [
          'vue',
          'vue-router',
          '@vueuse/core',
          'vue-i18n',
          {
            'naive-ui': ['useDialog', 'useMessage', 'useNotification', 'useLoadingBar'],
          },
        ],
        vueTemplate: true,
        dts: resolve(rootDir, 'auto-imports.d.ts'),
      }),
      Icons({ compiler: 'vue3' }),
      markdown(),
      svgLoader(),
      Components({
        dirs: [appDir],
        extensions: ['vue', 'md'],
        include: [/\.vue$/, /\.vue\?vue/, /\.md$/],
        resolvers: [NaiveUiResolver(), IconsResolver({ prefix: 'icon' })],
        // dtsTsx generates invalid `const 'Name.demo':` declarations for
        // components whose file names contain dots
        dtsTsx: false,
        dts: resolve(rootDir, 'components.d.ts'),
      }),
      Unocss(),
      // Browser-only shims: the (tiny) SPA server bundle must keep real node built-ins.
      clientOnly(nodePolyfills()),
      wasm(),
      // Opt-in: the Vite build always writes stats.html; keep Nuxt from clobbering it.
      process.env.ANALYZE ? visualizer({ filename: '.nuxt/stats.html' }) : undefined,
      hostname
        ? Sitemap({
            hostname,
            generateRobotsTxt: true,
            robots: [{ userAgent: '*', allow: '/' }],
            dynamicRoutes: sitemapRoutes(),
          })
        : undefined,
    ],
    // Vite-only (not top-level `alias`) so Nitro's server build is not affected by the node shims.
    resolve: {
      alias: {
        'node:fs/promises': emptyShim,
        'node:fs': emptyShim,
        // Must come before the bare `fs` entry: aliases match by prefix, so `fs` alone would rewrite
        // `fs/promises` to `_empty.ts/promises`. cron-parser's CronFileParser reaches for it.
        'fs/promises': emptyShim,
        'fs': emptyShim,
        '@babel/core': emptyShim,
        'isolated-vm': emptyShim,
        'onnxruntime-node': emptyShim,
        'unpdf/pdfjs': emptyShim,
        // The ONNX runtime files shipped by app/utils/transformers-env.ts; the package's `exports` don't list them.
        '@huggingface/transformers/dist': resolve(rootDir, 'node_modules/@huggingface/transformers/dist'),
        ...(process.env.VERCEL ? { 'webcrypto-liner-shim': emptyShim } : {}),
      },
    },
    define: {
      'import.meta.env.PACKAGE_VERSION': JSON.stringify(process.env.npm_package_version),
    },
    build: {
      target: 'esnext',
      reportCompressedSize: !process.env.VERCEL,
      rolldownOptions: {
        external: ['regex', './out/isolated_vm', 'isolated-vm', 'onnxruntime-node', 'unpdf/pdfjs'],
        output: {
          format: 'es',
          // Tesseract language data is fetched as `<langPath>/<lang>.traineddata.gz`, so the bundled files keep
          // their name and get the content hash as a directory instead (see app/tools/ocr-image/ocr-image.vue).
          // Everything must stay under `_nuxt/`: Nitro only publishes that directory of the client build.
          assetFileNames: ({ names }: { names: string[] }) =>
            names.some(name => name.endsWith('.traineddata.gz'))
              ? '_nuxt/assets/[hash]/[name][extname]'
              : '_nuxt/assets/[name]-[hash][extname]',
          codeSplitting: {
            // Merge the per-icon dynamic imports into one lazy chunk instead of ~450 tiny ones.
            // includeDependenciesRecursively must stay off, or entry chunks end up statically
            // importing it and drag the whole icon set into the startup payload.
            groups: [
              {
                name: 'tool-icons',
                test: /node_modules[\\/](?:@vicons[\\/]|@tabler[\\/]icons-vue[\\/]dist[\\/]esm[\\/]icons[\\/])/,
                includeDependenciesRecursively: false,
              },
            ],
          },
        },
      },
    },
    optimizeDeps: {
      include: [
        'isolated-vm',
        '@lezer/highlight',
        'pdfjs-dist',
        'onnxruntime-node',
        'onnxruntime-web',
        'unpdf',
        'unpdf/pdfjs',
        ...(process.env.VERCEL ? ['webcrypto-liner-shim'] : []),
      ],
    },
    server: {
      watch: {
        ignored: ['**/.pnpm-store/**'],
      },
      headers: {
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp',
      },
    },
  },
});
