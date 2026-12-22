// Service worker de la app. Al publicar cambios en la app (no en los datos), sube VERSION para que avise de la versión nueva.
const VERSION = 'v12';
const CACHE_APP = `eff-app-${VERSION}`;
const CACHE_DATOS = 'eff-datos';

// Todo con rutas relativas: la app se publica en /ef-app/.
const SHELL = [
  './', 'index.html', 'manifest.json', 'css/styles.css',
  'js/alumnado.js', 'js/app.js', 'js/bingo.js', 'js/cambios.js', 'js/datos.js', 'js/dom.js', 'js/evaluacion.js', 'js/evaluacion-rapida.js', 'js/favoritos.js', 'js/filtros.js', 'js/formulario.js', 'js/herramientas.js', 'js/iconos.js',
  'js/juegos.js', 'js/notas.js', 'js/pin.js', 'js/proyeccion.js', 'js/pwa.js', 'js/router.js', 'js/sda.js', 'js/sesiones.js', 'js/storage.js', 'js/valoraciones.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
  'img/logo-colegio.webp',
  'recursos/pasaporte-navideno.html', 'recursos/pasaporte-navideno.pdf',
];

self.addEventListener('install', event => {
  event.waitUntil(Promise.all([
    // cache: 'reload' salta la caché HTTP del navegador (GitHub Pages guarda 10 min) para no guardar archivos de la versión anterior.
    caches.open(CACHE_APP).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))),
    // Datos para usar sin conexión desde la primera vez (luego se actualizan con red primero).
    caches.open(CACHE_DATOS).then(c => c.addAll(['data/juegos.json', 'data/sda.json', 'data/criterios.json', 'data/bingo.json'].map(u => new Request(u, { cache: 'reload' })))),
  ]));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(claves => Promise.all(claves.filter(k => k.startsWith('eff-app-') && k !== CACHE_APP).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// «Recargar» en el aviso de versión nueva.
self.addEventListener('message', event => { if (event.data === 'activar') self.skipWaiting(); });

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  // Solo lo propio: vídeos, iframes y webs externas van directos a la red, sin caché.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  // Datos: red primero; sin conexión, la última copia guardada.
  if (/\/data\/[^/]+\.json$/.test(url.pathname)) {
    event.respondWith(fetch(req).then(resp => {
      if (resp.ok) { const copia = resp.clone(); caches.open(CACHE_DATOS).then(c => c.put(url.pathname, copia)); }
      return resp;
    }).catch(() => caches.match(url.pathname, { cacheName: CACHE_DATOS }).then(r => r || Response.error())));
    return;
  }

  // App: caché primero; una página sin caché y sin red abre index.html.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_APP);
    const guardada = await cache.match(req, { ignoreSearch: true });
    if (guardada) return guardada;
    try {
      return await fetch(req);
    } catch (err) {
      const inicio = req.mode === 'navigate' && await cache.match('index.html');
      if (inicio) return inicio;
      throw err;
    }
  })());
});