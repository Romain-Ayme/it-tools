import { defineNuxtPlugin, useRouter } from '#imports';
import { config } from '@/config';
import { buildToolRedirectRoutes, buildToolRoutes } from '@/tools/tools-routes';

// Awaiting the registry here (tools-filter.json, external-tools.json and tools-settings.json fetches live in
// app/tools/index.ts top-level awaits) blocks plugin boot, and therefore the initial navigation, until the
// filtered tool list is known: both the routes below and the menu (useToolStore) read the same `tools` array.
export default defineNuxtPlugin(async () => {
  const router = useRouter();
  const { tools } = await import('@/tools');

  const demoRoutes =
    import.meta.env.DEV && config.app.env === 'development' ? (await import('@/ui/demo/demo.routes')).routes : [];

  for (const route of [...buildToolRoutes(tools), ...buildToolRedirectRoutes(tools), ...demoRoutes]) {
    router.addRoute(route);
  }
});
