// PIN para Evaluación. Solo evita que alguien vea las notas al coger el móvil: no cifra los datos.
// Se guarda solo un hash SHA-256 con sal aleatoria (eff.pin), nunca el PIN.
// El desbloqueo dura hasta cerrar la app o 10 minutos sin tocar nada en Evaluación.
import { el } from './dom.js';
import { borrarNotas } from './notas.js';

const CLAVE_PIN = 'eff.pin';          // { sal, hash }
const CLAVE_BLOQUEO = 'eff.pinBloqueo'; // { fallos, hasta } tras 5 intentos fallidos, 30 s de espera
const AHORA_NO = 'eff.pinAhoraNo';    // sessionStorage: «Ahora no» hasta cerrar la app
const MINUTOS = 10;
const AVISO = 'Esto evita que alguien vea las notas al coger tu móvil. No cifra los datos.';

let desbloqueado = false;
let ultimaActividad = 0;

const leerJSON = (clave, def) => { try { return JSON.parse(localStorage.getItem(clave)) ?? def; } catch { return def; } };
export const hayPin = () => { const p = leerJSON(CLAVE_PIN, null); return Boolean(p && p.sal && p.hash); };
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const resumen = async (sal, pin) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${sal}:${pin}`)));

async function guardarPin(pin) {
  const sal = hex(crypto.getRandomValues(new Uint8Array(16)));
  localStorage.setItem(CLAVE_PIN, JSON.stringify({ sal, hash: await resumen(sal, pin) }));
  localStorage.removeItem(CLAVE_BLOQUEO);
}
async function comprobarPin(pin) {
  const p = leerJSON(CLAVE_PIN, null);
  return Boolean(p && p.sal && p.hash && (await resumen(p.sal, pin)) === p.hash);
}
function quitarPin() {
  localStorage.removeItem(CLAVE_PIN);
  localStorage.removeItem(CLAVE_BLOQUEO);
}

export const estaDesbloqueado = () => !hayPin() || (desbloqueado && Date.now() - ultimaActividad < MINUTOS * 60000);
export const marcarActividad = () => { if (desbloqueado) ultimaActividad = Date.now(); };
const desbloquear = () => { desbloqueado = true; ultimaActividad = Date.now(); };
export const bloquear = () => { desbloqueado = false; };

// ---- Teclado numérico ----
// alTerminar(pin) devuelve true si acepta el PIN, o un texto de error.
function teclado({ titulo, explicacion, alTerminar, extra = [] }) {
  let pin = '';
  const puntos = el('p', { class: 'pin__puntos', 'aria-live': 'polite' });
  const error = el('p', { class: 'pin__error', role: 'alert' });
  const ok = el('button', { type: 'button', class: 'pin__tecla pin__tecla--ok', 'aria-label': 'Aceptar' }, 'OK');
  const pintar = () => {
    puntos.textContent = pin ? '●'.repeat(pin.length) : '—';
    puntos.setAttribute('aria-label', pin ? `${pin.length} ${pin.length === 1 ? 'cifra' : 'cifras'}` : 'Sin cifras');
    ok.disabled = pin.length < 4;
  };
  const pulsar = d => { if (pin.length < 6) { pin += d; error.textContent = ''; pintar(); } };
  const borrar = () => { pin = pin.slice(0, -1); pintar(); };
  const aceptar = async () => {
    if (pin.length < 4) return;
    const r = await alTerminar(pin);
    if (r !== true) { error.textContent = r || 'PIN incorrecto.'; pin = ''; pintar(); }
  };
  const tecla = (txt, accion, etiqueta) => {
    const b = el('button', { type: 'button', class: 'pin__tecla', 'aria-label': etiqueta || txt }, txt);
    b.addEventListener('click', accion);
    return b;
  };
  ok.addEventListener('click', aceptar);
  const rejilla = el('div', { class: 'pin__teclado' },
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => tecla(String(n), () => pulsar(String(n)))),
    tecla('⌫', borrar, 'Borrar la última cifra'), tecla('0', () => pulsar('0')), ok);
  const caja = el('div', { class: 'pin', tabindex: '-1' },
    el('h3', {}, titulo), explicacion ? el('p', {}, explicacion) : null,
    puntos, error, rejilla, el('p', { class: 'nota-campo' }, AVISO), ...extra);
  caja.addEventListener('keydown', e => {
    if (/^\d$/.test(e.key)) { e.preventDefault(); pulsar(e.key); }
    else if (e.key === 'Backspace') { e.preventDefault(); borrar(); }
    else if (e.key === 'Enter') { e.preventDefault(); aceptar(); }
  });
  pintar();
  setTimeout(() => caja.focus(), 0);
  return caja;
}

// Pide un PIN nuevo dos veces. alGuardar() se llama al terminar.
function crearPin(alGuardar, cancelar) {
  const zona = el('div');
  const paso1 = () => zona.replaceChildren(teclado({
    titulo: 'Crear PIN', explicacion: 'Escribe un PIN de 4 a 6 cifras.',
    alTerminar: pin => { paso2(pin); return true; }, extra: cancelar ? [cancelar] : [],
  }));
  const paso2 = primero => zona.replaceChildren(teclado({
    titulo: 'Repite el PIN', explicacion: 'Escríbelo otra vez para confirmarlo.',
    alTerminar: async pin => {
      if (pin !== primero) { setTimeout(() => { paso1(); zona.querySelector('.pin__error').textContent = 'Los dos PIN no coinciden. Empieza de nuevo.'; }, 0); return true; }
      await guardarPin(pin);
      desbloquear();
      alGuardar();
      return true;
    }, extra: cancelar ? [cancelar] : [],
  }));
  paso1();
  return zona;
}

function olvidado(volver) {
  const campo = el('input', { type: 'text', id: 'pin-borrar', autocomplete: 'off', autocapitalize: 'characters' });
  const error = el('p', { class: 'pin__error', role: 'alert' });
  const si = el('button', { type: 'button', class: 'boton boton--peligro' }, 'Borrar notas y PIN');
  const no = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Cancelar');
  si.addEventListener('click', () => {
    if (campo.value.trim().toUpperCase() !== 'BORRAR') { error.textContent = 'Escribe BORRAR para confirmar.'; campo.focus(); return; }
    borrarNotas();
    quitarPin();
    bloquear();
    volver();
  });
  no.addEventListener('click', volver);
  return el('div', { class: 'pin' },
    el('h3', {}, 'He olvidado el PIN'),
    el('p', {}, 'El PIN no se puede recuperar. La única salida es borrar todas las notas de Evaluación y el PIN. Las listas de clase, los favoritos, las valoraciones y los juegos no se tocan.'),
    el('p', {}, 'Si tienes una copia de seguridad, después podrás importarla (pedirá crear un PIN nuevo o seguir sin él).'),
    el('div', { class: 'campo' }, el('label', { for: 'pin-borrar' }, 'Escribe BORRAR para confirmar'), campo),
    error, el('div', { class: 'botones-fila' }, si, no));
}

// Envuelve una vista de Evaluación: pide el PIN si lo hay y ofrece crearlo si no.
export function conPin(construir) {
  const zona = el('div', { class: 'eval__zona' });
  const mostrarVista = () => {
    const vista = construir(() => inicio());
    zona.replaceChildren(vista);
    vigilar();
  };
  let reloj = null;
  const vigilar = () => {
    clearInterval(reloj);
    if (!hayPin()) return;
    reloj = setInterval(() => {
      if (!document.body.contains(zona)) { clearInterval(reloj); return; }
      if (!estaDesbloqueado()) { clearInterval(reloj); document.querySelector('dialog[open]')?.close(); pantallaBloqueo(); }
    }, 10000);
  };
  ['pointerdown', 'keydown', 'input'].forEach(t => zona.addEventListener(t, marcarActividad, { capture: true }));

  const pantallaBloqueo = () => {
    const ayuda = el('button', { type: 'button', class: 'boton boton--secundario' }, 'He olvidado el PIN');
    ayuda.addEventListener('click', () => zona.replaceChildren(el('h2', {}, 'Evaluación'), olvidado(inicio)));
    zona.replaceChildren(el('h2', {}, 'Evaluación'), teclado({
      titulo: 'Escribe tu PIN', explicacion: 'Las notas están protegidas con PIN.',
      alTerminar: async pin => {
        const b = leerJSON(CLAVE_BLOQUEO, { fallos: 0, hasta: 0 });
        if (b.hasta > Date.now()) return `Demasiados intentos. Espera ${Math.ceil((b.hasta - Date.now()) / 1000)} s.`;
        if (await comprobarPin(pin)) { localStorage.removeItem(CLAVE_BLOQUEO); desbloquear(); mostrarVista(); return true; }
        const fallos = (b.fallos || 0) + 1;
        if (fallos >= 5) { localStorage.setItem(CLAVE_BLOQUEO, JSON.stringify({ fallos: 0, hasta: Date.now() + 30000 })); return 'PIN incorrecto. Has fallado 5 veces: espera 30 s.'; }
        localStorage.setItem(CLAVE_BLOQUEO, JSON.stringify({ fallos, hasta: 0 }));
        return `PIN incorrecto. ${5 - fallos === 1 ? 'Te queda 1 intento' : `Te quedan ${5 - fallos} intentos`}.`;
      }, extra: [ayuda],
    }));
  };

  const ofrecer = () => {
    const ahoraNo = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Ahora no');
    ahoraNo.addEventListener('click', () => { sessionStorage.setItem(AHORA_NO, '1'); mostrarVista(); });
    zona.replaceChildren(el('h2', {}, 'Evaluación'),
      el('div', { class: 'aviso' }, el('p', {}, '¿Quieres proteger las notas con un PIN? Lo pedirá al entrar en Evaluación. Puedes crearlo más tarde.'), ahoraNo),
      crearPin(mostrarVista));
  };

  const inicio = () => {
    if (!hayPin()) { if (sessionStorage.getItem(AHORA_NO)) mostrarVista(); else ofrecer(); }
    else if (estaDesbloqueado()) mostrarVista();
    else pantallaBloqueo();
  };
  inicio();
  return zona;
}

// Botones «Bloquear», «Crear/Cambiar PIN» y «Quitar PIN» para la vista de Evaluación.
export function gestionPin(repintar) {
  const zona = el('div', { class: 'pin__gestion' });
  const pintar = () => {
    const panel = el('div', { class: 'aviso pin__panel' });
    const cerrar = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Cancelar');
    cerrar.addEventListener('click', pintar);
    const pedirActual = (titulo, despues) => panel.replaceChildren(teclado({
      titulo, explicacion: 'Primero escribe el PIN actual.',
      alTerminar: async pin => { if (!(await comprobarPin(pin))) return 'PIN incorrecto.'; despues(); return true; }, extra: [cerrar],
    }));
    if (!hayPin()) {
      const crear = el('button', { type: 'button', class: 'boton boton--secundario' }, '🔒 Crear PIN');
      crear.addEventListener('click', () => { panel.replaceChildren(crearPin(() => { sessionStorage.removeItem(AHORA_NO); repintar(); }, cerrar)); zona.replaceChildren(panel); });
      zona.replaceChildren(el('div', { class: 'botones-fila' }, crear));
      return;
    }
    const bloq = el('button', { type: 'button', class: 'boton' }, '🔒 Bloquear');
    bloq.addEventListener('click', () => { bloquear(); repintar(); });
    const cambiar = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Cambiar PIN');
    cambiar.addEventListener('click', () => {
      pedirActual('Cambiar PIN', () => setTimeout(() => panel.replaceChildren(crearPin(pintar, cerrar)), 0));
      zona.replaceChildren(panel);
    });
    const quitar = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Quitar PIN');
    quitar.addEventListener('click', () => {
      pedirActual('Quitar PIN', () => { quitarPin(); sessionStorage.setItem(AHORA_NO, '1'); setTimeout(pintar, 0); });
      zona.replaceChildren(panel);
    });
    zona.replaceChildren(el('div', { class: 'botones-fila' }, bloq, cambiar, quitar));
  };
  pintar();
  return zona;
}
