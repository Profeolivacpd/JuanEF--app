// Dibujos propios de material de EF en SVG (sin imágenes externas). Se crean con createElementNS, nunca con innerHTML.
import { normalizar, GRUPOS_MATERIAL } from './filtros.js';

const NS = 'http://www.w3.org/2000/svg';

function nodo(tag, attrs = {}, hijos = []) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  for (const h of hijos) n.append(h);
  return n;
}

// Cada dibujo: lista de [etiqueta, atributos] en un lienzo de 48 × 48.
const DIBUJOS = {
  cono: [
    ['path', { d: 'M24 5 L35.5 38 H12.5 Z', fill: '#f26b1d' }],
    ['path', { d: 'M20 16.5 H28 L29.6 21.5 H18.4 Z', fill: '#fff' }],
    ['path', { d: 'M16.9 25.5 H31.1 L32.8 30.5 H15.2 Z', fill: '#fff' }],
    ['rect', { x: 7, y: 37, width: 34, height: 6, rx: 2, fill: '#c94a08' }],
  ],
  aro: [
    ['circle', { cx: 24, cy: 24, r: 16, fill: 'none', stroke: '#e0218a', 'stroke-width': 5.5 }],
    ['path', { d: 'M12.5 17 A13 13 0 0 1 20 10.6', fill: 'none', stroke: '#ff8cc6', 'stroke-width': 2, 'stroke-linecap': 'round' }],
  ],
  pelota: [
    ['circle', { cx: 24, cy: 24, r: 17, fill: '#ffd21f', stroke: '#2b2b2b', 'stroke-width': 2 }],
    ['path', { d: 'M24 7 C16 14 15 30 21 41 M41 24 C33 19 18 20 8 27 M12 12 C22 15 33 26 35 38', fill: 'none', stroke: '#2b2b2b', 'stroke-width': 2 }],
    ['path', { d: 'M24 7 C30 10 37 16 41 24', fill: 'none', stroke: '#1e6fd9', 'stroke-width': 3 }],
  ],
  pica: [
    ['line', { x1: 9, y1: 41, x2: 39, y2: 7, stroke: '#1e6fd9', 'stroke-width': 5, 'stroke-linecap': 'round' }],
    ['line', { x1: 20, y1: 28.5, x2: 24, y2: 24, stroke: '#fff', 'stroke-width': 5 }],
    ['circle', { cx: 9, cy: 41, r: 3.6, fill: '#ffd21f' }],
    ['circle', { cx: 39, cy: 7, r: 3.6, fill: '#ffd21f' }],
  ],
  peto: [
    ['path', { d: 'M17 6 H21 Q24 11 27 6 H31 L40 14 L35.5 19.5 L33 17.5 V42 H15 V17.5 L12.5 19.5 L8 14 Z', fill: '#2fb84f', stroke: '#17752e', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }],
    ['rect', { x: 19, y: 23, width: 10, height: 10, rx: 2, fill: '#fff' }],
    ['path', { d: 'M24 25 V31', stroke: '#17752e', 'stroke-width': 2.4, 'stroke-linecap': 'round' }],
  ],
  colchoneta: [
    ['path', { d: 'M11 20 H45 L40 28 H4 Z', fill: '#4aa3f0' }],
    ['rect', { x: 4, y: 28, width: 36, height: 9, fill: '#1565c0' }],
    ['path', { d: 'M40 28 L45 20 V29 L40 37 Z', fill: '#0d4a94' }],
    ['path', { d: 'M16 28 V37 M28 28 V37', stroke: '#4aa3f0', 'stroke-width': 1.5 }],
  ],
  cuerda: [
    ['path', { d: 'M10 34 C14 14 20 14 24 26 C28 38 34 38 38 16', fill: 'none', stroke: '#a0642b', 'stroke-width': 3, 'stroke-linecap': 'round' }],
    ['rect', { x: 6, y: 33, width: 7, height: 11, rx: 3, fill: '#e53935' }],
    ['rect', { x: 35, y: 6, width: 7, height: 11, rx: 3, fill: '#e53935' }],
  ],
  ladrillo: [
    ['path', { d: 'M8 20 L16 13 H42 L34 20 Z', fill: '#ffab40' }],
    ['rect', { x: 8, y: 20, width: 26, height: 15, fill: '#f57c00' }],
    ['path', { d: 'M34 20 L42 13 V28 L34 35 Z', fill: '#c25e00' }],
    ['circle', { cx: 21, cy: 27.5, r: 3, fill: '#ffab40' }],
  ],
  frisbi: [
    ['ellipse', { cx: 24, cy: 26, rx: 19, ry: 8, fill: '#8e24aa' }],
    ['ellipse', { cx: 24, cy: 23.5, rx: 19, ry: 7.5, fill: '#ba68c8' }],
    ['ellipse', { cx: 24, cy: 23.5, rx: 10, ry: 3.6, fill: 'none', stroke: '#8e24aa', 'stroke-width': 1.8 }],
  ],
  silbato: [
    ['path', { d: 'M7 13 C3 13 3 21 7 21', fill: 'none', stroke: '#e53935', 'stroke-width': 2.5 }],
    ['rect', { x: 13, y: 18, width: 26, height: 9, rx: 2, fill: '#90a4ae', stroke: '#37474f', 'stroke-width': 1.8 }],
    ['circle', { cx: 18, cy: 30, r: 10, fill: '#b0bec5', stroke: '#37474f', 'stroke-width': 1.8 }],
    ['circle', { cx: 18, cy: 30, r: 3.5, fill: '#37474f' }],
    ['path', { d: 'M7 17 H13', stroke: '#e53935', 'stroke-width': 2.5 }],
  ],
  cronometro: [
    ['rect', { x: 20, y: 3, width: 8, height: 5, rx: 1.5, fill: '#37474f' }],
    ['path', { d: 'M36 10 L39.5 6.5', stroke: '#37474f', 'stroke-width': 3, 'stroke-linecap': 'round' }],
    ['circle', { cx: 24, cy: 27, r: 17, fill: '#fff', stroke: '#e53935', 'stroke-width': 4 }],
    ['path', { d: 'M24 27 V16', stroke: '#263238', 'stroke-width': 3, 'stroke-linecap': 'round' }],
    ['path', { d: 'M24 27 L31 31', stroke: '#e53935', 'stroke-width': 2.5, 'stroke-linecap': 'round' }],
    ['circle', { cx: 24, cy: 27, r: 2.2, fill: '#263238' }],
  ],
  dado: [
    ['rect', { x: 7, y: 7, width: 34, height: 34, rx: 7, fill: '#fff', stroke: '#c62828', 'stroke-width': 3 }],
    ...[[16, 16], [32, 16], [24, 24], [16, 32], [32, 32]].map(([x, y]) => ['circle', { cx: x, cy: y, r: 3.3, fill: '#c62828' }]),
  ],
  montana: [
    ['path', { d: 'M2 42 L18 14 L28 30 L33 22 L46 42 Z', fill: '#4f8fb8' }],
    ['path', { d: 'M18 14 L23.4 23.4 L20 21.5 L17 24 L13.6 21.7 Z', fill: '#fff' }],
    ['path', { d: 'M33 22 L36.4 27.5 L33.5 26.5 L31 28 Z', fill: '#fff' }],
  ],
};

// Iconos de línea para la barra inferior: usan el color del texto.
const LINEA = {
  inicio: 'M6 22 L24 7 L42 22 M11 18 V41 H37 V18 M20 41 V29 H28 V41',
  juegos: 'M24 6 A18 18 0 1 0 24.01 6 M24 6 C16 14 15 30 21 42 M42 24 C33 19 18 20 7 27 M11 12 C22 15 33 26 35 39',
  sda: 'M4 41 L18 15 L27 30 L32 23 L44 41 Z',
  sesion: 'M14 7 H34 V42 H14 Z M19 4 H29 V10 H19 Z M19 19 H29 M19 26 H29 M19 33 H25',
  herramientas: 'M24 13 A15 15 0 1 0 24.01 13 M24 28 V20 M24 28 L29 31 M20 5 H28 M24 5 V13',
  estrella: 'M24 5 L29.6 17.3 L43 18.8 L33 27.9 L35.8 41.2 L24 34.4 L12.2 41.2 L15 27.9 L5 18.8 L18.4 17.3 Z',
  evaluacion: 'M7 7 H41 V41 H7 Z M7 18 H41 M7 30 H41 M18 7 V41 M23 13 L26 16 L32 10 M23 25 L26 28 L32 22',
};

export function icono(nombre, { tam = 32, clase = 'icono', titulo = '' } = {}) {
  const attrs = { viewBox: '0 0 48 48', width: tam, height: tam, class: clase, focusable: 'false' };
  if (titulo) { attrs.role = 'img'; attrs['aria-label'] = titulo; } else attrs['aria-hidden'] = 'true';
  if (LINEA[nombre]) {
    return nodo('svg', attrs, [nodo('path', { d: LINEA[nombre], fill: 'none', stroke: 'currentColor', 'stroke-width': 3.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })]);
  }
  return nodo('svg', attrs, (DIBUJOS[nombre] || []).map(([t, a]) => nodo(t, a)));
}

// Dibujo de cada fase: silbato (motivación), cono (activación), pelota (aplicación), colchoneta (conclusión).
export const ICONO_FASE = { motivacion: 'silbato', activacion: 'cono', aplicacion: 'pelota', conclusion: 'colchoneta' };

const ICONO_GRUPO = { aros: 'aro', conos: 'cono', pelotas: 'pelota', picas: 'pica', ladrillos: 'ladrillo', cuerdas: 'cuerda', petos: 'peto', colchonetas: 'colchoneta', frisbis: 'frisbi' };
export const iconoDeGrupo = clave => ICONO_GRUPO[clave] || null;

// Dibujo para un material concreto («tres aros de colores» → aro), o null si no encaja en ningún grupo con dibujo.
export function iconoDeMaterial(texto) {
  const n = normalizar(texto);
  const g = GRUPOS_MATERIAL.find(([c, , re]) => ICONO_GRUPO[c] && re.test(n));
  return g ? ICONO_GRUPO[g[0]] : null;
}

// Cabecera de Inicio: material colocado sobre una pista polideportiva.
export function escenaPista() {
  const pon = (nombre, x, y, t, rot = 0) => {
    const s = icono(nombre, { tam: t });
    s.setAttribute('x', x); s.setAttribute('y', y);
    if (!rot) return s;
    return nodo('g', { transform: `rotate(${rot} ${x + t / 2} ${y + t / 2})` }, [s]);
  };
  return nodo('svg', { viewBox: '0 0 360 110', class: 'escena', 'aria-hidden': 'true', focusable: 'false', preserveAspectRatio: 'xMidYMid slice' }, [
    nodo('rect', { x: 0, y: 0, width: 360, height: 110, fill: '#2f7fc1' }),
    nodo('rect', { x: 14, y: 12, width: 332, height: 86, rx: 3, fill: '#3a9a4b', stroke: '#fff', 'stroke-width': 2.5 }),
    nodo('line', { x1: 180, y1: 12, x2: 180, y2: 98, stroke: '#fff', 'stroke-width': 2.5 }),
    nodo('circle', { cx: 180, cy: 55, r: 17, fill: 'none', stroke: '#fff', 'stroke-width': 2.5 }),
    nodo('path', { d: 'M14 30 A25 25 0 0 1 14 80 M346 30 A25 25 0 0 0 346 80', fill: 'none', stroke: '#fff', 'stroke-width': 2.5 }),
    pon('cono', 34, 22, 34), pon('cono', 70, 58, 28), pon('aro', 112, 30, 40), pon('pica', 150, 52, 40, 12),
    pon('pelota', 196, 26, 36), pon('peto', 238, 54, 36), pon('frisbi', 270, 18, 40), pon('cono', 312, 56, 30),
  ]);
}

// Dibujos de cada SDA (las que no aparecen llevan solo su color).
const DIBUJOS_SDA = { sda1: ['pica', 'ladrillo'], sda4: ['montana'], sda5: ['frisbi', 'pelota'] };
export const iconosSda = (id, tam = 28) => (DIBUJOS_SDA[id] || []).map(n => icono(n, { tam }));
