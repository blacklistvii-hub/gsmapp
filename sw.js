const CACHE_NAME = 'gsm-workspace-cache-v52';
const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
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
    caches.open(CACHE_NAME).then(cache => cache.addAll(urlsToCache))
  );
  self.skipWaiting();
});

// Activate & hapus cache lama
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

// Network-first fetch agar update terbaru langsung terlihat
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
