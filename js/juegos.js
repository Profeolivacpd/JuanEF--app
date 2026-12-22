// Listado de juegos agrupado (SDA → sesión → fase) y ficha de juego.
import { el } from './dom.js';
import { leerEstado, estadoAParams, hayFiltros, filtrar, panelFiltros } from './filtros.js';
import { hashAnterior } from './router.js';
import { icono, ICONO_FASE, iconoDeMaterial, iconosSda } from './iconos.js';
import { botonFavorito, leerFavoritos } from './favoritos.js';
import { apartadoValoracion, ultimas, ICONO_VALOR, TEXTO_VALOR } from './valoraciones.js';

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
  const v = ultimas().get(j.id);
  return el('li', { class: 'lista__fila' },
    el('a', { href: `#/juego/${encodeURIComponent(j.id)}` },
      el('span', {}, j.nombre || '(sin nombre)'),
      tieneVideoReal(j) ? el('span', { class: 'icono-video', 'aria-label': 'Tiene vídeo', role: 'img' }, '▶') : null,
      v ? el('span', { class: `icono-valor icono-valor--${v}`, role: 'img', 'aria-label': `Última valoración: ${TEXTO_VALOR[v].toLowerCase()}` }, ICONO_VALOR[v]) : null,
    ),
    botonFavorito(j),
  );
}

// Juegos de una sesión, por fases y en su orden.
export function juegosPorFase(deSesion) {
  const bloques = [];
  for (const [clave, nombre] of FASES) {
    const deFase = deSesion.filter(j => j.fase === clave)
      .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
    if (deFase.length === 0) continue;
    bloques.push(el('div', { class: `fase fase--${clave}` },
      el('h3', {}, icono(ICONO_FASE[clave], { tam: 22 }), nombre),
      el('ul', { class: 'lista' }, deFase.map(enlaceJuego))));
  }
  const sinFase = deSesion.filter(j => !nombreFase[j.fase]);
  if (sinFase.length) {
    bloques.push(el('div', { class: 'fase' },
      el('h3', {}, 'Sin fase'), el('ul', { class: 'lista' }, sinFase.map(enlaceJuego))));
  }
  return bloques;
}

// Sesiones ordenadas numéricamente (10 después de 9); «sin sesión» al final.
export const ordenSesiones = claves => [...claves].sort((a, b) => (a ?? Infinity) - (b ?? Infinity));
const tituloSesion = ses => (ses === null ? 'Sin sesión' : `Sesión ${ses}`);

// Listado agrupado SDA → sesión → fase. Solo aparecen los grupos con juegos.
function listadoAgrupado(juegos, sdas, abrirSesiones) {
  const porSda = agruparPor(juegos, j => j.sda_id ?? '');
  const ordenSdas = [...sdas.map(s => s.id).filter(id => porSda.has(id)),
    ...[...porSda.keys()].filter(id => !sdas.some(s => s.id === id))];

  return ordenSdas.map(sdaId => {
    const sda = sdas.find(s => s.id === sdaId);
    const titulo = sda ? sda.titulo : (sdaId ? `SDA ${sdaId}` : 'Sin SDA');
    const deSda = porSda.get(sdaId);
    const porSesion = agruparPor(deSda, j => j.sesion ?? null);
    return el('details', { open: true, class: 'grupo-sda', 'data-sda': sdaId },
      el('summary', {}, iconosSda(sdaId), el('span', {}, `${titulo} (${deSda.length})`)),
      ordenSesiones(porSesion.keys()).map(ses =>
        el('details', { open: abrirSesiones },
          el('summary', {}, tituloSesion(ses)),
          juegosPorFase(porSesion.get(ses)))));
  });
}

const textoNumJuegos = n => (n === 1 ? '1 juego' : `${n} juegos`);

export function vistaListado(datos, params) {
  const { juegos, sdas } = datos;
  const cont = el('section', {}, el('div', { class: 'titulo-accion' }, el('h2', {}, 'Juegos'), el('a', { class: 'boton', href: '#/juegos/nuevo' }, '+ Nuevo juego')));
  if (juegos.length === 0) {
    cont.append(el('p', { class: 'aviso' }, 'Todavía no hay juegos.'));
    return cont;
  }

  let estado = leerEstado(params);
  const buscador = el('input', {
    type: 'search', id: 'buscar', value: estado.q, autocomplete: 'off',
    placeholder: 'Nombre, desarrollo, reglas o material',
  });
  const zonaPanel = el('div');
  const contador = el('p', { class: 'contador', 'aria-live': 'polite' });
  const quitar = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Quitar filtros');
  const zonaResultados = el('div');

  const guardarUrl = () => {
    const qs = estadoAParams(estado).toString();
    history.replaceState(null, '', `#/juegos${qs ? `?${qs}` : ''}`);
  };

  const pintar = () => {
    const anterior = zonaPanel.querySelector('details');
    const panel = panelFiltros(datos, estado, nuevo => {
      const foco = document.activeElement && document.activeElement.id;
      estado = nuevo;
      guardarUrl();
      pintar();
      if (foco) document.getElementById(foco)?.focus();
    });
    if (anterior) panel.open = anterior.open;
    zonaPanel.replaceChildren(panel);

    const activos = hayFiltros(estado);
    const resultado = activos ? filtrar(juegos, estado, sdas) : juegos;
    contador.textContent = textoNumJuegos(resultado.length);
    quitar.hidden = !activos;
    const sinFavoritos = estado.fav && !juegos.some(j => leerFavoritos().includes(j.id));
    zonaResultados.replaceChildren(...(resultado.length
      ? listadoAgrupado(resultado, sdas, activos)
      : [sinFavoritos
        ? el('div', { class: 'vacio' }, el('p', { class: 'vacio__estrella', 'aria-hidden': 'true' }, '☆'),
          el('p', {}, 'Todavía no tienes juegos favoritos.'),
          el('p', { class: 'nota-campo' }, 'Márcalos con la estrella ☆ que hay junto a cada juego en la lista o en su ficha.'))
        : el('div', { class: 'vacio' }, icono('cono', { tam: 64, clase: 'icono vacio__cono' }), el('p', {}, 'No hay juegos con estos filtros.'))]));
  };
  // Con «Solo favoritos», al quitar una estrella el juego sale de la lista.
  const alCambiarFavoritos = () => {
    if (!document.body.contains(cont)) { window.removeEventListener('eff-favoritos', alCambiarFavoritos); return; }
    if (estado.fav) pintar();
  };
  window.addEventListener('eff-favoritos', alCambiarFavoritos);

  buscador.addEventListener('input', () => {
    estado = { ...estado, q: buscador.value };
    guardarUrl();
    pintar();
  });
  quitar.addEventListener('click', () => {
    estado = leerEstado(null);
    buscador.value = '';
    guardarUrl();
    pintar();
    buscador.focus();
  });

  pintar();
  cont.append(
    el('div', { class: 'campo' }, el('label', { for: 'buscar' }, 'Buscar'), buscador),
    zonaPanel,
    el('div', { class: 'resumen' }, contador, quitar),
    zonaResultados,
  );
  return cont;
}

function apartado(titulo, contenido) {
  return el('section', {}, el('h3', {}, titulo), contenido);
}

export function vistaFicha({ juegos, sdas }, id) {
  const j = juegos.find(x => x.id === id);
  // Volver a donde se estaba (listado con sus filtros o página de la SDA).
  const ant = hashAnterior();
  const volver = /^#\/sda\//.test(ant)
    ? el('a', { class: 'volver', href: ant }, '← Volver a la SDA')
    : /^#\/herramientas\//.test(ant) ? el('a', { class: 'volver', href: ant }, '← Volver')
    : el('a', { class: 'volver', href: /^#\/juegos(\?|$)/.test(ant) ? ant : '#/juegos' }, '← Volver a juegos');
  if (!j) {
    return el('section', {}, volver, el('p', { class: 'aviso aviso--error' }, 'No se encuentra ese juego.'));
  }
  const sda = sdas.find(s => s.id === j.sda_id);
  const meta = [
    sda ? [el('a', { href: `#/sda/${encodeURIComponent(sda.id)}` }, `SDA: ${sda.titulo}`), 'meta__sda'] : null,
    j.sesion != null ? [`Sesión ${j.sesion}`] : null,
    nombreFase[j.fase] ? [[icono(ICONO_FASE[j.fase], { tam: 22 }), `Fase: ${nombreFase[j.fase]}`], `meta__fase fase--${j.fase}`] : null,
    !vacio(j.tipo) ? [j.tipo, 'meta__tipo'] : null,
    !vacio(j.espacio) ? [`Espacio: ${j.espacio}`] : null,
  ].filter(Boolean);

  const alumnos = (j.alumnos_min != null || j.alumnos_max != null)
    ? [j.alumnos_min, j.alumnos_max].filter(v => v != null).join('–') : '';

  const ficha = el('article', { class: 'ficha', 'data-sda': j.sda_id || '' },
    el('h2', {}, j.nombre || '(sin nombre)'),
    meta.length ? el('ul', { class: 'meta' }, meta.map(([m, clase]) => el('li', { class: clase || null, 'data-tipo': clase === 'meta__tipo' ? j.tipo : null }, m))) : null,
    lista(j.material).length ? apartado('Material', el('ul', { class: 'materiales' }, lista(j.material).map(m => {
      const d = iconoDeMaterial(m);
      return el('li', {}, d ? icono(d, { tam: 30 }) : el('span', { class: 'materiales__punto', 'aria-hidden': 'true' }), m);
    }))) : null,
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
    apartadoValoracion(j),
  );
  // Proyectar la sesión del juego, empezando en él.
  let proyectar = null;
  if (sda) {
    const qs = new URLSearchParams();
    qs.set('sesion', j.sesion == null ? 'sin' : String(j.sesion));
    qs.set('juego', j.id);
    proyectar = el('a', { class: 'boton', href: `#/proyectar/${encodeURIComponent(sda.id)}?${qs}` }, '▶ Proyectar');
  }
  const editar = el('a', { class: 'boton boton--secundario', href: `#/juego/${encodeURIComponent(j.id)}/editar` }, 'Editar');
  return el('section', {}, el('div', { class: 'ficha__arriba' }, volver, el('span', { class: 'ficha__acciones' }, botonFavorito(j, { clase: 'fav--ficha' }), editar, proyectar)), ficha);
}
