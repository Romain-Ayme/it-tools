import { defineNuxtPlugin } from '#imports';
import { i18nPlugin } from './i18n.plugin';

// The messages (locales/** + app/tools/*/locales) are wired in i18n.plugin.ts, which stays a plain module
// because tools import `translate` / `appLocales` / `loadLocaleMessages` from it outside of any component.
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(i18nPlugin);
});
