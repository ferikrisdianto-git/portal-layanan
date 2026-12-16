const CACHE_NAME = 'portal-karyawan-v1.0.3'; // naikkan angka ini setiap rilis frontend
const ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', event => {
  // Toleran: satu file gagal/404 tidak boleh menggagalkan seluruh instalasi service worker.
  event.waitUntil(
    caches.open(CACHE_NAME).then(c => Promise.allSettled(ASSETS.map(a => c.add(a))))
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function networkFirst(req) {
  const net = fetch(req, { cache: 'no-cache' }).then(resp => {
    if (resp && resp.ok && resp.type === 'basic') {
      const clone = resp.clone();
      caches.open(CACHE_NAME).then(c => c.put(req, clone)).catch(() => {});
    }
    return resp;
  });
  net.catch(() => {}); // cegah unhandled rejection bila kalah balapan dari timeout
  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000));
  return Promise.race([net, timeout]).catch(() =>
    caches.match(req, { ignoreSearch: true }).then(hit =>
      hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())
    )
  );
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Apps Script & pihak ketiga: langsung ke jaringan
  event.respondWith(networkFirst(req));
});
