const CACHE_NAME = 'gsm-workspace-cache-v65b';
const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
  '/styles.css?v=65',
  '/assets/logo-gsm-banner.png',
  '/assets/logo-gsm-white.png',
  '/assets/logo-gsm-mark-white.png',
  '/assets/favicon-64.png',
  '/icon-192x192.png',
  '/icon-512x512.png'
];

// Install Service Worker
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(urlsToCache).catch(() => {}))
  );
  self.skipWaiting();
});

// Activate & hapus cache versi lama agar pengguna tidak pernah terjebak versi lama
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames =>
      Promise.all(
        cacheNames.map(cache => {
          if (cache !== CACHE_NAME) return caches.delete(cache);
        })
      )
    )
  );
  self.clients.claim();
});

// Network-first untuk aset statis same-origin saja (JANGAN pernah cache API Google/Firebase!)
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (/masyarakat-rm\.js|year2026-archive\.js|imt-archive-2026\.js|data\.js/i.test(url.pathname)) return;
  event.respondWith(
    fetch(event.request)
      .then(resp => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then(c => c.put(event.request, copy)).catch(() => {});
        }
        return resp;
      })
      .catch(() => caches.match(event.request))
  );
});
