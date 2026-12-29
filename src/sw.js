// sw.js: keeps the card, the QR page and the plain on the phone, so they open without signal.
// Files carry the version of the build in their address, so a new page never runs with old code.
const V = '__V__', SHELL = ['/', '/card/', '/me/', '/me/add/', '/press/', ...['style.css', 'strokes.js', 'portrait.js', 'news.js', 'site.js', 'exchange.js', 'press.js', 'me.js', 'add.js', 'qr.js'].map(f => `/${f}?${V}`), '/fonts/jost.woff2', '/portrait-cut.webp', '/portrait-contact.webp', '/icon.svg__ICON__', '/card/manifest.webmanifest', '/me/manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.vcf')) return; // the script behind the site and the card with his numbers are never cached
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(u.pathname, c)); } return r; }).catch(() => caches.match(u.pathname).then(r => r || caches.match('/'))));
  else e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true }))));
});
