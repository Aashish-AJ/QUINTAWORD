const CACHE_NAME = 'quintaword-v6';
const CORE = ['./', 'index.html', 'manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(CORE)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  // Never touch cross-origin requests (dictionary APIs etc.)
  if(url.origin !== self.location.origin) return;
  // The owner's settings files must always be fresh
  if(/(word|board)-config\.json$/.test(url.pathname)){
    event.respondWith(fetch(req));
    return;
  }
  const isCore = req.mode === 'navigate' || /(index\.html|manifest\.json|\/)$/.test(url.pathname);
  if(isCore){
    // network-first so updates reach users, cache as offline fallback
    event.respondWith(
      fetch(req).then((res) => {
        if(res.ok){
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req).then((r) => r || caches.match('index.html')))
    );
    return;
  }
  // static assets: cache-first
  event.respondWith(
    caches.match(req).then((r) => r || fetch(req).then((res) => {
      if(res.ok){
        const copy = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(req, copy));
      }
      return res;
    }))
  );
});
