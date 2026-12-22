// Buscador y filtros del banco de juegos. El estado vive en la URL (#/juegos?q=…&sda=…), nunca en localStorage.
import { el } from './dom.js';
import { icono, iconoDeGrupo } from './iconos.js';
import { leerFavoritos } from './favoritos.js';
import { ultimas } from './valoraciones.js';

// Minúsculas y sin tildes, para buscar «balon» y encontrar «balón».
export const normalizar = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Materiales agrupados por palabra clave (singular y plural juntos). Lo que no encaja va a «Otros».
export const GRUPOS_MATERIAL = [
  ['aros', 'Aros', /\baros?\b/],
  ['conos', 'Conos', /\bconos?\b/],
  ['pelotas', 'Pelotas y balones', /\b(pelotas?|balon|balones|bolas?)\b/],
  ['picas', 'Picas', /\bpicas?\b/],
  ['ladrillos', 'Ladrillos', /\bladrillos?\b/],
  ['cuerdas', 'Cuerdas', /\b(cuerdas?|combas?)\b/],
  ['petos', 'Petos', /\bpetos?\b/],
  ['colchonetas', 'Colchonetas', /\bcolchonetas?\b/],
  ['churros', 'Churros', /\bchurros?\b/],
  ['frisbis', 'Frisbis y discos', /\b(frisbis?|frisbees?|discos?)\b/],
  ['porterias', 'Porterías', /\bporterias?\b/],
  ['canastas', 'Canastas', /\bcanastas?\b/],
];
const OTROS = ['otros', 'Otros'];

function gruposDeMaterial(texto) {
  const t = normalizar(texto);
  return GRUPOS_MATERIAL.filter(([, , re]) => re.test(t)).map(([clave]) => clave);
}

// Grupos de material de un juego (con «otros» si algún material no encaja en ninguno).
export function gruposDeJuego(j) {
  const grupos = new Set();
  for (const m of Array.isArray(j.material) ? j.material : []) {
    if (!String(m).replace(/[….\s]/g, '')) continue;
    const g = gruposDeMaterial(m);
    if (g.length) g.forEach(x => grupos.add(x));
    else grupos.add(OTROS[0]);
  }
  return grupos;
}

const esVideoReal = v => v && (v.plataforma === 'instagram' || v.plataforma === 'youtube');
const cursosDe = (j, sdas) => {
  if (Array.isArray(j.cursos) && j.cursos.length) return j.cursos;
  const sda = sdas.find(s => s.id === j.sda_id);
  return sda && Array.isArray(sda.cursos) ? sda.cursos : [];
};

export function leerEstado(params) {
  const p = params || new URLSearchParams();
  return {
    q: p.get('q') || '',
    sda: p.get('sda') || '',
    tipo: p.get('tipo') || '',
    espacio: p.get('espacio') || '',
    curso: p.get('curso') || '',
    mat: (p.get('mat') || '').split(',').filter(Boolean),
    video: p.get('video') === '1',
    fav: p.get('fav') === '1',
    val: ['cambiar', 'funcionan'].includes(p.get('val')) ? p.get('val') : '',
  };
}

export function estadoAParams(e) {
  const p = new URLSearchParams();
  if (e.q.trim()) p.set('q', e.q);
  for (const k of ['sda', 'tipo', 'espacio', 'curso']) if (e[k]) p.set(k, e[k]);
  if (e.mat.length) p.set('mat', e.mat.join(','));
  if (e.video) p.set('video', '1');
  if (e.fav) p.set('fav', '1');
  if (e.val) p.set('val', e.val);
  return p;
}

export const hayFiltros = e => Boolean(e.q.trim() || e.sda || e.tipo || e.espacio || e.curso || e.mat.length || e.video || e.fav || e.val);
const numFiltrosPanel = e => [e.sda, e.tipo, e.espacio, e.curso, e.video, e.fav, e.val].filter(Boolean).length + e.mat.length;

// Filtros combinados con Y; los chips de material, con O entre ellos.
export function filtrar(juegos, e, sdas) {
  const palabras = normalizar(e.q).split(/\s+/).filter(Boolean)
    .map(w => new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  const favs = e.fav ? new Set(leerFavoritos()) : null;
  const vals = e.val ? ultimas() : null;
  return juegos.filter(j => {
    if (favs && !favs.has(j.id)) return false;
    if (vals && vals.get(j.id) !== (e.val === 'cambiar' ? 'no' : 'si')) return false;
    if (e.sda && j.sda_id !== e.sda) return false;
    if (e.tipo && j.tipo !== e.tipo) return false;
    if (e.espacio && normalizar(j.espacio) !== normalizar(e.espacio)) return false;
    if (e.curso && !cursosDe(j, sdas).map(String).includes(e.curso)) return false;
    if (e.video && !(Array.isArray(j.videos) && j.videos.some(esVideoReal))) return false;
    if (e.mat.length) {
      const g = gruposDeJuego(j);
      if (!e.mat.some(m => g.has(m))) return false;
    }
    if (palabras.length) {
      const texto = normalizar([j.nombre, j.desarrollo, ...(j.reglas || []), ...(j.material || [])].join(' '));
      if (!palabras.every(re => re.test(texto))) return false;
    }
    return true;
  });
}

function campoSelect(id, etiqueta, valor, opciones, onCambio) {
  const select = el('select', { id },
    el('option', { value: '' }, 'Todos'),
    opciones.map(([v, t]) => el('option', { value: v, selected: v === valor }, t)));
  select.addEventListener('change', () => onCambio(select.value));
  return el('div', { class: 'campo' }, el('label', { for: id }, etiqueta), select);
}

// Panel plegable «Filtros». onCambio(nuevoEstado) se llama en cada cambio.
export function panelFiltros({ juegos, sdas }, estado, onCambio) {
  const cambiar = parcial => onCambio({ ...estado, ...parcial });

  const tipos = [...new Set(juegos.map(j => j.tipo).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  const espacios = new Map();
  for (const j of juegos) {
    const v = String(j.espacio ?? '').trim();
    if (v && !espacios.has(normalizar(v))) espacios.set(normalizar(v), v);
  }
  const listaEspacios = [...espacios.values()].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
  const cursos = [...new Set(juegos.flatMap(j => cursosDe(j, sdas)))].sort((a, b) => a - b);

  // Recuento de juegos por grupo de material, para los chips.
  const recuento = new Map();
  for (const j of juegos) for (const g of gruposDeJuego(j)) recuento.set(g, (recuento.get(g) || 0) + 1);
  const chips = [...GRUPOS_MATERIAL.map(([c, t]) => [c, t]), OTROS].filter(([c]) => recuento.get(c));

  const n = numFiltrosPanel(estado);
  const panel = el('details', { class: 'filtros', open: n > 0 },
    el('summary', {}, n ? `Filtros (${n})` : 'Filtros'),
    el('div', { class: 'filtros__cuerpo' },
      campoSelect('f-sda', 'SDA', estado.sda, sdas.map(s => [s.id, s.titulo]), v => cambiar({ sda: v })),
      cursos.length > 1
        ? campoSelect('f-curso', 'Curso', estado.curso, cursos.map(c => [String(c), `${c}º`]), v => cambiar({ curso: v }))
        : null,
      campoSelect('f-tipo', 'Tipo', estado.tipo, tipos.map(t => [t, t]), v => cambiar({ tipo: v })),
      campoSelect('f-espacio', 'Espacio', estado.espacio, listaEspacios.map(t => [t, t]), v => cambiar({ espacio: v })),
      campoSelect('f-val', 'Valoración en clase', estado.val, [['cambiar', '👎 Para cambiar'], ['funcionan', '👍 Funcionan']], v => cambiar({ val: v })),
      el('fieldset', { class: 'campo' },
        el('legend', {}, 'Material'),
        el('div', { class: 'chips' }, chips.map(([clave, texto]) => {
          const activo = estado.mat.includes(clave);
          const dibujo = iconoDeGrupo(clave);
          const b = el('button', { type: 'button', id: `f-mat-${clave}`, class: 'chip', 'aria-pressed': activo ? 'true' : 'false' },
            dibujo ? icono(dibujo, { tam: 24 }) : null, `${texto} (${recuento.get(clave)})`);
          b.addEventListener('click', () => cambiar({
            mat: activo ? estado.mat.filter(m => m !== clave) : [...estado.mat, clave],
          }));
          return b;
        }))),
      (() => {
        const caja = el('input', { type: 'checkbox', id: 'f-video', checked: estado.video });
        caja.addEventListener('change', () => cambiar({ video: caja.checked }));
        return el('div', { class: 'campo campo--check' }, caja, el('label', { for: 'f-video' }, 'Con vídeo (Instagram o YouTube)'));
      })(),
      (() => {
        const caja = el('input', { type: 'checkbox', id: 'f-fav', checked: estado.fav });
        caja.addEventListener('change', () => cambiar({ fav: caja.checked }));
        return el('div', { class: 'campo campo--check' }, caja, el('label', { for: 'f-fav' }, '★ Solo favoritos'));
      })(),
    ),
  );
  return panel;
}
