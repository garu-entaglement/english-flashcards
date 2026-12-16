// English Notebook PWA. CacheStorage is independent from study records in localStorage.
const CACHE_PREFIX = 'english-flashcards-pwa-';
const CACHE = CACHE_PREFIX + 'v11';
const ROOT = new URL('./', self.location.href);
const INDEX = new URL('index.html', ROOT).href;
const SHELL = ["index.html","manifest.webmanifest","icon-v2-192.png","icon-v2-512.png","decks.tsv","essential-words-01.tsv","essential-words-02.tsv","essential-words-03.tsv","essential-words-04.tsv","essential-words-05.tsv","essential-phrases-01.tsv","essential-phrases-02.tsv","essential-phrases-03.tsv","essential-phrases-04.tsv","essential-phrases-05.tsv","exam26-w.tsv","exam26-k.tsv","exam26-t.tsv","essential-words-06.tsv","essential-phrases-06.tsv","essential-phrases-07.tsv","essential-phrases-08.tsv","essential-phrases-09.tsv","essential-phrases-10.tsv"];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL.map(path => new Request(new URL(path, ROOT), {cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return;
  const path = url.pathname.slice(ROOT.pathname.length);
  const navigation = req.mode === 'navigate' && (path === '' || path === 'index.html');
  if (!navigation && !/^(?:[\w-]+\.tsv|manifest\.webmanifest|icon-(?:v2-)?(?:192|512)\.png)$/.test(path)) return;
  const key = navigation ? INDEX : req;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(req);
      if (response.ok && response.type === 'basic') {
        try { await cache.put(key, response.clone()); } catch (error) { console.warn('PWA cache:', error); }
        return response;
      }
      return (await cache.match(key)) || response;
    } catch (error) {
      return (await cache.match(key)) || new Response('Offline: connect to the internet and try again.', {status:503, headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }
  })());
});
