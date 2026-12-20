// Service worker de la PWA DataCenter Simulator 3D.
// - coquille de l'application précachée (fonctionne hors-ligne)
// - navigation : réseau d'abord, repli sur le cache (index.html)
// - ressources statiques (JS/CSS/icônes hashés) : cache d'abord
// - requêtes /api/* : jamais interceptées (sauvegarde distante toujours en direct)
const VERSION = 'dc3d-v1';
const SCOPE = self.registration.scope;

function asset(rel) {
  return new URL(rel, SCOPE).href;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll([
      asset('./'),
      asset('./index.html'),
      asset('./manifest.webmanifest'),
      asset('./icons/icon-192.png'),
      asset('./icons/icon-512.png'),
      asset('./icons/icon-maskable-512.png')
    ])).catch(() => { /* précache best-effort */ })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k.startsWith('dc3d-') && k !== VERSION).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((cache) => cache.put(asset('./index.html'), copy)).catch(() => {});
        }
        return res;
      }).catch(async () => (await caches.match(asset('./index.html'))) || (await caches.match(asset('./'))) || Response.error())
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(VERSION).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => Response.error());
    })
  );
});
