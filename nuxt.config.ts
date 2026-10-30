export default defineNuxtConfig({
  ssr: false,
  future: {
    compatibilityVersion: 4,
  },
  nitro: {
    preset: 'static',
  },
})
