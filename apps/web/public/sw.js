const STATIC_CACHE_NAME = 'kingpdf-shell-v3';
const SHELL_URLS = [
  '/',
  '/tools',
  '/features',
  '/how-it-works',
  '/faq',
  '/security',
  '/manifest.webmanifest',
  '/favicon.ico',
  '/favicon-32x32.png',
  '/apple-touch-icon.png',
  '/icon-192x192.png',
  '/brand/king-pdf-logo-sm.webp',
  '/brand/king-pdf-logo-sm.png',
  '/pdf.worker.min.mjs',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== STATIC_CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // STRICT SECURITY BOUNDARY: Never cache API routes, private downloads, uploads, or admin endpoints.
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.includes('/downloads/') ||
    url.pathname.includes('/uploads') ||
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/account')
  ) {
    return;
  }

  // Network-first for HTML/navigation so tool pages stay fresh when online, cache fallback when offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(STATIC_CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('/')))
    );
    return;
  }

  // Stale-while-revalidate strictly for static assets
  if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/brand/') ||
    url.pathname === '/pdf.worker.min.mjs' ||
    url.pathname === '/icon.svg' ||
    url.pathname === '/favicon.ico'
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC_CACHE_NAME).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    );
  }
});
