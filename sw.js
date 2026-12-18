// Keep a complete release together until the previous clients close.
const ROOT = new URL('./', self.location.href);
const PREFIX = 'english-flashcards-pwa-' + ROOT.pathname + ':';
const CACHE = PREFIX + 'rc-0cbb68fa8c67132c';
const SHELL = ["index.html","manifest.webmanifest","icon-v2-192.png","icon-v2-512.png","decks.tsv","essential-words-01.tsv","essential-words-02.tsv","essential-words-03.tsv","essential-words-04.tsv","essential-words-05.tsv","essential-phrases-01.tsv","essential-phrases-02.tsv","essential-phrases-03.tsv","essential-phrases-04.tsv","essential-phrases-05.tsv","exam26-w.tsv","exam26-k.tsv","exam26-t.tsv","essential-words-06.tsv","essential-phrases-06.tsv","essential-phrases-07.tsv","essential-phrases-08.tsv","essential-phrases-09.tsv","essential-phrases-10.tsv"];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache =>
    cache.addAll(SHELL.map(p => new Request(new URL(p, ROOT), {cache:'reload'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))));
});
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return;
  const path = url.pathname.slice(ROOT.pathname.length);
  const nav = req.mode === 'navigate' && (path === '' || path === 'index.html');
  if (!nav && (path === 'index.html' || !SHELL.includes(path))) return;
  const key = new URL(nav ? 'index.html' : path, ROOT).href;
  event.respondWith((async () => {
    try {
      const cached = await (await caches.open(CACHE)).match(key);
      if (cached && cached.ok) {
        // Cloudflare may redirect index.html to /. Navigation requests use manual
        // redirect mode and cannot accept an already-followed redirect response.
        return nav && cached.redirected
          ? new Response(cached.body, {status:cached.status, statusText:cached.statusText, headers:cached.headers})
          : cached;
      }
    } catch {}
    try {
      // Preserve the original request's navigation and redirect mode on a cache miss.
      return await fetch(req);
    }
    catch { return new Response('オフラインで開けません。接続後に再度お試しください。', {status:503, headers:{'Content-Type':'text/plain; charset=utf-8'}}); }
  })());
});
