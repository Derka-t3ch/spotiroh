// Spotiroh — service worker : l'app s'ouvre vite et même sans réseau
const CACHE = 'spotiroh-v5-9';
const SHELL = ['./', 'index.html', 'app.css', 'v4.css', 'app.js', 'config.js', 'manifest.webmanifest', 'tracks.json',
  'js/v4/listen-guard.js', 'js/v4/audio-engine.js', 'js/v4/audio-analysis.js', 'js/v4/taste.js', 'js/v4/blindtest-core.js', 'js/v4/rooms-core.js', 'js/v4/party-games.js', 'js/v4/karaoke-core.js', 'js/v4/mp3-export.js',
  'radio/jingles.json', 'icons/icon-v2-192.png', 'icons/icon-v2-512.png', 'icons/apple-touch-icon-v2.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
const IMG = 'spotiroh-img', OFFLINE = 'spotiroh-offline';
// on garde au plus 300 images (les plus anciennes partent)
const trimImg = () => caches.open(IMG).then(c => c.keys().then(k => k.length > 300 && Promise.all(k.slice(0, k.length - 300).map(r => c.delete(r)))));
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE && x !== IMG && x !== OFFLINE).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
// sons téléchargés : servis depuis l'appareil, morceau par morceau (le lecteur peut avancer/reculer, iPhone compris)
async function offlineAudio(req, src) {
  const c = await caches.open(OFFLINE);
  const hit = await c.match(src, { ignoreVary: true });
  if (!hit) { try { return await fetch(src, { mode: 'cors' }); } catch (x) { return new Response('', { status: 504 }); } }
  const blob = await hit.blob(), size = blob.size;
  const type = hit.headers.get('content-type') || (/\.mp3(\?|$)/i.test(src) ? 'audio/mpeg' : 'audio/mp4');
  const range = req.headers.get('range');
  if (!range) return new Response(blob, { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(size), 'Accept-Ranges': 'bytes' } });
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  let start = m[1] ? +m[1] : 0, end = m[2] ? +m[2] : size - 1;
  if (!m[1] && m[2]) { start = Math.max(0, size - +m[2]); end = size - 1; }
  end = Math.min(end, size - 1);
  if (start >= size || start > end) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(blob.slice(start, end + 1, type), { status: 206, headers: { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}
const SCOPE_PATH = new URL(self.registration.scope).pathname;
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin === location.origin && url.pathname.startsWith(SCOPE_PATH + 'offline-audio/')) {
    e.respondWith(offlineAudio(e.request, decodeURIComponent(url.pathname.slice((SCOPE_PATH + 'offline-audio/').length))));
    return;
  }
  // pochettes et photos stockées sur Supabase : gardées sur l'appareil (affichage instantané, marche hors ligne)
  if (/\.supabase\.co$/.test(url.hostname) && url.pathname.includes('/storage/v1/object/public/') && /\.(jpe?g|png|webp|gif)$/i.test(url.pathname) && !url.search.includes('story=')) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok || res.type === 'opaque') { const c = res.clone(); caches.open(IMG).then(x => x.put(e.request, c)).then(trimImg); } return res; })));
    return;
  }
  if (url.origin !== location.origin || url.pathname.includes('/audio/')) return;
  const isCover = url.pathname.includes('/covers/') || url.pathname.includes('/icons/');
  e.respondWith(isCover
    ? caches.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return res; }))
    : fetch(e.request).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return res; })
        .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});

// ---------- notifications push ----------
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'Spotiroh', body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'Spotiroh';
  const opts = {
    body: d.body || '',
    icon: 'icons/icon-v2-192.png',
    badge: 'icons/badge-96.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { url: d.url || '#/' },
    vibrate: [80, 40, 80],
  };
  e.waitUntil(Promise.all([
    self.registration.showNotification(title, opts),
    d.badge && self.navigator && self.navigator.setAppBadge ? self.navigator.setAppBadge(d.badge).catch(() => {}) : null,
  ]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  // seulement une page de l'app (jamais un site externe ni un lien javascript:)
  let target = self.registration.scope;
  try { const u = new URL((e.notification.data && e.notification.data.url) || '#/', self.registration.scope); if (u.origin === self.location.origin) target = u.href; } catch (x) { /* lien invalide : accueil */ }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const w = list.find(c => c.url.startsWith(self.registration.scope));
    if (w) { w.focus(); return w.navigate ? w.navigate(target).catch(() => w.postMessage({ go: target })) : w.postMessage({ go: target }); }
    return self.clients.openWindow(target);
  }));
});
