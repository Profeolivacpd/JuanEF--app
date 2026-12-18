// Service worker: stub. Caché offline de la app y las fichas en la fase 7.
// Todavía no se registra desde app.js.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
