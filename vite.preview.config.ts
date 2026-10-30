import { defineConfig } from 'vite';

// Only used by `pnpm preview`: serves the static Nuxt output (.output/public).
export default defineConfig({
  preview: {
    port: 5050,
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
});
