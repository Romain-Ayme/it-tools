import { defineNuxtPlugin } from '#imports';
import { create } from 'naive-ui';

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(create());
});
