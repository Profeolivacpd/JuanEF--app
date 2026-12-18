// Router por hash: #/, #/juegos, #/juego/<id>, #/sda, #/sda/<id>, #/sesion, #/herramientas.
// Lo que va tras «?» (#/juegos?sda=sda5) llega a la vista como URLSearchParams, en el último argumento.

const rutas = [];
let anterior = '';

export function ruta(patron, nav, vista) {
  rutas.push({ patron, nav, vista });
}

// Hash de la página anterior (con sus filtros), para los enlaces «Volver».
export const hashAnterior = () => anterior;

function resolver() {
  const hash = location.hash.replace(/^#/, '') || '/';
  const i = hash.indexOf('?');
  const camino = i === -1 ? hash : hash.slice(0, i);
  const query = new URLSearchParams(i === -1 ? '' : hash.slice(i + 1));
  for (const r of rutas) {
    const m = camino.match(r.patron);
    if (m) {
      try {
        return { ...r, params: [...m.slice(1).map(decodeURIComponent), query] };
      } catch {
        return null;
      }
    }
  }
  return null;
}

function marcarNav(nav) {
  document.querySelectorAll('.barra a').forEach(a => {
    if (a.dataset.ruta === nav) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

export function iniciarRouter(contenedor, noEncontrada) {
  const pintar = () => {
    const r = resolver();
    contenedor.replaceChildren(r ? r.vista(...r.params) : noEncontrada());
    marcarNav(r ? r.nav : null);
    document.body.dataset.vista = r ? r.nav : '';
    window.scrollTo(0, 0);
  };
  window.addEventListener('hashchange', e => {
    try { anterior = new URL(e.oldURL).hash; } catch { anterior = ''; }
    pintar();
    contenedor.focus();
  });
  pintar();
}
