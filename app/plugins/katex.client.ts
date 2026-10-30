import { defineNuxtPlugin } from '#imports';
import Vue3Katex from 'vue3-katex';
import 'katex/dist/katex.min.css';

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(Vue3Katex);
});
