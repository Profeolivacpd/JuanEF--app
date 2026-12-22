// Valoración de juegos tras la clase (feedback para el docente): 👍/👎 + nota corta + fecha.
// En localStorage (eff.valoraciones). No son datos del alumnado: no se borran con «Borrar datos del alumnado».
import { el } from './dom.js';
import { hoyISO } from './alumnado.js';

const CLAVE = 'eff.valoraciones'; // [{ id, juego, valor: 'si'|'no', nota, fecha }]

export function leerValoraciones() {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE));
    return Array.isArray(v) ? v.filter(x => x && x.id && x.juego && (x.valor === 'si' || x.valor === 'no')) : [];
  } catch { return []; }
}
const guardar = v => localStorage.setItem(CLAVE, JSON.stringify(v));
const nuevoId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const ordenar = (a, b) => a.fecha.localeCompare(b.fecha) || String(a.id).localeCompare(String(b.id));

export const valoracionesDe = id => leerValoraciones().filter(v => v.juego === id).sort(ordenar);
// Última valoración de cada juego: Map id → 'si' | 'no'.
export function ultimas() {
  const m = new Map();
  leerValoraciones().sort(ordenar).forEach(v => m.set(v.juego, v.valor));
  return m;
}
export function anadirValoracion(juego, valor, nota = '') {
  guardar([...leerValoraciones(), { id: nuevoId(), juego, valor, nota: String(nota).trim().slice(0, 200), fecha: hoyISO() }]);
}
// Desde Proyección: una por juego y día (si ya hay una de hoy sin nota, se cambia).
export function valorarHoy(juego, valor) {
  const todas = leerValoraciones();
  const hoy = todas.filter(v => v.juego === juego && v.fecha === hoyISO()).sort(ordenar).at(-1);
  if (hoy) guardar(todas.map(v => (v.id === hoy.id ? { ...v, valor } : v)));
  else anadirValoracion(juego, valor);
}
export const valorHoy = juego => valoracionesDe(juego).filter(v => v.fecha === hoyISO()).at(-1)?.valor || null;
export const borrarValoracion = id => guardar(leerValoraciones().filter(v => v.id !== id));
// Al importar una copia: suma sin duplicar. Devuelve cuántas son nuevas.
export function sumarValoraciones(lista) {
  const actuales = leerValoraciones();
  const ids = new Set(actuales.map(v => v.id));
  const nuevas = (Array.isArray(lista) ? lista : []).filter(v => v && v.id && !ids.has(v.id) && v.juego
    && (v.valor === 'si' || v.valor === 'no') && /^\d{4}-\d{2}-\d{2}$/.test(v.fecha || ''));
  if (nuevas.length) guardar([...actuales, ...nuevas.map(v => ({ id: v.id, juego: v.juego, valor: v.valor, nota: String(v.nota || '').slice(0, 200), fecha: v.fecha }))]);
  return nuevas.length;
}

export const ICONO_VALOR = { si: '👍', no: '👎' };
export const TEXTO_VALOR = { si: 'Funcionó', no: 'No funcionó' };
const fechaCorta = iso => new Date(`${iso}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

// Apartado de la ficha: elegir 👍/👎, nota opcional, guardar; historial con borrar.
export function apartadoValoracion(j) {
  let elegido = null;
  const si = el('button', { type: 'button', class: 'valor valor--si', 'aria-pressed': 'false' }, '👍 Funcionó');
  const no = el('button', { type: 'button', class: 'valor valor--no', 'aria-pressed': 'false' }, '👎 No funcionó');
  const nota = el('input', { type: 'text', id: 'val-nota', maxlength: '200', autocomplete: 'off', placeholder: 'Ej. con 25 hay demasiado lío' });
  const guardarB = el('button', { type: 'button', class: 'boton', disabled: true }, 'Guardar valoración');
  const aviso = el('p', { class: 'nota-campo', 'aria-live': 'polite' });
  const historial = el('ul', { class: 'valor__historial' });
  const elegir = v => {
    elegido = v;
    si.setAttribute('aria-pressed', v === 'si' ? 'true' : 'false');
    no.setAttribute('aria-pressed', v === 'no' ? 'true' : 'false');
    guardarB.disabled = !v;
  };
  si.addEventListener('click', () => elegir(elegido === 'si' ? null : 'si'));
  no.addEventListener('click', () => elegir(elegido === 'no' ? null : 'no'));
  const pintar = () => {
    const vs = valoracionesDe(j.id).reverse();
    historial.replaceChildren(...vs.map(v => {
      const borrar = el('button', { type: 'button', class: 'alumnado__quitar', 'aria-label': `Borrar la valoración del ${fechaCorta(v.fecha)}` }, '✕');
      borrar.addEventListener('click', () => {
        if (borrar.dataset.seguro !== '1') { borrar.dataset.seguro = '1'; borrar.textContent = '¿Borrar?'; borrar.classList.add('boton--peligro'); return; }
        borrarValoracion(v.id);
        pintar();
      });
      return el('li', {},
        el('span', { class: `valor__icono valor__icono--${v.valor}`, role: 'img', 'aria-label': TEXTO_VALOR[v.valor] }, ICONO_VALOR[v.valor]),
        el('span', { class: 'valor__datos' }, el('strong', {}, fechaCorta(v.fecha)), v.nota ? ` · ${v.nota}` : ''),
        borrar);
    }));
    if (!vs.length) historial.replaceChildren(el('li', { class: 'nota-campo' }, 'Todavía no has valorado este juego.'));
  };
  guardarB.addEventListener('click', () => {
    if (!elegido) return;
    anadirValoracion(j.id, elegido, nota.value);
    nota.value = '';
    elegir(null);
    aviso.textContent = 'Valoración guardada.';
    pintar();
  });
  pintar();
  return el('section', { class: 'valoracion' },
    el('h3', {}, 'Valoración en clase'),
    el('p', { class: 'nota-campo' }, '¿Cómo ha funcionado este juego? Solo lo ves tú, en este aparato.'),
    el('div', { class: 'botones-fila' }, si, no),
    el('div', { class: 'campo' }, el('label', { for: 'val-nota' }, 'Nota (opcional)'), nota),
    el('div', { class: 'botones-fila' }, guardarB), aviso,
    historial);
}

// Dos botones para la proyección (sin salir de ella).
export function botonesProyeccion(j) {
  const caja = el('div', { class: 'proy__valorar', role: 'group', 'aria-label': '¿Ha funcionado este juego?' });
  const estado = el('span', { class: 'oculto-visual', 'aria-live': 'polite' });
  const boton = v => {
    const b = el('button', { type: 'button', class: `proy__valor valor--${v}`, 'aria-label': `${TEXTO_VALOR[v]}: ${j.nombre || 'juego'}`, title: TEXTO_VALOR[v] }, ICONO_VALOR[v]);
    b.addEventListener('click', () => { valorarHoy(j.id, v); pintar(); estado.textContent = `Guardado: ${TEXTO_VALOR[v]}`; });
    return b;
  };
  const bSi = boton('si');
  const bNo = boton('no');
  const pintar = () => {
    const h = valorHoy(j.id);
    bSi.setAttribute('aria-pressed', h === 'si' ? 'true' : 'false');
    bNo.setAttribute('aria-pressed', h === 'no' ? 'true' : 'false');
  };
  pintar();
  caja.append(bSi, bNo, estado);
  return caja;
}
