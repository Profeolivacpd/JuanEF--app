// Service worker: registro y aviso de versión nueva («Recargar» activa la nueva y recarga).
import { el } from './dom.js';

function avisoVersion(alPulsar) {
  if (document.querySelector('.aviso-version')) return;
  const boton = el('button', { type: 'button', class: 'boton' }, 'Recargar');
  boton.addEventListener('click', alPulsar);
  document.body.append(el('div', { class: 'aviso-version', role: 'status' }, el('span', {}, 'Hay una versión nueva'), boton));
}

export function registrarSW() {
  if (!('serviceWorker' in navigator)) return;
  let recargar = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (recargar) location.reload(); });
  navigator.serviceWorker.register('sw.js').then(reg => {
    const ofrecer = w => avisoVersion(() => { recargar = true; w.postMessage('activar'); });
    if (reg.waiting && navigator.serviceWorker.controller) ofrecer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) ofrecer(w);
      });
    });
    // Al volver a la app, comprueba si hay versión nueva.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => { /* sin service worker la app funciona igual, solo que sin conexión no */ });
}
