const CACHE_NAME = 'surprise-arena-v6.0';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './data/questions.js',
  './data/questions-mega.js',
  './data/casino-data.js',
  './data/party-data.js',
  './js/core.js',
  './js/quiz.js',
  './js/party.js',
  './js/racing.js',
  './js/knockout.js',
  './js/domino.js',
  './js/ashk.js',
  './js/screw.js',
  './js/tawla.js',
  './js/casino.js',
  './js/live-rooms.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});
