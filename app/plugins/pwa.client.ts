import { defineNuxtPlugin } from '#imports';
import { appBaseUrl } from '@/utils/base-url';

// Not `registerSW()` from virtual:pwa-register. With a relative build base it hands
// workbox-window a relative `./sw.js`, and while the browser resolves that against our
// `<base href>` correctly, workbox-window's own bookkeeping resolves it against
// `location.href` instead (urlsMatch() in workbox-window). On a route one level deeper
// than the app root the two disagree, workbox mistakes its own worker for an external one
// and reloads the page under the user. Registering by absolute URL takes the trap away.
//
// What that costs us is the update handling `registerType: 'autoUpdate'` would have wired
// up, so it is reimplemented below.
export default defineNuxtPlugin(() => {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
    return;
  }

  // The worker calls skipWaiting()/clientsClaim() (see modules/pwa.ts), so a newly deployed
  // one takes over this page while it is still showing the previous build. Reload when that
  // happens -- otherwise the tab keeps running the old bundle until it navigates, and any
  // lazily imported chunk it reaches for has already been swept from the cache. A first
  // install claims the page too, and must not reload: only a *replacement* means the page
  // and its worker have diverged.
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloading) {
      reloading = true;
      window.location.reload();
    }
  });

  const registerServiceWorker = () => {
    navigator.serviceWorker
      .register(`${appBaseUrl}sw.js`, { scope: appBaseUrl })
      .catch((error) => console.error('Service worker registration failed:', error));
  };

  // Registering competes with the page's own loading, so it waits for `load` -- but plugins
  // can run behind awaits, so `load` may already have fired and waiting again would mean
  // never registering at all.
  if (document.readyState === 'complete') {
    registerServiceWorker();
  } else {
    window.addEventListener('load', registerServiceWorker, { once: true });
  }
});
