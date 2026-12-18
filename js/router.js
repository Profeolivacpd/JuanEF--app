// Router por hash: #/, #/juegos, #/juego/<id>, #/sda, #/sesion, #/herramientas.

const rutas = [];

export function ruta(patron, nav, vista) {
  rutas.push({ patron, nav, vista });
}

function resolver() {
  const hash = location.hash.replace(/^#/, '') || '/';
  for (const r of rutas) {
    const m = hash.match(r.patron);
    if (m) return { ...r, params: m.slice(1).map(decodeURIComponent) };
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
    window.scrollTo(0, 0);
  };
  window.addEventListener('hashchange', () => { pintar(); contenedor.focus(); });
  pintar();
}
