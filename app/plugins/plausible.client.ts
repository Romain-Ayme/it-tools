import { defineNuxtPlugin } from '#imports';
import { plausible } from '@/modules/tracker/plausible';

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(plausible);
});
