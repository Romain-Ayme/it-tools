import { defineNuxtPlugin } from '#imports';
import shadow from 'vue-shadow-dom';

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(shadow);
});
