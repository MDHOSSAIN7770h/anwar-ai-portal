const CACHE_NAME = 'anwar-ai-portal-v11';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './assets/icon.svg',
  './assets/tailwind.js',
  './assets/qrcode.min.js',
  './assets/ai_faq_100_bn.js',
  './assets/fontawesome.min.css',
  './assets/webfonts/fa-solid-900.woff2',
  './assets/webfonts/fa-solid-900.ttf',
  './assets/webfonts/fa-regular-400.woff2',
  './assets/webfonts/fa-brands-400.woff2',
  './assets/webfonts/fa-v4compatibility.woff2'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(APP_SHELL.map((url) => cache.add(url)));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Never cache live disk-database API calls or polling calls
  if (
    url.pathname === '/get-data' ||
    url.pathname === '/save' ||
    url.pathname === '/server-info' ||
    url.pathname === '/get-knowledge' ||
    url.pathname === '/scan-knowledge' ||
    url.pathname.endsWith('/data/database.json') ||
    url.pathname.endsWith('/data/knowledge_cache.json')
  ) {
    return;
  }

  if (event.request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  // Always check network first with no-store so updates on External Disk / PC arrive immediately
  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200) {
          const copy = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return networkRes;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html')))
  );
});
