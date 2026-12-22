// Evaluar un criterio a toda la clase (#/evaluacion/rapida?lista=&sda=&sesion=): una tarjeta por alumno/a,
// nota con botones grandes; se guarda al pulsar y pasa al siguiente. Mismas notas que la tabla (eff.evaluacion).
import { el } from './dom.js';
import { leerListas, hoyISO, faltasDe } from './alumnado.js';
import { leerNotas, guardarNotas } from './notas.js';
import { cePorSda, tramo, media, formato } from './evaluacion.js';
import { gestionPin } from './pin.js';
import { hashAnterior } from './router.js';

const nuevoId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function vistaEvaluacionRapida({ criterios, sdas }, params, repintar) {
  const raiz = el('section', { class: 'evaluacion eval-rapida' });
  const ant = hashAnterior();
  const volverA = /^#\/(sda|proyectar)\//.test(ant) ? ant : '#/evaluacion';
  const sdaVolver = params?.get('sda') ? `?sda=${encodeURIComponent(params.get('sda'))}` : '';
  const volver = el('a', { class: 'volver', href: volverA === '#/evaluacion' ? volverA + sdaVolver : volverA }, volverA === '#/evaluacion' ? '← Volver a Evaluación' : '← Volver');
  const competencias = Array.isArray(criterios?.competencias) ? criterios.competencias : [];
  const ces = competencias.flatMap(c => c.criterios || []);
  const listas = leerListas();
  const nombres = Object.keys(listas).sort((a, b) => a.localeCompare(b, 'es'));
  raiz.append(volver, el('h2', {}, 'Evaluar un criterio a toda la clase'));
  if (!ces.length) { raiz.append(el('p', { class: 'aviso aviso--error' }, 'No se han podido cargar los criterios de evaluación.')); return raiz; }
  if (!nombres.length) {
    raiz.append(el('p', { class: 'aviso' }, 'Primero guarda una lista de clase en ',
      el('a', { href: '#/herramientas/equipos' }, 'Herramientas › Equipos, faltas e indumentaria'), '.'));
    return raiz;
  }
  const sdaParam = params?.get('sda') || '';
  const sesionParam = params?.get('sesion') || '';
  const sdaDe = cePorSda(sdas);
  const sda = sdas.find(s => s.id === sdaParam);
  const cesDe = id => (id ? ces.filter(c => (sdaDe.get(c.codigo) || []).includes(id)) : []);

  // ---- Preparación ----
  const selLista = el('select', { id: 'er-lista' }, nombres.map(n => el('option', { value: n }, n)));
  if (listas[params?.get('lista')]) selLista.value = params.get('lista');
  // Criterio: los CE de la SDA elegida arriba y resaltados; el resto, plegado en «Otros criterios».
  let ceElegido = '';
  const zonaCe = el('div', { class: 'er-ces' });
  const opcionCe = (c, enSda) => {
    const r = el('input', { type: 'radio', name: 'er-ce', id: `er-ce-${c.codigo}`, value: c.codigo, checked: c.codigo === ceElegido });
    r.addEventListener('change', () => { ceElegido = c.codigo; });
    return el('label', { class: `er-ce${enSda ? ' er-ce--sda' : ''}`, for: `er-ce-${c.codigo}` }, r,
      el('span', { class: 'er-ce__texto' }, el('strong', {}, c.codigo.replace(/^EFI\./, '')),
        enSda ? el('span', { class: 'eval__etq' }, 'SDA') : null, ` ${c.texto}`));
  };
  const pintarCes = () => {
    const id = selSda.value;
    const s = sdas.find(x => x.id === id);
    const propios = cesDe(id);
    const otros = ces.filter(c => !propios.includes(c));
    zonaCe.dataset.sda = id;
    if (!propios.length) { zonaCe.replaceChildren(el('div', { class: 'er-ces__lista' }, ...ces.map(c => opcionCe(c, false)))); return; }
    const otrosAbierto = otros.some(c => c.codigo === ceElegido);
    zonaCe.replaceChildren(
      el('p', { class: 'er-ces__titulo' }, `CE de ${s.titulo || s.id}`),
      el('div', { class: 'er-ces__lista' }, ...propios.map(c => opcionCe(c, true))),
      el('details', { class: 'er-ces__otros', open: otrosAbierto || null },
        el('summary', {}, `Otros criterios (${otros.length})`),
        el('div', { class: 'er-ces__lista' }, ...otros.map(c => opcionCe(c, false)))));
  };
  const fecha = el('input', { type: 'date', id: 'er-fecha', value: hoyISO() });
  const selSda = el('select', { id: 'er-sda' }, el('option', { value: '' }, 'Todas (sin indicar SDA)'), ...sdas.map(s => el('option', { value: s.id }, s.titulo || s.id)));
  selSda.value = sda ? sda.id : '';
  if (cesDe(selSda.value).length === 1) ceElegido = cesDe(selSda.value)[0].codigo;
  selSda.addEventListener('change', pintarCes);
  pintarCes();
  const instrumento = el('input', { type: 'text', id: 'er-instrumento', autocomplete: 'off', placeholder: 'Ej. rúbrica, observación…' });
  const ausentes = el('input', { type: 'checkbox', id: 'er-ausentes' });
  const error = el('p', { class: 'eval__error', role: 'alert' });
  const empezar = el('button', { type: 'button', class: 'boton' }, 'Empezar');
  const zona = el('div');

  empezar.addEventListener('click', () => {
    const ce = ces.find(c => c.codigo === ceElegido);
    if (!ce) { error.textContent = 'Elige un criterio.'; zonaCe.querySelector('input')?.focus(); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha.value)) { error.textContent = 'Elige una fecha.'; fecha.focus(); return; }
    const lista = selLista.value;
    const todos = (listas[lista] || []).map(a => a.nombre).filter(Boolean);
    if (!todos.length) { error.textContent = 'Esta lista no tiene alumnado.'; return; }
    error.textContent = '';
    const faltas = faltasDe(lista);
    const ausentesHoy = ausentes.checked ? [] : todos.filter(n => faltas.has(n));
    ronda({ lista, ce, fecha: fecha.value, sda: selSda.value, instrumento: instrumento.value.trim() },
      todos.filter(n => !ausentesHoy.includes(n)), ausentesHoy);
  });

  const preparacion = el('div', { class: 'eval-rapida__prep' },
    sda ? el('p', { class: 'aviso' }, `${sda.titulo || sda.id}${sesionParam ? ` · Sesión ${sesionParam}` : ''}`) : null,
    el('div', { class: 'campo' }, el('label', { for: 'er-lista' }, 'Clase'), selLista),
    el('div', { class: 'temp__fila' },
      el('div', { class: 'campo' }, el('label', { for: 'er-fecha' }, 'Fecha'), fecha),
      el('div', { class: 'campo' }, el('label', { for: 'er-sda' }, 'SDA (resalta sus CE)'), selSda)),
    el('fieldset', { class: 'campo' }, el('legend', {}, 'Criterio (CE)'), zonaCe),
    el('div', { class: 'campo' }, el('label', { for: 'er-instrumento' }, 'Instrumento (opcional)'), instrumento),
    el('div', { class: 'campo campo--check' }, ausentes, el('label', { for: 'er-ausentes' }, 'Incluir a quien falta hoy')),
    error, el('div', { class: 'botones-fila' }, empezar));
  zona.append(preparacion);

  // ---- Ronda: una tarjeta por alumno/a ----
  function ronda(conf, alumnos, ausentesHoy) {
    let i = 0;
    let medio = false;
    const puestas = new Map(); // alumno → id de la nota puesta en esta ronda
    const saltados = new Set();
    const tarjeta = el('div', { class: 'eval-rapida__tarjeta', 'aria-live': 'polite' });
    const notasDe = al => leerNotas().filter(n => n.lista === conf.lista && n.alumno === al && n.ce === conf.ce.codigo);

    const poner = valor => {
      const al = alumnos[i];
      const notas = leerNotas();
      const id = puestas.get(al);
      if (id && notas.some(n => n.id === id)) guardarNotas(notas.map(n => (n.id === id ? { ...n, nota: valor } : n)));
      else {
        const nueva = { id: nuevoId(), lista: conf.lista, alumno: al, ce: conf.ce.codigo, nota: valor, fecha: conf.fecha, sda: conf.sda, instrumento: conf.instrumento };
        guardarNotas([...notas, nueva]);
        puestas.set(al, nueva.id);
      }
      saltados.delete(al);
      medio = false; // el ,5 vale solo para una nota
      siguiente();
    };
    const siguiente = () => { i++; if (i >= alumnos.length) fin(); else pintar(); };

    const pintar = () => {
      const al = alumnos[i];
      const m = media(notasDe(al));
      const puesta = puestas.has(al) ? leerNotas().find(n => n.id === puestas.get(al)) : null;
      const medioB = el('button', { type: 'button', class: 'eval-rapida__medio', 'aria-pressed': medio ? 'true' : 'false' }, ',5');
      medioB.addEventListener('click', () => { medio = !medio; pintar(); });
      const teclas = Array.from({ length: 10 }, (_, k) => {
        const n = k + 1;
        const valor = medio ? n + 0.5 : n;
        const b = el('button', { type: 'button', class: 'eval-rapida__nota', disabled: medio && n === 10, 'aria-label': `Nota ${formato(valor)} para ${al}` },
          medio ? formato(valor) : String(n));
        b.addEventListener('click', () => poner(valor));
        return b;
      });
      const atras = el('button', { type: 'button', class: 'boton boton--secundario', disabled: i === 0 }, '← Atrás');
      atras.addEventListener('click', () => { i = Math.max(0, i - 1); pintar(); });
      const saltar = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Saltar →');
      saltar.addEventListener('click', () => { if (!puestas.has(al)) saltados.add(al); siguiente(); });
      tarjeta.replaceChildren(...[
        el('p', { class: 'eval-rapida__contador' }, `${i + 1} de ${alumnos.length}`),
        el('p', { class: 'eval-rapida__alumno' }, al),
        el('p', { class: 'eval-rapida__media' }, m === null ? 'Sin notas en este criterio' : 'Media actual: ',
          m === null ? null : el('span', { class: `nota nota--${tramo(m)}` }, formato(m))),
        puesta ? el('p', { class: 'nota-campo' }, `Puesta en esta ronda: ${formato(Number(puesta.nota))}. Pulsa otra para cambiarla.`) : null,
        el('div', { class: 'eval-rapida__teclas' }, ...teclas),
        el('div', { class: 'eval-rapida__fila' }, medioB, el('span', { class: 'nota-campo' }, medio ? 'Medios puntos activados' : 'Medios puntos')),
        el('div', { class: 'botones-fila' }, atras, saltar)].filter(Boolean));
    };

    const fin = () => {
      const sinNota = alumnos.filter(a => saltados.has(a) && !puestas.has(a));
      const completar = el('button', { type: 'button', class: 'boton' }, 'Completar los saltados');
      completar.addEventListener('click', () => ronda(conf, sinNota, []));
      const otro = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Evaluar otro criterio');
      otro.addEventListener('click', () => { ceElegido = ''; pintarCes(); zona.replaceChildren(preparacion); zonaCe.querySelector('input')?.focus(); });
      zona.replaceChildren(el('div', { class: 'aviso eval-rapida__fin', role: 'status' },
        el('h3', {}, 'Ronda terminada'),
        el('p', {}, `${conf.ce.codigo}: ${puestas.size} ${puestas.size === 1 ? 'evaluado' : 'evaluados'} · ${sinNota.length} ${sinNota.length === 1 ? 'saltado' : 'saltados'}`),
        sinNota.length ? el('p', {}, `Saltados: ${sinNota.join(', ')}`) : null,
        ausentesHoy.length ? el('p', {}, `Faltan hoy (no evaluados): ${ausentesHoy.join(', ')}`) : null));
      zona.querySelector('.eval-rapida__fin').append(el('div', { class: 'botones-fila' },
        ...[sinNota.length ? completar : null, otro, el('a', { class: 'boton boton--secundario', href: conf.sda ? `#/evaluacion?sda=${encodeURIComponent(conf.sda)}` : '#/evaluacion' }, 'Ver la tabla')].filter(Boolean)));
    };

    if (!alumnos.length) { fin(); return; }
    zona.replaceChildren(
      el('p', { class: 'nota-campo' }, `${conf.ce.codigo} · ${conf.lista}${ausentesHoy.length ? ` · ${ausentesHoy.length} ${ausentesHoy.length === 1 ? 'ausente se salta' : 'ausentes se saltan'}` : ''}`),
      tarjeta);
    pintar();
  }

  raiz.append(zona, gestionPin(repintar));
  return raiz;
}
