// Evaluación por criterios (CE): tabla alumnado × CE con la media aritmética de las notas de cada CE.
// Las notas solo se guardan en este dispositivo. Los CE vienen de data/criterios.json, sin tocar.
import { el } from './dom.js';
import { leerListas, hoyISO } from './alumnado.js';
import { leerNotas, guardarNotas, CLAVE_COPIA } from './notas.js';
import { leerFavoritos, sumarFavoritos } from './favoritos.js';
import { leerValoraciones, sumarValoraciones } from './valoraciones.js';
import { gestionPin } from './pin.js';
import { hashAnterior } from './router.js';

const memoria = { lista: '', sda: '' };
const SIN_SDA = 'sin';

export const formato = n => n.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const media = notas => (notas.length ? Math.round((notas.reduce((s, n) => s + Number(n.nota), 0) / notas.length) * 10) / 10 : null);
// Tramos de color (el número se ve siempre): <5 rojo, 5–<7 amarillo, 7–<9 azul, ≥9 verde.
// El color sale del valor ya redondeado que se ve (4,96 se ve «5,0» → amarillo).
export const tramo = valor => { if (valor === null) return 'pendiente'; const v = Math.round(valor * 10) / 10; return v < 5 ? 'rojo' : v < 7 ? 'amarillo' : v < 9 ? 'azul' : 'verde'; };
const fechaCorta = iso => new Date(`${iso}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
const corto = codigo => codigo.replace(/^EFI\./, '');

function descargar(nombre, contenido, tipo) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = el('a', { href: url, download: nombre });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// «6.1.3» en sda.json → «EFI.6.1.3».
export function cePorSda(sdas) {
  const mapa = new Map();
  sdas.forEach(s => (Array.isArray(s.criterios_evaluacion) ? s.criterios_evaluacion : []).forEach(c => {
    const cod = String(c.codigo || '').trim();
    if (!cod) return;
    const ce = cod.startsWith('EFI.') ? cod : `EFI.${cod}`;
    if (!mapa.has(ce)) mapa.set(ce, []);
    if (!mapa.get(ce).includes(s.id)) mapa.get(ce).push(s.id);
  }));
  return mapa;
}

const diasDesde = iso => Math.floor((new Date(`${hoyISO()}T12:00:00`) - new Date(`${iso}T12:00:00`)) / 86400000);

export function vistaEvaluacion({ criterios, sdas }, repintar = () => {}, params = null) {
  const raiz = el('section', { class: 'evaluacion' }, el('h2', {}, 'Evaluación'), gestionPin(repintar));
  const competencias = Array.isArray(criterios?.competencias) ? criterios.competencias : [];
  const ces = competencias.flatMap(c => (c.criterios || []).map(ce => ({ ...ce, competencia: c.codigo })));
  if (!ces.length) {
    raiz.append(el('p', { class: 'aviso aviso--error' }, 'No se han podido cargar los criterios de evaluación.'));
    return raiz;
  }
  const sdaDe = cePorSda(sdas);
  const tituloSda = id => sdas.find(s => s.id === id)?.titulo || id;
  let listas = leerListas();
  const nombres = Object.keys(listas).sort((a, b) => a.localeCompare(b, 'es'));
  if (!nombres.length) {
    raiz.append(el('p', { class: 'aviso' }, 'Primero guarda una lista de clase en ',
      el('a', { href: '#/herramientas/equipos' }, 'Herramientas › Equipos, faltas e indumentaria'), '. La evaluación usa esa misma lista.'));
    return raiz;
  }
  if (!listas[memoria.lista]) memoria.lista = nombres[0];
  // Si se llega desde una SDA (enlace ?sda= o venías de su página o su proyección), se resaltan sus CE.
  const desde = params?.get('sda') || (hashAnterior().match(/^#\/(?:sda|proyectar)\/([^?\/]+)/) || [])[1];
  const desdeId = desde ? decodeURIComponent(desde) : '';
  if (sdas.some(s => s.id === desdeId)) memoria.sda = desdeId;
  if (memoria.sda && memoria.sda !== SIN_SDA && !sdas.some(s => s.id === memoria.sda)) memoria.sda = '';

  const aviso = el('p', { class: 'nota-campo', 'aria-live': 'polite' });
  const avisoCopia = el('div');
  const resumen = el('p', { class: 'contador' });
  const zonaTabla = el('div', { class: 'eval__tabla-caja' });
  const detalleCe = el('div', { class: 'eval__ce-detalle', 'aria-live': 'polite' });

  const selLista = el('select', { id: 'ev-lista' }, nombres.map(n => el('option', { value: n }, n)));
  selLista.value = memoria.lista;
  selLista.addEventListener('change', () => { memoria.lista = selLista.value; pintar(); });
  const selSda = el('select', { id: 'ev-sda' },
    el('option', { value: '' }, 'Todas (sin resaltar)'),
    ...sdas.map(s => el('option', { value: s.id }, s.titulo || s.id)),
    el('option', { value: SIN_SDA }, 'Sin SDA asignada'));
  selSda.value = memoria.sda;
  selSda.addEventListener('change', () => { memoria.sda = selSda.value; pintar(); });
  const marcado = ce => (!memoria.sda ? null
    : memoria.sda === SIN_SDA ? !sdaDe.has(ce.codigo) : (sdaDe.get(ce.codigo) || []).includes(memoria.sda));

  const textoSdas = ce => (sdaDe.has(ce.codigo) ? `SDA: ${sdaDe.get(ce.codigo).map(tituloSda).join(' · ')}` : 'Sin SDA asignada');
  const mostrarCe = ce => {
    const cerrarCe = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Cerrar');
    cerrarCe.addEventListener('click', () => detalleCe.replaceChildren());
    const comp = competencias.find(c => c.codigo === ce.competencia);
    detalleCe.replaceChildren(el('div', { class: 'aviso' },
      el('p', {}, el('strong', {}, ce.codigo), ` ${ce.texto}`),
      el('p', { class: 'nota-campo' }, `${textoSdas(ce)} · ${ce.metodo_calificacion || ''}`),
      comp ? el('details', {}, el('summary', {}, `Competencia específica ${comp.codigo}`), el('p', {}, comp.texto)) : null,
      cerrarCe));
  };

  // ---- Diálogo de notas de una celda ----
  const dialogo = el('dialog', { class: 'eval__dialogo', 'aria-labelledby': 'ev-d-titulo' });
  raiz.append(dialogo);
  const abrirCelda = (alumno, ce) => {
    const titulo = el('h3', { id: 'ev-d-titulo' }, `${alumno} · ${ce.codigo}`);
    const lista = el('ul', { class: 'eval__notas' });
    const mediaTxt = el('p', { class: 'eval__media' });
    const pintarNotas = () => {
      const propias = leerNotas().filter(n => n.lista === memoria.lista && n.alumno === alumno && n.ce === ce.codigo)
        .sort((a, b) => a.fecha.localeCompare(b.fecha));
      const m = media(propias);
      mediaTxt.replaceChildren(m === null ? 'Pendiente de evaluar' : 'Media aritmética: ',
        m === null ? null : el('span', { class: `nota nota--${tramo(m)}` }, formato(m)));
      lista.replaceChildren(...propias.map(n => {
        const borrar = el('button', { type: 'button', class: 'alumnado__quitar', 'aria-label': `Borrar la nota ${formato(Number(n.nota))} del ${fechaCorta(n.fecha)}` }, '✕');
        borrar.addEventListener('click', () => {
          if (borrar.dataset.seguro !== '1') { borrar.dataset.seguro = '1'; borrar.textContent = '¿Borrar?'; borrar.classList.add('boton--peligro'); return; }
          guardarNotas(leerNotas().filter(x => x.id !== n.id));
          pintarNotas();
          pintarTabla();
        });
        return el('li', {},
          el('span', { class: `nota nota--${tramo(Number(n.nota))}` }, formato(Number(n.nota))),
          el('span', { class: 'eval__nota-datos' }, [fechaCorta(n.fecha), n.sda ? tituloSda(n.sda) : null, n.instrumento || null].filter(Boolean).join(' · ')),
          borrar);
      }));
    };
    const nota = el('input', { type: 'text', id: 'ev-nota', inputmode: 'decimal', autocomplete: 'off', placeholder: 'Ej. 7,5', required: true });
    const fecha = el('input', { type: 'date', id: 'ev-fecha', value: hoyISO(), required: true });
    const sdaNota = el('select', { id: 'ev-sda-nota' }, el('option', { value: '' }, '— Sin indicar —'),
      ...sdas.map(s => el('option', { value: s.id }, s.titulo || s.id)));
    if (memoria.sda && memoria.sda !== SIN_SDA) sdaNota.value = memoria.sda;
    else if ((sdaDe.get(ce.codigo) || []).length === 1) sdaNota.value = sdaDe.get(ce.codigo)[0];
    const instrumento = el('input', { type: 'text', id: 'ev-instrumento', autocomplete: 'off', placeholder: 'Ej. rúbrica, observación…' });
    const error = el('p', { class: 'eval__error', role: 'alert' });
    const guardar = el('button', { type: 'submit', class: 'boton' }, 'Añadir nota');
    const cerrar = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Cerrar');
    const form = el('form', { class: 'eval__form', novalidate: true },
      el('div', { class: 'temp__fila' },
        el('div', { class: 'campo' }, el('label', { for: 'ev-nota' }, 'Nota (1 a 10)'), nota),
        el('div', { class: 'campo' }, el('label', { for: 'ev-fecha' }, 'Fecha'), fecha)),
      el('div', { class: 'campo' }, el('label', { for: 'ev-sda-nota' }, 'SDA (opcional)'), sdaNota),
      el('div', { class: 'campo' }, el('label', { for: 'ev-instrumento' }, 'Instrumento (opcional)'), instrumento),
      error,
      el('div', { class: 'botones-fila' }, guardar, cerrar));
    form.addEventListener('submit', e => {
      e.preventDefault();
      const v = Number(nota.value.trim().replace(',', '.'));
      if (!nota.value.trim() || !Number.isFinite(v) || v < 1 || v > 10) { error.textContent = 'Escribe una nota entre 1 y 10 (puede llevar decimales, por ejemplo 7,5).'; nota.focus(); return; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha.value)) { error.textContent = 'Elige una fecha.'; fecha.focus(); return; }
      error.textContent = '';
      guardarNotas([...leerNotas(), {
        id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
        lista: memoria.lista, alumno, ce: ce.codigo, nota: Math.round(v * 100) / 100,
        fecha: fecha.value, sda: sdaNota.value || '', instrumento: instrumento.value.trim(),
      }]);
      nota.value = '';
      pintarNotas();
      pintarTabla();
      nota.focus();
    });
    cerrar.addEventListener('click', () => dialogo.close());
    dialogo.replaceChildren(titulo, el('p', { class: 'nota-campo' }, ce.texto), mediaTxt, lista, form);
    pintarNotas();
    dialogo.showModal();
    nota.focus();
  };

  // ---- Tabla ----
  let desplazadoA = null;
  const pintarTabla = () => {
    const alumnos = (listas[memoria.lista] || []).map(a => a.nombre).filter(Boolean);
    const notas = leerNotas().filter(n => n.lista === memoria.lista);
    const deCelda = (al, ce) => notas.filter(n => n.alumno === al && n.ce === ce);
    const ceEvaluadoClase = new Set(notas.filter(n => alumnos.includes(n.alumno)).map(n => n.ce));
    resumen.textContent = `${memoria.lista}: ${alumnos.length} alumnos/as · CE evaluados en la clase: ${ces.filter(c => ceEvaluadoClase.has(c.codigo)).length} de ${ces.length}`;
    const claseCol = ce => { const m = marcado(ce); return m === null ? '' : m ? ' ce--marcado' : ' ce--atenuado'; };
    const cabeceraCe = ce => {
      const enSda = marcado(ce) === true;
      const b = el('button', { type: 'button', class: 'eval__ce', title: ce.texto, 'aria-label': `${ce.codigo}${enSda ? ', de la SDA' : ''}: ver el criterio` },
        corto(ce.codigo), enSda ? el('span', { class: 'eval__etq', 'aria-hidden': 'true' }, 'SDA') : null);
      b.addEventListener('click', () => mostrarCe(ce));
      return el('th', { scope: 'col', class: `eval__th${claseCol(ce)}` }, b);
    };
    const tabla = el('table', { class: 'eval__tabla' },
      el('thead', {},
        el('tr', {}, el('th', { rowspan: '2', scope: 'col', class: 'eval__fija' }, 'Alumno/a'),
          ...competencias.map(c => el('th', { colspan: String((c.criterios || []).length), scope: 'colgroup', class: 'eval__comp' }, c.codigo)),
          el('th', { rowspan: '2', scope: 'col', class: 'eval__total' }, 'Evaluados')),
        el('tr', {}, ...ces.map(cabeceraCe))),
      el('tbody', {}, alumnos.map(al => {
        let evaluados = 0;
        const celdas = ces.map(ce => {
          const m = media(deCelda(al, ce.codigo));
          if (m !== null) evaluados++;
          const b = el('button', { type: 'button', class: `eval__celda nota--${tramo(m)}`, 'aria-label': `${al}, ${ce.codigo}: ${m === null ? 'pendiente' : `media ${formato(m)}`}. Añadir o ver notas` },
            m === null ? '—' : formato(m));
          b.addEventListener('click', () => abrirCelda(al, ce));
          return el('td', { class: claseCol(ce).trim() || null }, b);
        });
        return el('tr', {}, el('th', { scope: 'row', class: 'eval__fija' }, al), ...celdas,
          el('td', { class: 'eval__total' }, `${evaluados}/${ces.length}`));
      })));
    if (memoria.sda && memoria.sda !== SIN_SDA) zonaTabla.dataset.sda = memoria.sda; else delete zonaTabla.dataset.sda;
    zonaTabla.replaceChildren(alumnos.length ? tabla : el('p', { class: 'aviso' }, 'Esta lista no tiene alumnado.'));
    // En el móvil, la tabla se desplaza hasta el primer CE resaltado (solo al cambiar de SDA, no al poner notas).
    if (desplazadoA !== memoria.sda) setTimeout(() => {
      desplazadoA = memoria.sda;
      const th = zonaTabla.querySelector('th.ce--marcado');
      const fija = zonaTabla.querySelector('thead .eval__fija');
      zonaTabla.scrollLeft = th ? Math.max(0, th.offsetLeft - (fija ? fija.offsetWidth : 0) - 8) : 0;
    });
  };

  // ---- Exportar / importar ----
  const exportarCsv = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Exportar CSV');
  exportarCsv.addEventListener('click', () => {
    const notas = leerNotas().filter(n => n.lista === memoria.lista).sort((a, b) => a.alumno.localeCompare(b.alumno, 'es') || a.ce.localeCompare(b.ce) || a.fecha.localeCompare(b.fecha));
    if (!notas.length) { aviso.textContent = 'Esta lista todavía no tiene notas.'; return; }
    const celda = v => (/[";\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const num = v => String(v).replace('.', ',');
    const lineas = [['lista', 'alumno', 'ce', 'nota', 'fecha', 'sda', 'instrumento', 'media_ce'],
      ...notas.map(n => [n.lista, n.alumno, n.ce, num(n.nota), n.fecha, n.sda ? tituloSda(n.sda) : '', n.instrumento || '',
        num(media(notas.filter(x => x.alumno === n.alumno && x.ce === n.ce)))])];
    descargar(`evaluacion-${memoria.lista.replace(/[ºª]/g, '').replace(/[^\w-]+/g, '-')}-${hoyISO()}.csv`,
      `\uFEFF${lineas.map(l => l.map(c => celda(String(c))).join(';')).join('\r\n')}\r\n`, 'text/csv;charset=utf-8');
    aviso.textContent = 'CSV exportado (se abre con Excel).';
  });

  const exportarCopia = el('button', { type: 'button', class: 'boton' }, 'Exportar copia de seguridad');
  exportarCopia.addEventListener('click', () => {
    const copia = { tipo: 'eff-copia-evaluacion', fecha: hoyISO(), listas: leerListas(), notas: leerNotas(), favoritos: leerFavoritos(), valoraciones: leerValoraciones() };
    descargar(`copia-evaluacion-${hoyISO()}.json`, JSON.stringify(copia, null, 2), 'application/json');
    localStorage.setItem(CLAVE_COPIA, hoyISO());
    aviso.textContent = 'Copia guardada en Descargas. Guárdala en tu Drive o en un pendrive.';
    pintarAvisoCopia();
  });
  const archivo = el('input', { type: 'file', id: 'ev-importar', accept: '.json,application/json', class: 'oculto-visual' });
  archivo.addEventListener('change', async () => {
    const f = archivo.files[0];
    archivo.value = '';
    if (!f) return;
    try {
      const v = JSON.parse(await f.text());
      if (v?.tipo !== 'eff-copia-evaluacion' || !Array.isArray(v.notas)) throw new Error();
      // Se suma a lo que hay: notas por id; listas nuevas, y alumnado que falte en las existentes.
      const actuales = leerNotas();
      const ids = new Set(actuales.map(n => n.id));
      const nuevas = v.notas.filter(n => n && n.id && !ids.has(n.id) && n.alumno && n.ce && Number(n.nota) >= 1 && Number(n.nota) <= 10);
      guardarNotas([...actuales, ...nuevas]);
      const ls = leerListas();
      Object.entries(v.listas && typeof v.listas === 'object' ? v.listas : {}).forEach(([n, al]) => {
        if (!Array.isArray(al)) return;
        if (!ls[n]) ls[n] = al;
        else al.forEach(a => { if (a?.nombre && !ls[n].some(x => x.nombre === a.nombre)) ls[n].push(a); });
      });
      localStorage.setItem('eff.listasAlumnado', JSON.stringify(ls));
      listas = leerListas();
      const favNuevos = sumarFavoritos(v.favoritos);
      const valNuevas = sumarValoraciones(v.valoraciones);
      const extras = [favNuevos ? `${favNuevos} ${favNuevos === 1 ? 'favorito nuevo' : 'favoritos nuevos'}` : null,
        valNuevas ? `${valNuevas} ${valNuevas === 1 ? 'valoración nueva' : 'valoraciones nuevas'}` : null].filter(Boolean);
      aviso.textContent = `Copia importada: ${nuevas.length} notas nuevas${extras.length ? `, ${extras.join(' y ')}` : ''}.`;
      pintar();
    } catch {
      aviso.textContent = 'Ese archivo no es una copia de evaluación de esta app.';
    }
  });

  function pintarAvisoCopia() {
    const hay = leerNotas().length > 0;
    const ultima = localStorage.getItem(CLAVE_COPIA);
    const dias = ultima ? diasDesde(ultima) : null;
    avisoCopia.replaceChildren(...[hay && (dias === null || dias > 7)
      ? el('p', { class: 'aviso aviso--cambios' },
        dias === null ? 'Todavía no has hecho ninguna copia de seguridad de las notas. ' : `Hace ${dias} días de la última copia de seguridad. `,
        'Las notas solo están en este aparato: usa «Exportar copia de seguridad».')
      : null].filter(Boolean));
  }

  function pintar() {
    selLista.value = memoria.lista;
    pintarTabla();
    pintarAvisoCopia();
  }

  const leyenda = el('p', { class: 'eval__leyenda' },
    el('span', { class: 'nota nota--rojo' }, '< 5'), el('span', { class: 'nota nota--amarillo' }, '5 a 6,9'),
    el('span', { class: 'nota nota--azul' }, '7 a 8,9'), el('span', { class: 'nota nota--verde' }, '9 a 10'),
    el('span', { class: 'nota nota--pendiente' }, '— pendiente'));

  pintar();
  raiz.append(
    avisoCopia,
    el('div', { class: 'temp__fila' },
      el('div', { class: 'campo' }, el('label', { for: 'ev-lista' }, 'Clase'), selLista),
      el('div', { class: 'campo' }, el('label', { for: 'ev-sda' }, 'Marcar CE de'), selSda)),
    resumen,
    el('div', { class: 'botones-fila' }, el('a', { class: 'boton', href: `#/evaluacion/rapida?lista=${encodeURIComponent(memoria.lista)}` }, '⚡ Evaluar un criterio a toda la clase')),
    el('p', { class: 'nota-campo' }, 'Toca una casilla para añadir o ver notas. Toca el código para leer el criterio. Cada casilla es la media aritmética de sus notas.'),
    leyenda, detalleCe, zonaTabla, aviso,
    el('div', { class: 'botones-fila' }, exportarCsv, exportarCopia,
      el('label', { class: 'boton boton--secundario', for: 'ev-importar' }, 'Importar copia'), archivo),
    el('p', { class: 'nota-campo' }, 'Las notas solo se guardan en este aparato. Para borrarlas: Herramientas › Equipos › «Borrar datos del alumnado».'));
  return raiz;
}
