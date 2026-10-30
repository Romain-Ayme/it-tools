import { defineNuxtPlugin } from '#imports';
import { toolsSettings } from '@/tools-settings';
import store from '@/tools/pomodoro-timer/app/store';

// Top-level await in tools-settings.ts delays this plugin until tools-settings.json is fetched.
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.config.globalProperties.$itToolsSettings = toolsSettings;
  nuxtApp.vueApp.use(store, 'pomodoro-store');
});
