// Bingo navideño en movimiento: bombo para proyectar (#/bingo) y cartones para imprimir (#/bingo/cartones).
// Las bolas y sus retos vienen de data/bingo.json: para cambiar un reto basta con editar ese archivo.
// Cada cartón sale siempre igual a partir de su número, así el bombo puede comprobarlo sin guardar nada.
// La partida en curso (solo las bolas salidas) se guarda en localStorage (eff.bingo) por si se recarga.
import { el } from './dom.js';
import { prepararAudio, SONIDOS, bloqueoPantalla } from './herramientas.js';
import { hashAnterior } from './router.js';

const CLAVE = 'eff.bingo';
export const MAX_CARTONES = 60;
const POR_CARTON = 9;
const ESPERA_MARCAR_S = 5;
const BAILE_S = 30;
const LINEAS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

const bolasDe = bingo => (Array.isArray(bingo?.bolas) ? bingo.bolas.filter(b => b && b.id != null && b.icono && b.nombre) : []);
const segundosReto = bingo => (Number.isFinite(Number(bingo?.duracion_reto_s)) && Number(bingo.duracion_reto_s) > 0 ? Number(bingo.duracion_reto_s) : 20);

// Generador pseudoaleatorio con semilla (mulberry32): el mismo número da siempre el mismo cartón.
function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Cartones 1..n: 9 bolas distintas cada uno y ninguno con las mismas 9 que otro anterior.
const memoCartones = new Map();
export function cartones(bolas, n) {
  const clave = bolas.map(b => b.id).join(',');
  let lista = memoCartones.get(clave);
  if (!lista) { lista = []; memoCartones.set(clave, lista); }
  const vistos = new Set(lista.map(c => c.map(b => b.id).sort((x, y) => String(x).localeCompare(String(y))).join(',')));
  for (let num = lista.length + 1; num <= n; num++) {
    for (let intento = 0; ; intento++) {
      const r = azar(num * 1000 + intento);
      const a = [...bolas];
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      const carton = a.slice(0, POR_CARTON);
      const firma = carton.map(b => b.id).sort((x, y) => String(x).localeCompare(String(y))).join(',');
      if (!vistos.has(firma) || intento > 50) { vistos.add(firma); lista.push(carton); break; }
    }
  }
  return lista.slice(0, n);
}

export function comprobar(carton, salidas) {
  const marcadas = carton.map(b => salidas.includes(b.id));
  const lineas = LINEAS.filter(l => l.every(i => marcadas[i]));
  return { marcadas, lineas, bingo: marcadas.every(Boolean), linea: lineas.length > 0 };
}

const leerPartida = () => {
  try { const p = JSON.parse(localStorage.getItem(CLAVE)); return Array.isArray(p?.salidas) ? p : { salidas: [] }; } catch { return { salidas: [] }; }
};
const guardarPartida = p => localStorage.setItem(CLAVE, JSON.stringify(p));

const volverDesde = () => {
  const ant = hashAnterior();
  return /^#\/sda\//.test(ant) ? { href: ant, texto: '← Volver a la SDA' } : { href: '#/herramientas', texto: '← Herramientas' };
};

// ---------- Bombo ----------
export function vistaBingo({ bingo }) {
  const bolas = bolasDe(bingo);
  const volver = volverDesde();
  const raiz = el('section', { class: 'bingo' }, el('a', { class: 'volver no-imprimir', href: volver.href }, volver.texto),
    el('h2', {}, bingo?.titulo || 'Bingo navideño en movimiento'));
  if (bolas.length < POR_CARTON) {
    raiz.append(el('p', { class: 'aviso aviso--error' }, 'No se han podido cargar las bolas del bingo (data/bingo.json).'));
    return raiz;
  }
  const porId = new Map(bolas.map(b => [b.id, b]));
  let partida = leerPartida();
  partida.salidas = partida.salidas.filter(id => porId.has(id));
  const pantalla = bloqueoPantalla();

  // Estado del temporizador: { titulo, fin (Date.now), tipo: 'reto' | 'marcar' | 'baile' }
  let cuenta = null;
  let intervalo = null;
  let auto = false;
  let actual = partida.salidas.length ? porId.get(partida.salidas.at(-1)) : null;

  const icono = el('p', { class: 'bingo__icono', 'aria-hidden': 'true' });
  const nombre = el('p', { class: 'bingo__nombre' });
  const reto = el('p', { class: 'bingo__reto' });
  const reloj = el('p', { class: 'bingo__reloj', 'aria-live': 'off' });
  const estado = el('p', { class: 'bingo__estado', role: 'status' });
  const bola = el('div', { class: 'bingo__bola' }, icono, nombre, reto);

  const sacar = el('button', { type: 'button', class: 'boton bingo__sacar' }, '🎱 Sacar bola');
  const repetir = el('button', { type: 'button', class: 'boton boton--secundario' }, '↺ Repetir reto');
  const autoB = el('button', { type: 'button', class: 'boton boton--secundario', 'aria-pressed': 'false' }, 'Modo automático: no');
  const comprobarB = el('button', { type: 'button', class: 'boton boton--secundario' }, '✓ Comprobar cartón');
  const nueva = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Nueva partida');
  const cartonesA = el('a', { class: 'boton boton--secundario', href: '#/bingo/cartones' }, '🖨 Imprimir cartones');
  const historial = el('ol', { class: 'bingo__historial', 'aria-label': 'Bolas salidas, en orden' });
  const contador = el('p', { class: 'nota-campo' });
  const zonaComprobar = el('div', { class: 'bingo__comprobar', 'aria-live': 'polite' });

  const pintarBola = (b, titulo) => {
    icono.textContent = b ? b.icono : '🎄';
    nombre.textContent = titulo || (b ? b.nombre : 'Pulsa «Sacar bola» para empezar');
    reto.textContent = b ? b.reto || '' : 'Cuando salga una bola, toda la clase hace su reto.';
  };
  const pintarHistorial = () => {
    historial.replaceChildren(...partida.salidas.map(id => {
      const b = porId.get(id);
      return el('li', { title: b.nombre }, el('span', { 'aria-hidden': 'true' }, b.icono), el('span', { class: 'solo-lector' }, b.nombre));
    }));
    contador.textContent = `Bolas salidas: ${partida.salidas.length} de ${bolas.length}`;
    sacar.disabled = partida.salidas.length >= bolas.length;
    repetir.disabled = !actual;
  };

  const parar = () => { clearInterval(intervalo); intervalo = null; cuenta = null; reloj.textContent = ''; pantalla.soltar(); };
  const tic = () => {
    if (!document.body.contains(raiz)) { parar(); pantalla.destruir(); return; }
    if (!cuenta) return;
    const quedan = Math.max(0, Math.ceil((cuenta.fin - Date.now()) / 1000));
    reloj.classList.toggle('bingo__reloj--marcar', cuenta.tipo === 'marcar');
    reloj.textContent = cuenta.tipo === 'marcar' ? `¡Corre a marcar! ${quedan}` : String(quedan);
    if (quedan > 0) return;
    const tipo = cuenta.tipo;
    parar();
    if (tipo === 'reto' || tipo === 'baile') {
      SONIDOS.fin();
      if (tipo === 'reto' && auto && partida.salidas.length < bolas.length) empezarCuenta('marcar', ESPERA_MARCAR_S);
      else estado.textContent = tipo === 'baile' ? '¡Qué baile! ¿Otra partida?' : '¡Tiempo! Quien tenga el dibujo, a marcarlo.';
    } else if (tipo === 'marcar') {
      sacarBola();
    }
  };
  function empezarCuenta(tipo, segundos) {
    clearInterval(intervalo);
    cuenta = { tipo, fin: Date.now() + segundos * 1000 };
    if (tipo !== 'marcar') SONIDOS.trabajo();
    pantalla.activar();
    tic();
    intervalo = setInterval(tic, 200);
  }
  function sacarBola() {
    prepararAudio();
    const quedan = bolas.filter(b => !partida.salidas.includes(b.id));
    if (!quedan.length) { estado.textContent = 'Ya han salido todas las bolas.'; return; }
    const b = quedan[Math.floor(Math.random() * quedan.length)];
    partida.salidas.push(b.id);
    guardarPartida(partida);
    actual = b;
    pintarBola(b);
    pintarHistorial();
    estado.textContent = `Ha salido ${b.nombre}. ¡Todos a hacer el reto!`;
    empezarCuenta('reto', segundosReto(bingo));
  }
  const lanzarReto = b => {
    prepararAudio();
    actual = b;
    pintarBola(b);
    pintarHistorial();
    estado.textContent = `Reto de ${b.nombre} para toda la clase.`;
    empezarCuenta('reto', segundosReto(bingo));
  };

  sacar.addEventListener('click', sacarBola);
  repetir.addEventListener('click', () => { if (actual) lanzarReto(actual); });
  autoB.addEventListener('click', () => {
    auto = !auto;
    autoB.setAttribute('aria-pressed', String(auto));
    autoB.textContent = `Modo automático: ${auto ? 'sí' : 'no'}`;
    estado.textContent = auto ? `Modo automático: al acabar cada reto hay ${ESPERA_MARCAR_S} s para marcar y sale otra bola.` : 'Modo automático desactivado.';
  });
  nueva.addEventListener('click', () => {
    if (nueva.dataset.seguro !== '1') {
      nueva.dataset.seguro = '1'; nueva.textContent = '¿Seguro? Se borran las bolas salidas'; nueva.classList.add('boton--peligro');
      return;
    }
    delete nueva.dataset.seguro; nueva.textContent = 'Nueva partida'; nueva.classList.remove('boton--peligro');
    parar();
    partida = { salidas: [] };
    guardarPartida(partida);
    actual = null;
    pintarBola(null);
    pintarHistorial();
    zonaComprobar.replaceChildren();
    estado.textContent = 'Partida nueva. ¡Suerte!';
  });

  // ---- Comprobar cartón ----
  comprobarB.addEventListener('click', () => {
    if (auto) autoB.click();
    if (cuenta?.tipo === 'marcar') parar();
    const num = el('input', { type: 'number', id: 'bingo-num', inputmode: 'numeric', min: '1', max: String(MAX_CARTONES), required: true });
    const error = el('p', { class: 'eval__error', role: 'alert' });
    const resultado = el('div');
    const ok = el('button', { type: 'submit', class: 'boton' }, 'Comprobar');
    const cerrar = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Cerrar');
    cerrar.addEventListener('click', () => { zonaComprobar.replaceChildren(); comprobarB.focus(); });
    const form = el('form', { class: 'bingo__form', novalidate: true },
      el('div', { class: 'campo' }, el('label', { for: 'bingo-num' }, `Número del cartón (1 a ${MAX_CARTONES})`), num),
      error, el('div', { class: 'botones-fila' }, ok, cerrar));
    form.addEventListener('submit', e => {
      e.preventDefault();
      const n = Number(num.value);
      if (!Number.isInteger(n) || n < 1 || n > MAX_CARTONES) { error.textContent = `Escribe un número de cartón entre 1 y ${MAX_CARTONES}.`; num.focus(); return; }
      error.textContent = '';
      const carton = cartones(bolas, n)[n - 1];
      const r = comprobar(carton, partida.salidas);
      const enLinea = new Set(r.lineas.flat());
      const rejilla = el('div', { class: 'bingo__rejilla', role: 'table', 'aria-label': `Cartón ${n}` },
        ...[0, 1, 2].map(f => el('div', { role: 'row', class: 'bingo__fila' }, ...carton.slice(f * 3, f * 3 + 3).map((b, k) => {
          const i = f * 3 + k;
          return el('div', { role: 'cell', class: `bingo__casilla${r.marcadas[i] ? ' bingo__casilla--salida' : ''}${enLinea.has(i) ? ' bingo__casilla--linea' : ''}` },
            el('span', { class: 'bingo__casilla-icono', 'aria-hidden': 'true' }, b.icono),
            el('span', {}, b.nombre),
            el('span', { class: 'bingo__marca' }, r.marcadas[i] ? '✓ Salida' : 'Falta'));
        }))));
      let premio;
      if (r.bingo) {
        const baile = el('button', { type: 'button', class: 'boton' }, `💃 Baile del bingo (${BAILE_S} s)`);
        baile.addEventListener('click', () => {
          prepararAudio();
          pintarBola({ icono: '💃', nombre: 'Baile del bingo', reto: 'Toda la clase, a bailar hasta que acabe el tiempo.' });
          estado.textContent = '¡Baile del bingo!';
          empezarCuenta('baile', BAILE_S);
          bola.scrollIntoView({ block: 'start' });
        });
        premio = el('div', { class: 'bingo__premio' }, el('p', { class: 'bingo__veredicto' }, `🎉 ¡BINGO! Cartón ${n}`), baile);
      } else if (r.linea) {
        const opciones = partida.salidas.map(id => {
          const b = porId.get(id);
          const bt = el('button', { type: 'button', class: 'boton boton--secundario bingo__elegir' }, el('span', { 'aria-hidden': 'true' }, b.icono), ` ${b.nombre}`);
          bt.addEventListener('click', () => { lanzarReto(b); bola.scrollIntoView({ block: 'start' }); });
          return bt;
        });
        premio = el('div', { class: 'bingo__premio' }, el('p', { class: 'bingo__veredicto' }, `⭐ ¡LÍNEA! Cartón ${n}`),
          el('p', {}, 'Quien ha cantado línea elige un reto de los que han salido y lo hace toda la clase:'),
          el('div', { class: 'bingo__opciones' }, ...opciones));
      } else {
        premio = el('p', { class: 'bingo__veredicto bingo__veredicto--casi' }, '¡Casi! Seguimos jugando');
      }
      resultado.replaceChildren(rejilla, premio);
    });
    zonaComprobar.replaceChildren(el('div', { class: 'aviso' }, el('h3', {}, 'Comprobar cartón'), form, resultado));
    num.focus();
  });

  pintarBola(actual);
  pintarHistorial();
  raiz.append(
    el('div', { class: 'bingo__escena' }, bola,
      el('div', { class: 'bingo__mando' }, reloj, estado,
        el('div', { class: 'botones-fila bingo__botones' }, sacar, repetir, autoB),
        el('div', { class: 'botones-fila' }, comprobarB, cartonesA, nueva))),
    zonaComprobar,
    el('h3', {}, 'Bolas salidas'), contador, historial);
  return raiz;
}

// ---------- Cartones para imprimir ----------
export function vistaCartones({ bingo }) {
  const bolas = bolasDe(bingo);
  const raiz = el('section', { class: 'bingo-cartones' },
    el('a', { class: 'volver no-imprimir', href: '#/bingo' }, '← Volver al bombo'),
    el('h2', { class: 'no-imprimir' }, 'Cartones del bingo'));
  if (bolas.length < POR_CARTON) {
    raiz.append(el('p', { class: 'aviso aviso--error' }, 'No se han podido cargar las bolas del bingo (data/bingo.json).'));
    return raiz;
  }
  const cantidad = el('input', { type: 'number', id: 'bingo-cantidad', inputmode: 'numeric', min: '1', max: String(MAX_CARTONES), value: '30' });
  const imprimir = el('button', { type: 'button', class: 'boton' }, '🖨 Imprimir');
  const info = el('p', { class: 'nota-campo', role: 'status' });
  const hojas = el('div', { class: 'bingo-hojas' });
  const titulo = bingo?.titulo || 'Bingo navideño en movimiento';

  const pintar = () => {
    const n = Math.min(MAX_CARTONES, Math.max(1, Math.floor(Number(cantidad.value) || 30)));
    cantidad.value = String(n);
    const lista = cartones(bolas, n);
    const fichas = lista.map((c, i) => el('article', { class: 'bingo-carton' },
      el('div', { class: 'bingo-carton__cab' },
        el('p', { class: 'bingo-carton__titulo' }, titulo),
        el('p', { class: 'bingo-carton__num' }, `Nº ${i + 1}`)),
      el('p', { class: 'bingo-carton__iniciales' }, 'Iniciales: ', el('span', { class: 'bingo-carton__linea' })),
      el('div', { class: 'bingo-carton__rejilla' }, ...c.map(b => el('div', { class: 'bingo-carton__casilla' },
        el('span', { class: 'bingo-carton__icono', 'aria-hidden': 'true' }, b.icono),
        el('span', { class: 'bingo-carton__nombre' }, b.nombre)))),
      el('p', { class: 'bingo-carton__pie' }, 'Cartón para pegar en la pared: cuando salga tu dibujo, haz el reto y corre a marcarlo')));
    const paginas = [];
    for (let i = 0; i < fichas.length; i += 4) paginas.push(el('div', { class: 'bingo-hoja' }, ...fichas.slice(i, i + 4)));
    hojas.replaceChildren(...paginas);
    info.textContent = `${n} ${n === 1 ? 'cartón' : 'cartones'} en ${paginas.length} ${paginas.length === 1 ? 'folio' : 'folios'} A4 (4 por folio), todos distintos.`;
  };
  cantidad.addEventListener('change', pintar);
  imprimir.addEventListener('click', () => { pintar(); window.print(); });
  pintar();
  raiz.append(
    el('div', { class: 'no-imprimir' },
      el('div', { class: 'temp__fila' },
        el('div', { class: 'campo' }, el('label', { for: 'bingo-cantidad' }, `Cuántos cartones (máx. ${MAX_CARTONES})`), cantidad)),
      info,
      el('div', { class: 'botones-fila' }, imprimir),
      el('p', { class: 'nota-campo' }, 'Cada número de cartón sale siempre igual: en el bombo, «Comprobar cartón» lo revisa con ese número.')),
    hojas);
  return raiz;
}
