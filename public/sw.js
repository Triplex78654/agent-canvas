// Web version only (the desktop app never registers it).
// Network first, so a new version is picked up right away; the last copy of each page/file of the site
// is kept so the app still opens offline.
const CACHE_NAME = 'agent-canvas-pwa-v2';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Only the site's own files: AI providers, Ollama and other sites are never cached.
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        // Offline navigation to any page: serve the app shell.
        if (request.mode === 'navigate') {
          const shell = (await caches.match('/')) || (await caches.match('/index.html'));
          if (shell) return shell;
        }
        return Response.error();
      })
  );
});
