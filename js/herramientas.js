// Herramientas de pista: temporizador (cuenta atrás e intervalos), equipos equilibrados y juego al azar.
// Los nombres del alumnado solo se guardan en este dispositivo (localStorage) y nunca se envían a ningún sitio.
import { el } from './dom.js';
import { icono } from './iconos.js';
export { vistaEquipos, vistaAlumnoAzar } from './alumnado.js';
import { leerEstado, estadoAParams, filtrar, panelFiltros } from './filtros.js';

const enPagina = nodo => document.body.contains(nodo);
const barajar = lista => {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ---------- Portada ----------
export function vistaHerramientas() {
  return el('section', {},
    el('h2', {}, 'Herramientas'),
    el('div', { class: 'tarjetas tarjetas--dibujo' },
      el('a', { href: '#/herramientas/temporizador', class: 'herr--rojo' }, icono('cronometro', { tam: 44 }), 'Temporizador e intervalos'),
      el('a', { href: '#/herramientas/equipos', class: 'herr--verde' }, icono('peto', { tam: 44 }), 'Equipos, faltas e indumentaria'),
      el('a', { href: '#/herramientas/alumno-azar', class: 'herr--naranja' }, icono('silbato', { tam: 44 }), 'Alumno/a al azar'),
      el('a', { href: '#/herramientas/azar', class: 'herr--morado' }, icono('dado', { tam: 44 }), 'Juego al azar'),
      el('a', { href: '#/bingo', class: 'herr--rojo' }, el('span', { class: 'tarjetas__emoji', 'aria-hidden': 'true' }, '🎄'), 'Bingo navideño en movimiento'),
      el('a', { href: '#/herramientas/datos', class: 'herr--azul' }, el('span', { class: 'tarjetas__emoji', 'aria-hidden': 'true' }, '💾'), 'Datos: exportar e importar juegos'),
    ));
}

const volverHerramientas = () => el('a', { class: 'volver', href: '#/herramientas' }, '← Herramientas');

// ---------- Sonido y vibración ----------
let audio = null;
// El AudioContext se crea en el primer toque (los navegadores no dejan sonar antes).
export function prepararAudio() {
  if (!audio) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audio = new AC();
  }
  if (audio && audio.state === 'suspended') audio.resume();
}
function pitido(frecuencia, duracion, inicio = 0) {
  if (!audio) return;
  const t0 = audio.currentTime + inicio;
  const osc = audio.createOscillator();
  const vol = audio.createGain();
  osc.type = 'square';
  osc.frequency.value = frecuencia;
  vol.gain.setValueAtTime(0.0001, t0);
  vol.gain.exponentialRampToValueAtTime(0.35, t0 + 0.01);
  vol.gain.setValueAtTime(0.35, t0 + duracion - 0.03);
  vol.gain.exponentialRampToValueAtTime(0.0001, t0 + duracion);
  osc.connect(vol).connect(audio.destination);
  osc.start(t0);
  osc.stop(t0 + duracion + 0.02);
}
const vibrar = patron => { if (navigator.vibrate) navigator.vibrate(patron); };
export const SONIDOS = {
  trabajo: () => { pitido(880, 0.15); pitido(880, 0.15, 0.22); vibrar([150, 80, 150]); },        // dos pitidos agudos
  descanso: () => { pitido(440, 0.45); vibrar(400); },                                           // uno grave y largo
  fin: () => { [0, 0.35, 0.7].forEach(t => pitido(1040, 0.28, t)); pitido(1320, 0.7, 1.05); vibrar([300, 120, 300, 120, 600]); },
};

// ---------- Pantalla siempre encendida mientras cuenta ----------
export function bloqueoPantalla() {
  let bloqueo = null;
  let activo = false;
  const pedir = async () => {
    try { if (activo && navigator.wakeLock && !bloqueo) bloqueo = await navigator.wakeLock.request('screen'); bloqueo?.addEventListener('release', () => { bloqueo = null; }); } catch { bloqueo = null; }
  };
  const alVolver = () => { if (document.visibilityState === 'visible') pedir(); };
  document.addEventListener('visibilitychange', alVolver);
  return {
    activar() { activo = true; pedir(); },
    soltar() { activo = false; bloqueo?.release().catch(() => {}); bloqueo = null; },
    destruir() { this.soltar(); document.removeEventListener('visibilitychange', alVolver); },
  };
}

const formato = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// ---------- Temporizador ----------
// Se calcula siempre con la hora de fin (Date.now), así no se desfasa si el móvil lo pone en segundo plano.
export function vistaTemporizador() {
  const raiz = el('section', { class: 'temporizador' }, volverHerramientas(), el('h2', {}, 'Temporizador'));
  const pantalla = bloqueoPantalla();
  const anuncio = el('p', { class: 'solo-lector', 'aria-live': 'assertive' });

  // Estado: lista de tramos [{tipo, ms, ronda}], tramo actual, hora de fin del tramo o lo que queda si está en pausa.
  let modo = 'cuenta';
  let tramos = [];
  let indice = 0;
  let fin = 0;
  let restante = 0;
  let corriendo = false;
  let terminado = false;
  let pausado = false;
  let reloj = null;

  const fase = el('p', { class: 'temp__fase' });
  const cifras = el('p', { class: 'temp__cifras', role: 'timer', 'aria-live': 'off' }, '1:00');
  const ronda = el('p', { class: 'temp__ronda' });
  const caja = el('div', { class: 'temp__caja' }, fase, cifras, ronda);

  const empezar = el('button', { type: 'button', class: 'boton temp__principal' }, '▶ Empezar');
  const reiniciar = el('button', { type: 'button', class: 'boton boton--secundario' }, '↺ Reiniciar');

  // --- Configuración de cuenta atrás ---
  let duracionCuenta = 60000;
  const min = el('input', { type: 'number', id: 't-min', min: '0', max: '99', value: '1', inputmode: 'numeric' });
  const seg = el('input', { type: 'number', id: 't-seg', min: '0', max: '59', value: '0', inputmode: 'numeric' });
  const presets = el('div', { class: 'chips' }, [[30, '30 s'], [60, '1 min'], [120, '2 min'], [180, '3 min'], [300, '5 min']].map(([s, t]) => {
    const b = el('button', { type: 'button', class: 'chip' }, t);
    b.addEventListener('click', () => {
      min.value = String(Math.floor(s / 60)); seg.value = String(s % 60);
      leerCuenta(); preparar();
    });
    return b;
  }));
  const leerCuenta = () => {
    const m = Math.min(99, Math.max(0, parseInt(min.value, 10) || 0));
    const s = Math.min(59, Math.max(0, parseInt(seg.value, 10) || 0));
    duracionCuenta = (m * 60 + s) * 1000;
  };
  [min, seg].forEach(i => i.addEventListener('change', () => { leerCuenta(); preparar(); }));
  const configCuenta = el('div', { class: 'temp__config' },
    el('p', { class: 'temp__etiqueta' }, 'Tiempos rápidos'), presets,
    el('div', { class: 'temp__fila' },
      el('div', { class: 'campo' }, el('label', { for: 't-min' }, 'Minutos'), min),
      el('div', { class: 'campo' }, el('label', { for: 't-seg' }, 'Segundos'), seg)));

  // --- Configuración de intervalos ---
  const trabajo = el('input', { type: 'number', id: 'i-trabajo', min: '1', max: '3600', value: '40', inputmode: 'numeric' });
  const descanso = el('input', { type: 'number', id: 'i-descanso', min: '0', max: '3600', value: '20', inputmode: 'numeric' });
  const rondas = el('input', { type: 'number', id: 'i-rondas', min: '1', max: '50', value: '6', inputmode: 'numeric' });
  [trabajo, descanso, rondas].forEach(i => i.addEventListener('change', () => preparar()));
  const configIntervalos = el('div', { class: 'temp__config', hidden: true },
    el('div', { class: 'temp__fila temp__fila--3' },
      el('div', { class: 'campo' }, el('label', { for: 'i-trabajo' }, 'Trabajo (s)'), trabajo),
      el('div', { class: 'campo' }, el('label', { for: 'i-descanso' }, 'Descanso (s)'), descanso),
      el('div', { class: 'campo' }, el('label', { for: 'i-rondas' }, 'Rondas'), rondas)),
    el('p', { class: 'nota-campo' }, 'Suenan dos pitidos agudos al empezar el trabajo, uno grave al empezar el descanso y una melodía al terminar.'));

  // --- Selector de modo ---
  const botonesModo = [['cuenta', 'Cuenta atrás'], ['intervalos', 'Intervalos']].map(([m, t]) => {
    const b = el('button', { type: 'button', class: 'chip', 'aria-pressed': m === modo ? 'true' : 'false' }, t);
    b.addEventListener('click', () => {
      modo = m;
      botonesModo.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      configCuenta.hidden = m !== 'cuenta';
      configIntervalos.hidden = m !== 'intervalos';
      preparar();
    });
    return b;
  });

  const numero = (input, minimo, maximo) => Math.min(maximo, Math.max(minimo, parseInt(input.value, 10) || 0));
  const construirTramos = () => {
    if (modo === 'cuenta') return duracionCuenta > 0 ? [{ tipo: 'cuenta', ms: duracionCuenta }] : [];
    const t = numero(trabajo, 1, 3600) * 1000;
    const d = numero(descanso, 0, 3600) * 1000;
    const n = numero(rondas, 1, 50);
    const lista = [];
    for (let r = 1; r <= n; r++) {
      lista.push({ tipo: 'trabajo', ms: t, ronda: r, total: n });
      if (d > 0 && r < n) lista.push({ tipo: 'descanso', ms: d, ronda: r, total: n });
    }
    return lista;
  };

  const pintar = () => {
    const tramo = tramos[indice];
    const ms = corriendo ? fin - Date.now() : restante;
    cifras.textContent = formato(ms);
    caja.dataset.estado = terminado ? 'fin' : (tramo ? tramo.tipo : 'cuenta');
    if (terminado) {
      fase.textContent = '¡Tiempo!';
      ronda.textContent = modo === 'intervalos' && tramos.length ? `${tramos[tramos.length - 1].total} rondas completadas` : '';
    } else if (tramo && tramo.tipo !== 'cuenta') {
      fase.textContent = tramo.tipo === 'trabajo' ? 'Trabajo' : 'Descanso';
      ronda.textContent = `Ronda ${tramo.ronda} de ${tramo.total}`;
    } else {
      fase.textContent = '';
      ronda.textContent = '';
    }
    empezar.textContent = corriendo ? '⏸ Pausa' : pausado ? '▶ Seguir' : '▶ Empezar';
  };

  const parar = () => {
    corriendo = false;
    clearInterval(reloj);
    reloj = null;
    pantalla.soltar();
  };

  const preparar = () => {
    parar();
    tramos = construirTramos();
    indice = 0;
    terminado = false;
    pausado = false;
    restante = tramos[0] ? tramos[0].ms : 0;
    pintar();
  };

  const tic = () => {
    if (!enPagina(raiz)) { parar(); pantalla.destruir(); return; }
    let ahora = Date.now();
    // Si se ha pasado de tramo (también tras estar en segundo plano), avanza los que hagan falta.
    while (corriendo && ahora >= fin) {
      if (indice < tramos.length - 1) {
        indice++;
        fin += tramos[indice].ms;
        const t = tramos[indice];
        SONIDOS[t.tipo]?.();
        anuncio.textContent = `${t.tipo === 'trabajo' ? 'Trabajo' : 'Descanso'}. Ronda ${t.ronda} de ${t.total}.`;
        ahora = Date.now();
      } else {
        parar();
        terminado = true;
        restante = 0;
        SONIDOS.fin();
        anuncio.textContent = '¡Tiempo!';
        raiz.classList.add('temp--fin');
        setTimeout(() => raiz.classList.remove('temp--fin'), 3000);
      }
    }
    pintar();
  };

  empezar.addEventListener('click', () => {
    prepararAudio();
    if (corriendo) {
      restante = Math.max(0, fin - Date.now());
      parar();
      pausado = true;
      pintar();
      return;
    }
    if (terminado || !tramos.length) { preparar(); if (!tramos.length) return; }
    if (!pausado && indice === 0) {
      // Arranque: el primer tramo de intervalos suena como «trabajo».
      if (tramos[0].tipo === 'trabajo') { SONIDOS.trabajo(); anuncio.textContent = `Trabajo. Ronda 1 de ${tramos[0].total}.`; }
    }
    fin = Date.now() + restante;
    corriendo = true;
    pausado = false;
    pantalla.activar();
    reloj = setInterval(tic, 200);
    tic();
  });
  reiniciar.addEventListener('click', () => { preparar(); });

  preparar();
  raiz.append(
    el('div', { class: 'chips temp__modos', role: 'group', 'aria-label': 'Modo' }, botonesModo),
    caja,
    el('div', { class: 'temp__botones' }, empezar, reiniciar),
    configCuenta,
    configIntervalos,
    anuncio,
  );
  return raiz;
}

// ---------- Juego al azar ----------
export function vistaAzar(datos, params) {
  const { juegos, sdas } = datos;
  const raiz = el('section', { class: 'azar' }, volverHerramientas(), el('h2', {}, 'Juego al azar'));
  let estado = { ...leerEstado(params), q: '' };
  let bolsa = [];
  let ultimo = null;
  const zonaPanel = el('div');
  const contador = el('p', { class: 'contador', 'aria-live': 'polite' });
  const tarjeta = el('div', { class: 'azar__tarjeta', 'aria-live': 'polite' });
  const otro = el('button', { type: 'button', class: 'boton azar__boton' }, '🎲 Otro juego');

  const candidatos = () => filtrar(juegos, estado, sdas);
  const guardarUrl = () => {
    const qs = estadoAParams(estado).toString();
    history.replaceState(null, '', `#/herramientas/azar${qs ? `?${qs}` : ''}`);
  };

  // No repite hasta agotar los juegos que cumplen los filtros (ni repite el último al rellenar).
  const sacar = () => {
    const lista = candidatos();
    contador.textContent = lista.length === 1 ? 'Entre 1 juego' : `Entre ${lista.length} juegos`;
    if (!lista.length) {
      ultimo = null;
      otro.disabled = true;
      tarjeta.replaceChildren(el('p', { class: 'aviso' }, 'No hay juegos con estos filtros.'));
      return;
    }
    otro.disabled = false;
    const ids = new Set(lista.map(j => j.id));
    bolsa = bolsa.filter(id => ids.has(id));
    if (!bolsa.length) {
      bolsa = barajar(lista.map(j => j.id));
      if (bolsa.length > 1 && bolsa[bolsa.length - 1] === ultimo) bolsa.unshift(bolsa.pop());
    }
    const elegido = bolsa.pop();
    const j = lista.find(x => x.id === elegido);
    ultimo = j.id;
    const sda = sdas.find(s => s.id === j.sda_id);
    const reglas = (j.reglas || []).filter(Boolean);
    const qs = new URLSearchParams({ sesion: j.sesion == null ? 'sin' : String(j.sesion), juego: j.id });
    tarjeta.replaceChildren(
      el('h3', { class: 'azar__nombre' }, j.nombre || '(sin nombre)'),
      el('p', { class: 'azar__meta' }, [sda && sda.titulo, j.sesion != null ? `Sesión ${j.sesion}` : null, j.tipo].filter(Boolean).join(' · ')),
      reglas.length ? el('ul', {}, reglas.map(r => el('li', {}, r)))
        : (j.desarrollo ? el('p', { class: 'azar__desarrollo' }, j.desarrollo) : null),
      el('div', { class: 'azar__acciones' },
        el('a', { class: 'boton boton--secundario', href: `#/juego/${encodeURIComponent(j.id)}` }, 'Ver ficha'),
        sda ? el('a', { class: 'boton', href: `#/proyectar/${encodeURIComponent(sda.id)}?${qs}` }, '▶ Proyectar') : null),
    );
  };

  const pintarPanel = () => {
    const anterior = zonaPanel.querySelector('details');
    const panel = panelFiltros(datos, estado, nuevo => {
      const foco = document.activeElement && document.activeElement.id;
      estado = { ...nuevo, q: '' };
      bolsa = [];
      guardarUrl();
      pintarPanel();
      sacar();
      if (foco) document.getElementById(foco)?.focus();
    });
    if (anterior) panel.open = anterior.open;
    zonaPanel.replaceChildren(panel);
  };

  otro.addEventListener('click', sacar);
  pintarPanel();
  sacar();
  raiz.append(zonaPanel, el('div', { class: 'resumen' }, contador, otro), tarjeta);
  return raiz;
}
