import { defineNuxtPlugin, useRouter } from '#imports';
import { type ActiveLoader, useLoading } from 'vue-loading-overlay';
import { useAppTheme } from '@/ui/theme/themes';

export default defineNuxtPlugin(() => {
  const router = useRouter();
  const $loading = useLoading();
  let loader: ActiveLoader | null = null;
  let loaderTimeoutId: ReturnType<typeof setTimeout> | null = null;

  router.beforeEach((to, from) => {
    // Only show loading for actual route changes, not just query param changes
    if (to.path !== from.path) {
      const theme = useAppTheme();
      loaderTimeoutId = setTimeout(() => {
        // Scope the overlay to the routed page so the nav bar and menu stay visible; on the very
        // first navigation the layout isn't mounted yet and the overlay falls back to fullscreen.
        const pageContainer = document.querySelector<HTMLElement>('.page-content');
        loader = $loading?.show({
          color: theme.value.primary.color,
          ...(pageContainer ? { container: pageContainer } : {}),
        });
      }, 350);
    }
  });

  router.afterEach(() => {
    if (loaderTimeoutId) {
      clearTimeout(loaderTimeoutId);
      loaderTimeoutId = null;
    }
    if (loader) {
      loader.hide();
      loader = null;
    }
  });
});
