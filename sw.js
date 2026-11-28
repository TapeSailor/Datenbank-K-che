// Service Worker: speichert die App-Dateien, damit die App auch offline startet.
// WICHTIG: Bei jeder Änderung an den App-Dateien VERSION erhöhen, sonst sieht das iPhone die neue Version nicht.
const VERSION = 'kueche-1.0.0';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './vendor/preact-htm.js',
  './js/main.js',
  './js/app.js',
  './js/db.js',
  './js/store.js',
  './js/images.js',
  './js/subscribe.js',
  './js/ui.js',
  './js/util.js',
  './js/components/common.js',
  './js/components/icons.js',
  './js/components/inventory.js',
  './js/components/items.js',
  './js/components/locations.js',
  './js/components/more.js',
  './js/components/shopping.js',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(ASSETS.map((a) => new Request(a, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(caches.match('./index.html').then((hit) => hit || fetch(req)));
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((cache) => cache.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
