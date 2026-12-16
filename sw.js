/* Apex Rush - service worker: il gioco parte anche senza rete dopo il primo avvio.
   File del gioco (html/js/css): prima la rete (così gli aggiornamenti arrivano subito), se manca la rete o è lenta si usa la copia salvata.
   Immagini, font e audio: prima la copia salvata. La voce della radio (17 MB) si salva la prima volta che viene richiesta, in una cache a parte (MEDIA) che gli aggiornamenti non cancellano.
   I salvataggi NON passano di qui: stanno in localStorage (chiavi apex.*). Per forzare un aggiornamento dei file in cache cambia VERSION. */
const VERSION = 'apex-v21';
const MEDIA = 'apex-media-1';                           // audio pesante (voce radio 17 MB, motori, musica): sopravvive agli aggiornamenti, così non si riscarica ogni volta
const BIG = /\/assets\/audio\/.*\.(wav|mp3|json)$/i;
const CORE = [
 "./",
 "index.html",
 "style.css",
 "manifest.webmanifest",
 "champ.js",
 "crash.js",
 "engine.js",
 "game.js",
 "saves.js",
 "garage.js",
 "home3d.js", "vox.js", "voxview.js", "chargen.js", "carmodel.js", "cargen.js", "custom.js",
 "incident.js",
 "music.js",
 "phys.js",
 "pit.js",
 "pitfx.js",
 "radio.js",
 "setup.js",
 "strat.js",
 "sys.js",
 "teams.js",
 "three.min.js",
 "tracks.js",
 "f1pace.js",
 "tyres.js",
 "assets/driver.png",
 "assets/audio/radio_en.json",
 "assets/audio/radio_open_orig.wav",
 "assets/audio/theme.mp3",
 "assets/audio/engines/audi.wav",
 "assets/audio/engines/engines.json",
 "assets/audio/engines/ferrari.wav",
 "assets/audio/engines/honda.wav",
 "assets/audio/engines/mercedes.wav",
 "assets/audio/engines/redbull.wav",
 "assets/cars/aurora.png",
 "assets/cars/aurora_3d.png",
 "assets/cars/aurora_side.png",
 "assets/cars/cobalt.png",
 "assets/cars/cobalt_3d.png",
 "assets/cars/cobalt_side.png",
 "assets/cars/ember.png",
 "assets/cars/ember_3d.png",
 "assets/cars/ember_side.png",
 "assets/cars/falcon.png",
 "assets/cars/falcon_3d.png",
 "assets/cars/falcon_side.png",
 "assets/cars/mistral.png",
 "assets/cars/mistral_3d.png",
 "assets/cars/mistral_sf26.png",
 "assets/cars/mistral_side.png",
 "assets/cars/obsidian.png",
 "assets/cars/obsidian_3d.png",
 "assets/cars/obsidian_side.png",
 "assets/cars/orion.png",
 "assets/cars/orion_3d.png",
 "assets/cars/orion_side.png",
 "assets/cars/safetycar.png",
 "assets/cars/solaris.png",
 "assets/cars/solaris_3d.png",
 "assets/cars/solaris_side.png",
 "assets/cars/titan.png",
 "assets/cars/titan_3d.png",
 "assets/cars/titan_side.png",
 "assets/cars/vortex.png",
 "assets/cars/vortex_3d.png",
 "assets/cars/vortex_side.png",
 "assets/cars/zephyr.png",
 "assets/cars/zephyr_3d.png",
 "assets/cars/zephyr_side.png",
 "assets/fonts/Formula1-Bold.ttf",
 "assets/fonts/Formula1-Regular.ttf",
 "icons/apple-touch-icon.png",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "icons/icon-maskable-512.png"
];
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION), md = await caches.open(MEDIA);
    await Promise.allSettled(CORE.map(async u => {
      if (BIG.test('/' + u)) { if (!(await md.match(u))) { const res = await fetch(u); if (okMedia(res)) await md.put(u, res); } }       // già presente: non si riscarica
      else await c.add(u);
    }));
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION && k !== MEDIA) await caches.delete(k);
    await self.clients.claim();
  })());
});
const STATIC = /\.(wav|mp3|png|jpe?g|ttf|woff2?|json)$/i;
function rangeOf(res, range) {                       // Safari chiede l'audio a pezzi (Range): si risponde dalla copia salvata
  const m = /bytes=(\d*)-(\d*)/.exec(range || '');
  return res.arrayBuffer().then(buf => {
    const n = buf.byteLength;
    let a = m && m[1] !== '' ? +m[1] : 0, b = m && m[2] !== '' ? Math.min(+m[2], n - 1) : n - 1;
    if (m && m[1] === '' && m[2] !== '') { a = Math.max(0, n - +m[2]); b = n - 1; }
    return new Response(buf.slice(a, b + 1), { status: 206, headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream', 'Content-Range': 'bytes ' + a + '-' + b + '/' + n, 'Content-Length': String(b - a + 1) } });
  });
}
const okMedia = res => !!res && res.status === 200 && !/text\/html/i.test(res.headers.get('Content-Type') || '');   // un file mancante può tornare come pagina HTML (hosting): mai salvarlo come audio
async function cacheFirst(req) {
  const big = BIG.test(new URL(req.url).pathname), c = await caches.open(big ? MEDIA : VERSION);
  const hit = await c.match(req.url, { ignoreSearch: true });
  if (hit && (!big || okMedia(hit))) return req.headers.has('range') ? rangeOf(hit, req.headers.get('range')) : hit;
  if (hit) await c.delete(req.url, { ignoreSearch: true });
  const res = await fetch(req);
  if (res && res.status === 200 && !req.headers.has('range') && (!big || okMedia(res))) c.put(req.url, res.clone());
  return res;
}
async function networkFirst(req) {
  const c = await caches.open(VERSION);
  try {
    const res = await Promise.race([fetch(req), new Promise((_, rej) => setTimeout(rej, 4000))]);
    if (res && res.status === 200) c.put(req.url, res.clone());
    return res;
  } catch (e) {
    const hit = await c.match(req.url, { ignoreSearch: true }) || (req.mode === 'navigate' ? await c.match('index.html') : null);
    if (hit) return hit;
    return fetch(req);
  }
}
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  e.respondWith(STATIC.test(u.pathname) ? cacheFirst(r) : networkFirst(r));
});
