import { URL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import wasm from 'vite-plugin-wasm';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import markdown from 'unplugin-vue-markdown/vite';
import svgLoader from 'vite-svg-loader';
import AutoImport from 'unplugin-auto-import/vite';
import Components from 'unplugin-vue-components/vite';
import { NaiveUiResolver } from 'unplugin-vue-components/resolvers';
import Icons from 'unplugin-icons/vite';
import IconsResolver from 'unplugin-icons/resolver';
import VueI18n from '@intlify/unplugin-vue-i18n/vite';
import { configDefaults, defineConfig } from 'vitest/config';

// Vitest-only config. The app itself is built by Nuxt (see nuxt.config.ts); this mirrors the
// subset of its Vite setup that unit tests need (aliases, auto-imports, SFC/markdown/i18n transforms).
const emptyShim = fileURLToPath(new URL('./app/_empty.ts', import.meta.url));
const includeLocales = [resolve(__dirname, 'app/tools/*/locales/**'), resolve(__dirname, 'locales/**')];

export default defineConfig({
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
      dts: false,
    }),
    Icons({ compiler: 'vue3' }),
    vue({
      include: [/\.vue$/, /\.md$/],
    }),
    vueJsx(),
    markdown(),
    svgLoader(),
    Components({
      dirs: ['app/'],
      extensions: ['vue', 'md'],
      include: [/\.vue$/, /\.vue\?vue/, /\.md$/],
      resolvers: [NaiveUiResolver(), IconsResolver({ prefix: 'icon' })],
      dtsTsx: false,
      dts: false,
    }),
    nodePolyfills(),
    wasm(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./app', import.meta.url)),
      'node:fs/promises': emptyShim,
      'node:fs': emptyShim,
      // Must come before the bare `fs` entry: aliases match by prefix.
      'fs/promises': emptyShim,
      'fs': emptyShim,
      '@babel/core': emptyShim,
      'isolated-vm': emptyShim,
      'onnxruntime-node': emptyShim,
      'unpdf/pdfjs': emptyShim,
      '@huggingface/transformers/dist': fileURLToPath(
        new URL('./node_modules/@huggingface/transformers/dist', import.meta.url),
      ),
      'webcrypto-liner-shim': !process.env.VERCEL ? 'webcrypto-liner-shim' : emptyShim,
    },
  },
  define: {
    'import.meta.env.PACKAGE_VERSION': JSON.stringify(process.env.npm_package_version),
  },
  test: {
    // scripts/*.test.mjs use node:test (run with `node --test scripts`), not Vitest.
    exclude: [...configDefaults.exclude, '**/*.e2e.spec.ts', 'scripts/**'],
    // Several suites assert on formatted dates and offsets (date-time-converter,
    // days-calculator, crontab-generator). Without a fixed zone they fail on any
    // machine that is not on UTC.
    env: { TZ: 'UTC' },
    // Only a handful of suites touch the DOM; they opt in with a
    // `// @vitest-environment jsdom` docblock.
    environment: 'node',
    server: {
      deps: {
        inline: ['otpauth-migration', 'proto'],
      },
    },
  },
});
