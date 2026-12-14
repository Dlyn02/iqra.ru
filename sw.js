/* iqra (RU) · Офлайн service worker · Выпуск 27
   - при установке сразу кэшируются оболочка, meal.js и p0.js
   - после активации остальные части (p1…) сохраняются в фоне группами по 3,
     даже если страница закрыта; прогресс отправляется странице (OFFLINE_STATUS) */
const ONBELLEK = 'iqra-ru-v27';
const FONT_ONBELLEK = 'iqra-ru-fonts';
const SES_ONBELLEK = 'iqra-ru-audio-v1';
const ONCEDEN = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'veri/meal.js',
  'veri/p0.js'
];
const ARKA_PLAN = ["veri/p1.js", "veri/p2.js", "veri/p3.js", "veri/p4.js", "veri/p5.js", "veri/p6.js", "veri/p7.js", "veri/p8.js", "veri/p9.js", "veri/p10.js", "veri/p11.js", "veri/p12.js", "veri/p13.js", "veri/p14.js", "veri/p15.js", "veri/p16.js", "veri/p17.js", "veri/p18.js", "veri/p19.js", "veri/p20.js", "veri/p21.js", "veri/p22.js", "veri/p23.js", "veri/p24.js", "veri/p25.js", "veri/p26.js", "veri/p27.js", "veri/p28.js", "veri/p29.js"];
const TOPLAM = 31;

let arkaPlanSuruyor = false;

async function durumuBildir(c, busy) {
  try {
    const ks = await c.keys();
    const cached = ks.filter(q => /\/veri\/(?:meal|p\d+)\.js$/.test(new URL(q.url).pathname)).length;
    const cs = await self.clients.matchAll({ includeUncontrolled: true });
    cs.forEach(cl => cl.postMessage({ type: 'OFFLINE_STATUS', cached, total: TOPLAM, ready: cached >= TOPLAM, busy: !!busy && cached < TOPLAM }));
  } catch (e) {}
}

async function arkaPlaniTamamla() {
  if (arkaPlanSuruyor) return;
  arkaPlanSuruyor = true;
  try {
    const c = await caches.open(ONBELLEK);
    const eksik = [];
    for (const u of ['veri/meal.js', 'veri/p0.js'].concat(ARKA_PLAN)) {
      if (!(await c.match(u, { ignoreSearch: true }))) eksik.push(u);
    }
    for (let i = 0; i < eksik.length; i += 3) {
      await Promise.all(eksik.slice(i, i + 3).map(async u => {
        try {
          const res = await fetch(new Request(u, { cache: 'reload' }));
          if (res && res.ok) await c.put(u, res);
        } catch (e) {}
      }));
      await durumuBildir(c, true);
    }
    await durumuBildir(c, false);
  } finally {
    arkaPlanSuruyor = false;
  }
}

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(ONBELLEK)
      .then(c => c.addAll(ONCEDEN.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(
        ks.filter(k => k.startsWith('iqra-ru-') && k !== ONBELLEK && k !== FONT_ONBELLEK && k !== SES_ONBELLEK)
          .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
      .then(() => { arkaPlaniTamamla(); })
  );
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'ONBELLEK_TAMAMLA') e.waitUntil(arkaPlaniTamamla());
});

const zamanli = (p, ms) => new Promise((ok, red) => {
  const t = setTimeout(() => red(new Error('timed out')), ms);
  p.then(r => { clearTimeout(t); ok(r); }, h => { clearTimeout(t); red(h); });
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (r.mode === 'navigate') {
    e.respondWith(
      caches.open(ONBELLEK)
        .then(c => c.match('index.html', { ignoreSearch: true }))
        .then(m => m || zamanli(fetch(r), 15000).then(res => {
          if (res && res.ok && u.origin === self.location.origin) {
            const k = res.clone();
            caches.open(ONBELLEK).then(c => c.put('index.html', k));
          }
          return res;
        }))
        .catch(() => caches.open(ONBELLEK).then(c => c.match('index.html')))
    );
    return;
  }
  if (u.origin === self.location.origin) {
    /* veri/*.js без строки запроса — всегда попадание в кэш офлайн */
    const anahtar = new Request(u.origin + u.pathname);
    e.respondWith(
      caches.open(ONBELLEK).then(c =>
        c.match(r, { ignoreSearch: true }).then(m => m || fetch(r).then(res => {
          if (res && res.ok) c.put(anahtar, res.clone());
          return res;
        }))
      )
    );
    return;
  }
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(FONT_ONBELLEK).then(c =>
        c.match(r).then(m => m || zamanli(fetch(r), 3500).then(res => {
          if (res && (res.ok || res.type === 'opaque')) c.put(r, res.clone());
          return res;
        }).catch(() => new Response('', { status: 504 })))
      )
    );
  }
});
