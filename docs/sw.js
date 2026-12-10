// Generated from this build's Clef assets and central fonts.
const CACHE = 'clef-offline-79a0bd222f25361a';
const ASSETS = ["/index.html","/app.webmanifest","/challenge.0615e245.svg","/chevron-left.12eaebe6.svg","/clef.3f0a723c.js","/clef.fb9114ff.css","/favicon.b7d46bf2.ico","/icon-180.957ff02e.png","/play.ea36f943.svg","/statistics.4421deb2.svg","/icon-192.0990ef99.png","/icon-512.bad1a374.png","/bass.ed66ce95.svg","/flat.561b3d8d.svg","/ledger-line.b5b936f5.svg","/natural.2a040b51.svg","/notehead.84b1b895.svg","/piano.1500cfde.mp3","/sharp.e9bf02fc.svg","/stem.0715db2c.svg","/treble.904bacc8.svg","/paper-grain.42a1c42c.svg","/walnut.c14d26f5.jpg","/"];
const FONT_URLS = ["https://pub.alanjyu.com/fonts/basier/BasierCircle-Bold.woff2","https://pub.alanjyu.com/fonts/basier/BasierCircle-Medium.woff2","https://pub.alanjyu.com/fonts/basier/BasierCircle-SemiBold.woff2","https://pub.alanjyu.com/fonts/basier/BasierSquare-Bold.woff2","https://pub.alanjyu.com/fonts/basier/BasierSquare-Italic.woff2","https://pub.alanjyu.com/fonts/basier/BasierSquare-Medium.woff2","https://pub.alanjyu.com/fonts/basier/BasierSquare-Regular.woff2","https://pub.alanjyu.com/fonts/basier/BasierSquare-SemiBold.woff2"];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(async cache => {
    await cache.addAll(ASSETS);
    await Promise.all(FONT_URLS.map(async url => {
      const response = await fetch(new Request(url, {mode: 'cors', credentials: 'omit'}));
      if (!response.ok) throw new Error('Could not cache font: ' + url);
      await cache.put(url, response);
    }));
  }));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('clef-offline-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('message', event => {
  if (event.data === 'CLEF_OFFLINE_STATUS') event.source?.postMessage({type: 'CLEF_OFFLINE_READY'});
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (FONT_URLS.includes(url.href)) {
    // Use the saved font immediately, and refresh it when the host is reachable.
    const refresh = caches.open(CACHE).then(async cache => {
      const response = await fetch(new Request(url.href, {mode: 'cors', credentials: 'omit'}));
      if (response.ok) await cache.put(url.href, response.clone());
      return response;
    });
    event.waitUntil(refresh.catch(() => {}));
    // Vary: Origin is safe to ignore here: this cache belongs to Clef's origin,
    // and every stored font was fetched using that origin's anonymous CORS.
    event.respondWith(caches.open(CACHE).then(async cache =>
      (await cache.match(url.href, {ignoreVary: true})) || refresh));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    if (url.pathname === '/' || url.pathname === '/index.html') {
      event.respondWith(caches.open(CACHE).then(cache => cache.match('/index.html')));
    }
    return;
  }
  if (ASSETS.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(async cache => (await cache.match(url.pathname)) || fetch(event.request)));
  }
});
