import type { RouterConfig } from '@nuxt/schema';

export default {
  // The document is the app's scroller (see MenuLayout.vue)
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition;
    }
    if (to.path !== from.path) {
      return { top: 0 };
    }
  },
} satisfies RouterConfig;
