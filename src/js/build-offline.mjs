import { copyFile, readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { basename, extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Follow the local asset graph and explicitly collect the central font URLs.
const output = process.argv[2]
  ? pathToFileURL(resolve(process.argv[2]) + '/')
  : new URL('../../docs/', import.meta.url);
// Publish a stable absolute sharing URL without adding the preview to offline downloads.
const previewName = 'clef-preview.png';
await copyFile(new URL('../img/social/clef-preview.png', import.meta.url), new URL(previewName, output));
const files = await readdir(output, { recursive: true });
const candidates = files.map(file => file.replaceAll('\\', '/'))
  .filter(file => file !== previewName && /\.(?:js|css|webmanifest|png|ico|svg|jpg|jpeg|webp|mp3)$/.test(file) && !/(?:^|\/)sw\.js$/.test(file));
const assets = new Set(['index.html']);
const fonts = new Set();
const queue = ['index.html'];
const hash = createHash('sha256');
while (queue.length) {
  const file = queue.shift();
  const content = await readFile(new URL(file, output));
  hash.update(file).update(content);
  if (!['.html', '.js', '.css', '.webmanifest'].includes(extname(file))) continue;
  const text = content.toString();
  if (extname(file) === '.css') {
    for (const url of text.match(/https:\/\/pub\.alanjyu\.com\/fonts\/basier\/[A-Za-z0-9_-]+\.woff2(?:\?[^\s"'()]*)?/g) || []) fonts.add(url);
  }
  for (const candidate of candidates) {
    if (!assets.has(candidate) && text.includes(basename(candidate))) {
      assets.add(candidate);
      queue.push(candidate);
    }
  }
}
const fontURLs = [...fonts].sort();
fontURLs.forEach(url => hash.update(url));
const version = hash.digest('hex').slice(0, 16);
const urls = [...assets].map(file => '/' + file);
urls.push('/');
const worker = `// Generated from this build's Clef assets and central fonts.
const CACHE = 'clef-offline-${version}';
const ASSETS = ${JSON.stringify(urls)};
const FONT_URLS = ${JSON.stringify(fontURLs)};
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
`;
await writeFile(new URL('sw.js', output), worker);
await writeFile(new URL('CNAME', output), 'clef.alanjyu.com\n');
await writeFile(new URL('.nojekyll', output), '');
console.log(`Clef offline: ${assets.size} local assets, ${fontURLs.length} central fonts, version ${version}`);
