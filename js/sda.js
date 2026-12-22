// Vista por SDA: tarjetas (#/sda) y página de una SDA con pestañas (#/sda/<id>?pestana=…).
import { el } from './dom.js';
import { juegosPorFase, ordenSesiones } from './juegos.js';
import { iconosSda } from './iconos.js';

const urlSegura = u => /^https?:\/\//i.test(u || '');

// Enlace a la proyección de una sesión (o de la SDA entera si ses es undefined).
export const enlaceProyectar = (sdaId, ses, juegoId) => {
  const qs = new URLSearchParams();
  if (ses !== undefined) qs.set('sesion', ses === null ? 'sin' : String(ses));
  if (juegoId) qs.set('juego', juegoId);
  const s = qs.toString();
  return `#/proyectar/${encodeURIComponent(sdaId)}${s ? `?${s}` : ''}`;
};
// Evaluar un criterio a toda la clase con la SDA (y la sesión) ya puestas.
export const enlaceEvaluar = (sdaId, ses) => {
  const qs = new URLSearchParams({ sda: sdaId });
  if (ses !== undefined && ses !== null) qs.set('sesion', String(ses));
  return `#/evaluacion/rapida?${qs}`;
};
const texto = v => (v === null || v === undefined ? '' : String(v).trim());

const PESTANAS = [
  ['juegos', 'Juegos'],
  ['tecnologico', 'Recursos tecnológicos'],
  ['plan_lector', 'Plan lector'],
];

export function vistaListaSda({ juegos, sdas }) {
  const cont = el('section', {}, el('h2', {}, 'Situaciones de aprendizaje'));
  if (sdas.length === 0) {
    cont.append(el('p', { class: 'aviso' }, 'Todavía no hay SDA.'));
    return cont;
  }
  cont.append(el('ul', { class: 'tarjetas tarjetas--lista' }, sdas.map(s => {
    const n = juegos.filter(j => j.sda_id === s.id).length;
    const datos = [
      s.trimestre ? `${s.trimestre}.º trimestre` : null,
      s.num_sesiones ? `${s.num_sesiones} sesiones` : null,
      n === 1 ? '1 juego' : `${n} juegos`,
    ].filter(Boolean).join(' · ');
    return el('li', { 'data-sda': s.id }, el('a', { href: `#/sda/${encodeURIComponent(s.id)}`, class: 'tarjeta-sda' },
      el('span', { class: 'tarjeta-sda__dibujos' }, iconosSda(s.id, 40)),
      el('span', { class: 'tarjeta__titulo' }, s.titulo || s.id),
      el('span', { class: 'tarjeta__datos' }, datos)));
  })));
  return cont;
}

function bloque(titulo, ...contenido) {
  return el('section', { class: 'bloque' }, el('h3', {}, titulo), ...contenido);
}
// Archivo propio de la app (recursos/…), nunca una URL externa ni javascript:.
const urlLocal = u => typeof u === 'string' && /^recursos\/[\w.-]+$/.test(u);

// Pestaña «Juegos»: todas las sesiones de la SDA; las que no tienen juegos lo dicen.
function panelJuegos(sda, deSda) {
  const porSesion = new Map();
  for (const j of deSda) {
    const k = j.sesion ?? null;
    if (!porSesion.has(k)) porSesion.set(k, []);
    porSesion.get(k).push(j);
  }
  const total = Math.max(Number(sda.num_sesiones) || 0, ...deSda.map(j => j.sesion || 0));
  const claves = new Set(porSesion.keys());
  for (let i = 1; i <= total; i++) claves.add(i);
  if (claves.size === 0) return [el('p', { class: 'aviso' }, 'Esta SDA no tiene juegos.')];
  return ordenSesiones(claves).map(ses => {
    const deSes = porSesion.get(ses) || [];
    const tieneRecursos = (sda.recursos || []).some(r => (r.sesion ?? null) === ses);
    return el('details', {},
      el('summary', {}, `${ses === null ? 'Sin sesión' : `Sesión ${ses}`} (${deSes.length})`),
      deSes.length || tieneRecursos
        ? el('div', { class: 'acciones-sesion' }, el('a', { class: 'boton', href: enlaceProyectar(sda.id, ses) }, '▶ Proyectar sesión'),
          el('a', { class: 'boton boton--secundario', href: enlaceEvaluar(sda.id, ses) }, '✓ Evaluar esta sesión'))
        : el('div', { class: 'acciones-sesion' }, el('a', { class: 'boton boton--secundario', href: enlaceEvaluar(sda.id, ses) }, '✓ Evaluar esta sesión')),
      deSes.length ? juegosPorFase(deSes)
        : el('p', { class: 'nota' }, 'Esta sesión no tiene juegos. Mira los recursos.'));
  });
}

// Pestañas de recursos: agrupados por sesión, con botón si hay enlace.
function panelRecursos(sda, tipo) {
  const recursos = (Array.isArray(sda.recursos) ? sda.recursos : []).filter(r => r.tipo === tipo);
  if (recursos.length === 0) return [el('p', { class: 'aviso' }, 'Esta SDA no tiene recursos de este tipo.')];
  const porSesion = new Map();
  for (const r of recursos) {
    const k = r.sesion ?? null;
    if (!porSesion.has(k)) porSesion.set(k, []);
    porSesion.get(k).push(r);
  }
  return ordenSesiones(porSesion.keys()).map(ses => el('section', { class: 'recursos' },
    el('h3', {}, ses === null ? 'Sin sesión' : `Sesión ${ses}`),
    el('ul', { class: 'lista-recursos' }, porSesion.get(ses).map(r => el('li', {},
      el('p', { class: 'recurso__titulo' }, texto(r.titulo) || '(sin título)'),
      texto(r.descripcion) ? el('p', {}, texto(r.descripcion)) : null,
      urlSegura(r.url)
        ? el('a', { class: 'boton', href: r.url, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir enlace')
        : null)))));
}

// Pestañas accesibles: role=tablist, flechas, Inicio y Fin; la activa se guarda en la URL.
function pestanas(sda, deSda, activa) {
  const tabs = [];
  const paneles = [];
  const lista = el('div', { class: 'pestanas', role: 'tablist', 'aria-label': 'Contenido de la SDA' });

  const seleccionar = (i, foco) => {
    tabs.forEach((t, k) => {
      const sel = k === i;
      t.setAttribute('aria-selected', sel ? 'true' : 'false');
      t.tabIndex = sel ? 0 : -1;
      paneles[k].hidden = !sel;
    });
    if (foco) tabs[i].focus();
    const qs = i === 0 ? '' : `?pestana=${PESTANAS[i][0]}`;
    history.replaceState(null, '', `#/sda/${encodeURIComponent(sda.id)}${qs}`);
  };

  PESTANAS.forEach(([clave, nombre], i) => {
    const idTab = `tab-${clave}`;
    const idPanel = `panel-${clave}`;
    const tab = el('button', { type: 'button', role: 'tab', id: idTab, 'aria-controls': idPanel, class: 'pestana' }, nombre);
    tab.addEventListener('click', () => seleccionar(i, false));
    tab.addEventListener('keydown', e => {
      const n = PESTANAS.length;
      const destino = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
      if (destino === undefined) return;
      e.preventDefault();
      seleccionar(destino, true);
    });
    tabs.push(tab);
    lista.append(tab);
    paneles.push(el('div', { role: 'tabpanel', id: idPanel, 'aria-labelledby': idTab, tabindex: '0', class: 'panel' },
      clave === 'juegos' ? panelJuegos(sda, deSda) : panelRecursos(sda, clave)));
  });

  const inicial = Math.max(0, PESTANAS.findIndex(([c]) => c === activa));
  tabs.forEach((t, k) => {
    t.setAttribute('aria-selected', k === inicial ? 'true' : 'false');
    t.tabIndex = k === inicial ? 0 : -1;
    paneles[k].hidden = k !== inicial;
  });
  return [lista, ...paneles];
}

export function vistaSda({ juegos, sdas }, id, params) {
  const volver = el('a', { class: 'volver', href: '#/sda' }, '← Volver a las SDA');
  const sda = sdas.find(s => s.id === id);
  if (!sda) return el('section', {}, volver, el('p', { class: 'aviso aviso--error' }, 'No se encuentra esa SDA.'));
  const deSda = juegos.filter(j => j.sda_id === sda.id);
  const criterios = (Array.isArray(sda.criterios_evaluacion) ? sda.criterios_evaluacion : [])
    .filter(c => texto(c.codigo) || texto(c.texto));

  return el('section', { class: 'pagina-sda', 'data-sda': sda.id }, volver,
    el('div', { class: 'sda__cabecera' }, el('h2', {}, sda.titulo || sda.id), el('span', { class: 'sda__dibujos' }, iconosSda(sda.id, 44))),
    texto(sda.temporalizacion) ? bloque('Temporalización', el('p', {}, texto(sda.temporalizacion))) : null,
    texto(sda.metodologia) ? bloque('Metodología', el('p', {}, texto(sda.metodologia))) : null,
    criterios.length ? bloque('Criterios de evaluación', el('ul', { class: 'criterios' }, criterios.map(c =>
      el('li', {}, el('strong', {}, texto(c.codigo)), texto(c.texto) ? ` ${texto(c.texto)}` : '')))) : null,
    texto(sda.producto_final) ? bloque('Producto final', el('p', {}, texto(sda.producto_final)),
      urlLocal(sda.producto_final_url) ? el('a', { class: 'boton boton--secundario', href: sda.producto_final_url, target: '_blank', rel: 'noopener' }, 'Abrir pasaporte (PDF para imprimir)') : null) : null,
    texto(sda.descripcion) ? bloque('Descripción', el('p', {}, texto(sda.descripcion))) : null,
    el('div', { class: 'acciones-sda' },
      el('a', { class: 'boton boton--secundario', href: enlaceProyectar(sda.id) }, 'Proyectar SDA entera')),
    ...pestanas(sda, deSda, params && params.get('pestana')),
  );
}
