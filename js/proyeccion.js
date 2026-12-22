// Modo proyección: #/proyectar/<sda>?sesion=N&juego=<id>&d=<diapositiva>.
// Una diapositiva por juego (sesión → fase → orden), portada por sesión y recursos al final de la sesión si los hay.
import { el } from './dom.js';
import { FASES } from './juegos.js';
import { hashAnterior } from './router.js';
import { icono, ICONO_FASE } from './iconos.js';
import { botonesProyeccion } from './valoraciones.js';
import { enlaceEvaluar } from './sda.js';

// Etiqueta de fase con su color y su dibujo.
const etiquetaFase = f => (nombreFase[f] ? el('span', { class: `proy__fase fase--${f}` }, icono(ICONO_FASE[f], { tam: 26 }), nombreFase[f]) : null);

const nombreFase = Object.fromEntries(FASES);
const ordenFase = Object.fromEntries(FASES.map(([c], i) => [c, i]));
const urlSegura = u => /^https?:\/\//i.test(u || '');
const texto = v => (v === null || v === undefined ? '' : String(v).trim());
const lista = v => (Array.isArray(v) ? v.map(texto).filter(Boolean) : []);

// ---------- Vídeos ----------
// Devuelve { tipo: 'instagram'|'youtube', src, vertical } si se puede incrustar; null si no.
export function incrustacion(url) {
  if (!urlSegura(url)) return null;
  let u;
  try { u = new URL(url); } catch { return null; }
  const host = u.hostname.replace(/^www\./, '').replace(/^m\./, '');
  if (host === 'instagram.com') {
    const m = u.pathname.match(/^\/(?:[^/]+\/)?(p|reels?|tv)\/([A-Za-z0-9_-]+)/);
    if (!m) return null;
    const clase = m[1] === 'p' ? 'p' : m[1] === 'tv' ? 'tv' : 'reel'; // /reels/ → /reel/
    return { tipo: 'instagram', src: `https://www.instagram.com/${clase}/${m[2]}/embed/`, vertical: true };
  }
  let id = null;
  let vertical = false;
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else {
      const m = u.pathname.match(/^\/(shorts|embed|live)\/([A-Za-z0-9_-]+)/);
      if (m) { id = m[2]; vertical = m[1] === 'shorts'; }
    }
  }
  if (id && /^[A-Za-z0-9_-]{6,}$/.test(id)) {
    return { tipo: 'youtube', src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`, vertical };
  }
  return null;
}

const textoAbrir = { instagram: 'Abrir en Instagram', youtube: 'Abrir en YouTube' };

function zonaVideo(videos) {
  const validos = videos.filter(v => urlSegura(v.url));
  if (!validos.length) return null;
  const zona = el('div', { class: 'proy__video' });
  const reproductor = el('div', { class: 'proy__reproductor' });
  const elegir = el('div', { class: 'proy__videos' });

  const mostrar = i => {
    const v = validos[i];
    const emb = incrustacion(v.url);
    const abrir = el('a', { class: 'boton boton--secundario', href: v.url, target: '_blank', rel: 'noopener noreferrer' },
      (emb && textoAbrir[emb.tipo]) || 'Abrir enlace');
    elegir.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', k === i ? 'true' : 'false'));
    if (!emb) {
      reproductor.replaceChildren(el('div', { class: 'proy__aviso' },
        el('p', {}, texto(v.titulo) || 'Enlace'),
        el('p', {}, 'Este enlace se abre en otra pestaña.'), abrir));
      return;
    }
    const reproducir = el('button', { type: 'button', class: 'proy__play' }, '▶ Reproducir');
    reproducir.addEventListener('click', () => {
      if (!navigator.onLine) {
        reproductor.replaceChildren(el('div', { class: 'proy__aviso', role: 'alert' },
          el('p', {}, 'Sin conexión: el vídeo necesita internet.'), abrir));
        return;
      }
      const marco = el('iframe', {
        src: emb.src,
        title: `Vídeo: ${texto(v.titulo) || 'juego'}`,
        allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture',
        loading: 'eager',
        referrerpolicy: 'strict-origin-when-cross-origin',
        class: emb.vertical ? 'vertical' : 'horizontal',
      });
      reproductor.replaceChildren(el('div', { class: `proy__marco ${emb.vertical ? 'vertical' : 'horizontal'}` }, marco),
        el('div', { class: 'proy__respaldo' }, abrir));
    });
    reproductor.replaceChildren(el('div', { class: 'proy__aviso' },
      navigator.onLine ? reproducir : el('p', { role: 'alert' }, 'Sin conexión: el vídeo necesita internet.'),
      abrir));
  };

  if (validos.length > 1) {
    validos.forEach((v, i) => {
      const b = el('button', { type: 'button', class: 'chip' }, `Vídeo ${i + 1}`);
      b.addEventListener('click', () => mostrar(i));
      elegir.append(b);
    });
    zona.append(elegir);
  }
  zona.append(reproductor);
  mostrar(0);
  return zona;
}

// ---------- Diapositivas ----------
function construirDiapositivas(sda, juegos, sesionSola) {
  const deSda = juegos.filter(j => j.sda_id === sda.id);
  const recursos = Array.isArray(sda.recursos) ? sda.recursos : [];
  const sesiones = new Set(deSda.map(j => j.sesion ?? null));
  recursos.forEach(r => sesiones.add(r.sesion ?? null));
  const orden = [...sesiones].sort((a, b) => (a ?? Infinity) - (b ?? Infinity))
    .filter(s => sesionSola === undefined || s === sesionSola);

  const diapos = [];
  for (const ses of orden) {
    const deSes = deSda.filter(j => (j.sesion ?? null) === ses)
      .sort((a, b) => (ordenFase[a.fase] ?? 99) - (ordenFase[b.fase] ?? 99) || (a.orden ?? 0) - (b.orden ?? 0));
    const recSes = recursos.filter(r => (r.sesion ?? null) === ses);
    diapos.push({ tipo: 'portada', ses, juegos: deSes, hayRecursos: recSes.length > 0 });
    deSes.forEach((j, i) => diapos.push({ tipo: 'juego', ses, j, n: i + 1, total: deSes.length }));
    if (recSes.length) diapos.push({ tipo: 'recursos', ses, recursos: recSes });
  }
  return diapos;
}

const tituloSesion = ses => (ses === null ? 'Sin sesión' : `Sesión ${ses}`);

// Recorta el texto con «…» hasta que quepa en su caja sin scroll.
function ajustarTexto(nodo, completo) {
  nodo.textContent = completo;
  if (nodo.scrollHeight <= nodo.clientHeight + 1) return;
  const palabras = completo.split(/\s+/);
  let lo = 0;
  let hi = palabras.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    nodo.textContent = `${palabras.slice(0, mid).join(' ')} …`;
    if (nodo.scrollHeight <= nodo.clientHeight + 1) lo = mid; else hi = mid - 1;
  }
  nodo.textContent = lo ? `${palabras.slice(0, lo).join(' ')} …` : '…';
}

function diapoPortada(d, sda) {
  return el('div', { class: 'proy__portada' },
    el('p', { class: 'proy__sda' }, sda.titulo || sda.id),
    el('h2', { class: 'proy__titulo' }, tituloSesion(d.ses)),
    d.juegos.length
      ? el('ol', { class: 'proy__indice' }, d.juegos.map(j =>
        el('li', {}, j.nombre || '(sin nombre)', ' ', etiquetaFase(j.fase))))
      : el('p', { class: 'proy__nota' }, d.hayRecursos ? 'Esta sesión no tiene juegos: mira sus recursos.' : 'Esta sesión no tiene juegos.'));
}

function diapoRecursos(d) {
  const nombreTipo = { tecnologico: 'Recurso tecnológico', plan_lector: 'Plan lector' };
  return el('div', { class: 'proy__portada' },
    el('h2', { class: 'proy__titulo' }, `Recursos · ${tituloSesion(d.ses)}`),
    el('ul', { class: 'proy__recursos' }, d.recursos.map(r => el('li', {},
      el('span', { class: 'proy__etiqueta' }, nombreTipo[r.tipo] || 'Recurso'),
      el('p', { class: 'proy__rtitulo' }, texto(r.titulo) || '(sin título)'),
      texto(r.descripcion) ? el('p', {}, texto(r.descripcion)) : null,
      urlSegura(r.url) ? el('a', { class: 'boton', href: r.url, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir enlace') : null))));
}

function diapoJuego(d, alMontar) {
  const j = d.j;
  const reglas = lista(j.reglas);
  const video = zonaVideo(Array.isArray(j.videos) ? j.videos : []);
  let textoNodo;
  if (reglas.length) {
    textoNodo = el('div', { class: 'proy__texto' },
      el('h3', {}, 'Reglas'),
      el('ul', { class: 'proy__reglas' }, reglas.map(r => el('li', {}, r))));
  } else {
    const material = lista(j.material).join(', ');
    const desarrollo = el('p', { class: 'proy__desarrollo' }, texto(j.desarrollo));
    textoNodo = el('div', { class: 'proy__texto proy__texto--sinreglas' },
      texto(j.organizacion) ? el('div', { class: 'proy__dato' }, el('h3', {}, 'Organización'), el('p', {}, texto(j.organizacion))) : null,
      material ? el('div', { class: 'proy__dato' }, el('h3', {}, 'Material'), el('p', {}, material)) : null,
      texto(j.desarrollo) ? desarrollo : null);
    if (texto(j.desarrollo)) alMontar(() => ajustarTexto(desarrollo, texto(j.desarrollo)));
  }
  return el('div', { class: 'proy__juego' },
    el('h2', { class: 'proy__titulo' }, j.nombre || '(sin nombre)'),
    el('div', { class: `proy__cuerpo${video ? '' : ' proy__cuerpo--sinvideo'}` }, video, textoNodo));
}

// ---------- Vista ----------
export function vistaProyeccion({ juegos, sdas }, id, params) {
  const sda = sdas.find(s => s.id === id);
  const salirA = /^#\/(sda|juego)\//.test(hashAnterior()) ? hashAnterior() : `#/sda/${encodeURIComponent(id)}`;
  if (!sda) {
    return el('section', {}, el('a', { class: 'volver', href: '#/sda' }, '← Volver a las SDA'),
      el('p', { class: 'aviso aviso--error' }, 'No se encuentra esa SDA.'));
  }
  const sesParam = params && params.get('sesion');
  const sesionSola = sesParam === null || sesParam === '' ? undefined : (sesParam === 'sin' ? null : Number(sesParam));
  const diapos = construirDiapositivas(sda, juegos, sesionSola);

  const raiz = el('section', { class: 'proy', 'data-sda': sda.id, 'aria-roledescription': 'presentación', 'aria-label': `Proyección: ${sda.titulo}` });
  if (!diapos.length) {
    raiz.append(el('div', { class: 'proy__portada' }, el('p', {}, 'No hay nada que proyectar.'),
      el('a', { class: 'boton', href: salirA }, 'Salir')));
    return raiz;
  }

  let actual = 0;
  const juegoParam = params && params.get('juego');
  const dParam = Number(params && params.get('d'));
  if (juegoParam) actual = Math.max(0, diapos.findIndex(d => d.tipo === 'juego' && d.j.id === juegoParam));
  else if (Number.isInteger(dParam) && dParam >= 1 && dParam <= diapos.length) actual = dParam - 1;

  const contexto = el('p', { class: 'proy__contexto' });
  const contador = el('span', { class: 'proy__contador', 'aria-live': 'polite' });
  const escenario = el('div', { class: 'proy__escenario' });
  const anterior = el('button', { type: 'button', class: 'proy__nav', 'aria-label': 'Anterior' }, '‹');
  const siguiente = el('button', { type: 'button', class: 'proy__nav', 'aria-label': 'Siguiente' }, '›');
  const pantalla = el('button', { type: 'button', class: 'proy__btn' }, '⛶ Pantalla completa');
  const salir = el('a', { class: 'proy__btn', href: salirA }, '✕ Salir');
  const zonaValorar = el('div', { class: 'proy__zona-valorar' });
  // En la última diapositiva: evaluar la sesión (o la SDA) sin salir a buscarla.
  const evaluar = el('a', { class: 'boton proy__evaluar', href: enlaceEvaluar(sda.id, sesionSola) }, '✓ Evaluar esta sesión');

  const pintar = () => {
    const d = diapos[actual];
    const pendientes = [];
    contexto.replaceChildren(...(d.tipo === 'juego'
      ? [`${tituloSesion(d.ses)} · `, etiquetaFase(d.j.fase), ` · ${d.n}/${d.total}`].filter(Boolean)
      : [d.tipo === 'recursos' ? `${tituloSesion(d.ses)} · Recursos` : (sda.titulo || '')]));
    escenario.replaceChildren(...[d.tipo === 'portada' ? diapoPortada(d, sda)
      : d.tipo === 'recursos' ? diapoRecursos(d) : diapoJuego(d, f => pendientes.push(f)),
    actual === diapos.length - 1 ? el('div', { class: 'proy__final' }, evaluar) : null].filter(Boolean));
    zonaValorar.replaceChildren(...(d.tipo === 'juego' ? [botonesProyeccion(d.j)] : []));
    contador.textContent = `${actual + 1} / ${diapos.length}`;
    anterior.disabled = actual === 0;
    siguiente.disabled = actual === diapos.length - 1;
    const qs = new URLSearchParams();
    if (sesionSola !== undefined) qs.set('sesion', sesionSola === null ? 'sin' : String(sesionSola));
    qs.set('d', String(actual + 1));
    history.replaceState(null, '', `#/proyectar/${encodeURIComponent(sda.id)}?${qs}`);
    // Tras montar en la página (el router inserta la vista justo después), se ajusta el texto.
    setTimeout(() => pendientes.forEach(f => f()), 0);
  };
  const ir = i => {
    const nuevo = Math.min(diapos.length - 1, Math.max(0, i));
    if (nuevo !== actual) { actual = nuevo; pintar(); }
  };

  anterior.addEventListener('click', () => ir(actual - 1));
  siguiente.addEventListener('click', () => ir(actual + 1));
  const alternarPantalla = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };
  pantalla.addEventListener('click', alternarPantalla);

  const teclas = e => {
    if (!document.body.contains(raiz)) { document.removeEventListener('keydown', teclas); return; }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const objetivo = e.target;
    if (objetivo && /^(INPUT|SELECT|TEXTAREA)$/.test(objetivo.tagName)) return;
    const k = e.key;
    if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && objetivo.tagName !== 'BUTTON')) { e.preventDefault(); ir(actual + 1); }
    else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); ir(actual - 1); }
    else if (k === 'Home') { e.preventDefault(); ir(0); }
    else if (k === 'End') { e.preventDefault(); ir(diapos.length - 1); }
    else if (k === 'f' || k === 'F') { e.preventDefault(); alternarPantalla(); }
    else if (k === 'Escape' && !document.fullscreenElement) { location.hash = salirA; }
  };
  document.addEventListener('keydown', teclas);

  let x0 = null;
  let y0 = null;
  escenario.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  escenario.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    const dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) ir(actual + (dx < 0 ? 1 : -1));
    x0 = null;
  });

  // Si cambia el tamaño (girar el móvil, pantalla completa), se vuelve a ajustar el desarrollo.
  let espera;
  const alCambiarTamano = () => {
    if (!document.body.contains(raiz)) { window.removeEventListener('resize', alCambiarTamano); return; }
    clearTimeout(espera);
    espera = setTimeout(() => {
      const d = diapos[actual];
      const nodo = raiz.querySelector('.proy__desarrollo');
      if (d.tipo === 'juego' && nodo) ajustarTexto(nodo, texto(d.j.desarrollo));
    }, 150);
  };
  window.addEventListener('resize', alCambiarTamano);

  raiz.append(
    el('div', { class: 'proy__barra' }, contexto, el('div', { class: 'proy__acciones' }, pantalla, salir)),
    escenario,
    el('div', { class: 'proy__pie' }, anterior, el('div', { class: 'proy__centro' }, contador, zonaValorar), siguiente),
  );
  pintar();
  return raiz;
}
