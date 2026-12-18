// Listado de juegos agrupado (SDA → sesión → fase) y ficha de juego.
import { el } from './dom.js';

export const FASES = [
  ['motivacion', 'Motivación'],
  ['activacion', 'Activación'],
  ['aplicacion', 'Aplicación'],
  ['conclusion', 'Conclusión'],
];
const nombreFase = Object.fromEntries(FASES);

const textoBotonVideo = {
  instagram: 'Abrir en Instagram',
  youtube: 'Abrir en YouTube',
  drive: 'Abrir enlace',
  otro: 'Abrir enlace',
};

// Si el título del enlace aporta algo (varios vídeos, «Más información (web)», «Croquis»…), se añade al botón.
function textoBoton(v, juego) {
  const base = textoBotonVideo[v.plataforma] || textoBotonVideo.otro;
  const titulo = (v.titulo || '').trim();
  const varios = juego.videos.length > 1;
  return titulo && (varios || titulo !== juego.nombre) ? `${base}: ${titulo}` : base;
}

const tieneVideo = j => Array.isArray(j.videos) && j.videos.length > 0;
// ▶ en el listado solo para vídeos de verdad (Instagram o YouTube), no para webs o documentos.
const tieneVideoReal = j => tieneVideo(j) && j.videos.some(v => v.plataforma === 'instagram' || v.plataforma === 'youtube');
const vacio = v => v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0);
const lista = v => (Array.isArray(v) ? v.filter(x => !vacio(x)) : []);
const urlSegura = u => /^https?:\/\//i.test(u || '');

function agruparPor(lista, clave) {
  const mapa = new Map();
  for (const item of lista) {
    const k = clave(item);
    if (!mapa.has(k)) mapa.set(k, []);
    mapa.get(k).push(item);
  }
  return mapa;
}

function enlaceJuego(j) {
  return el('li', {},
    el('a', { href: `#/juego/${encodeURIComponent(j.id)}` },
      el('span', {}, j.nombre || '(sin nombre)'),
      tieneVideoReal(j) ? el('span', { class: 'icono-video', 'aria-label': 'Tiene vídeo', role: 'img' }, '▶') : null,
    ),
  );
}

export function vistaListado({ juegos, sdas }) {
  const cont = el('section', {}, el('h2', {}, 'Juegos'));
  if (juegos.length === 0) {
    cont.append(el('p', { class: 'aviso' }, 'Todavía no hay juegos.'));
    return cont;
  }

  const porSda = agruparPor(juegos, j => j.sda_id ?? '');
  const ordenSdas = [...sdas.map(s => s.id).filter(id => porSda.has(id)),
    ...[...porSda.keys()].filter(id => !sdas.some(s => s.id === id))];

  for (const sdaId of ordenSdas) {
    const sda = sdas.find(s => s.id === sdaId);
    const titulo = sda ? sda.titulo : (sdaId ? `SDA ${sdaId}` : 'Sin SDA');
    const deSda = porSda.get(sdaId);
    const bloqueSda = el('details', { open: true },
      el('summary', {}, `${titulo} (${deSda.length})`));

    const porSesion = agruparPor(deSda,j => j.sesion ?? null);
    const sesiones = [...porSesion.keys()].sort((a, b) => (a ?? Infinity) - (b ?? Infinity));
    for (const ses of sesiones) {
      const deSesion = porSesion.get(ses);
      const bloqueSes = el('details', {},
        el('summary', {}, ses === null ? 'Sin sesión' : `Sesión ${ses}`));
      for (const [clave, nombre] of FASES) {
        const deFase = deSesion.filter(j => j.fase === clave)
          .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
        if (deFase.length === 0) continue;
        bloqueSes.append(el('div', { class: 'fase' },
          el('h3', {}, nombre),
          el('ul', { class: 'lista' }, deFase.map(enlaceJuego))));
      }
      const sinFase = deSesion.filter(j => !nombreFase[j.fase]);
      if (sinFase.length) {
        bloqueSes.append(el('div', { class: 'fase' },
          el('h3', {}, 'Sin fase'), el('ul', { class: 'lista' }, sinFase.map(enlaceJuego))));
      }
      bloqueSda.append(bloqueSes);
    }
    cont.append(bloqueSda);
  }
  return cont;
}

function apartado(titulo, contenido) {
  return el('section', {}, el('h3', {}, titulo), contenido);
}

export function vistaFicha({ juegos, sdas }, id) {
  const j = juegos.find(x => x.id === id);
  const volver = el('a', { class: 'volver', href: '#/juegos' }, '← Volver a juegos');
  if (!j) {
    return el('section', {}, volver, el('p', { class: 'aviso aviso--error' }, 'No se encuentra ese juego.'));
  }
  const sda = sdas.find(s => s.id === j.sda_id);
  const meta = [
    sda ? `SDA: ${sda.titulo}` : null,
    j.sesion != null ? `Sesión ${j.sesion}` : null,
    nombreFase[j.fase] ? `Fase: ${nombreFase[j.fase]}` : null,
    !vacio(j.tipo) ? j.tipo : null,
    !vacio(j.espacio) ? `Espacio: ${j.espacio}` : null,
  ].filter(Boolean);

  const alumnos = (j.alumnos_min != null || j.alumnos_max != null)
    ? [j.alumnos_min, j.alumnos_max].filter(v => v != null).join('–') : '';

  const ficha = el('article', { class: 'ficha' },
    el('h2', {}, j.nombre || '(sin nombre)'),
    meta.length ? el('ul', { class: 'meta' }, meta.map(m => el('li', {}, m))) : null,
    lista(j.material).length ? apartado('Material', el('p', {}, lista(j.material).join(', '))) : null,
    alumnos ? apartado('Alumnado', el('p', {}, alumnos)) : null,
    !vacio(j.organizacion) ? apartado('Organización', el('p', {}, j.organizacion)) : null,
    !vacio(j.desarrollo) ? apartado('Desarrollo', el('p', {}, j.desarrollo)) : null,
    lista(j.reglas).length ? apartado('Reglas', el('ul', {}, lista(j.reglas).map(r => el('li', {}, r)))) : null,
    lista(j.variantes).length ? apartado('Variantes', el('ul', {}, lista(j.variantes).map(v => el('li', {}, v)))) : null,
    !vacio(j.adaptaciones_neae) ? apartado('Adaptaciones NEAE', el('p', {}, j.adaptaciones_neae)) : null,
    tieneVideo(j) ? apartado('Vídeos y enlaces', el('div', {},
      j.videos.filter(v => urlSegura(v.url)).map(v =>
        el('a', { class: 'boton', href: v.url, target: '_blank', rel: 'noopener noreferrer' },
          textoBoton(v, j))))) : null,
  );
  return el('section', {}, volver, ficha);
}
