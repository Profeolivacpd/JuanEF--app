// Alumnado: listas de clase (nombre, nivel motriz y género), faltas de hoy, registro de indumentaria,
// equipos mixtos y equilibrados y alumno/a al azar.
// Todo se guarda solo en este dispositivo (localStorage) y nunca se envía a ningún sitio.
import { el } from './dom.js';
import { notasDeAlumno, borrarNotasDeAlumno, renombrarAlumno, renombrarLista, borrarNotas } from './notas.js';

const CLAVE_LISTAS = 'eff.listasAlumnado';   // { "6ºA": [{nombre, nivel, genero}] }
const CLAVE_HOY = 'eff.alumnadoHoy';         // { fecha, faltas: { "6ºA": [nombres] } }
const CLAVE_INDUMENTARIA = 'eff.indumentaria'; // [{ fecha, lista, alumno }]
const SIN_LISTA = '';                        // lista en pantalla sin guardar

const NIVELES = [[1, 'Básico'], [2, 'Medio'], [3, 'Avanzado']];
const GENEROS = [['M', 'Masculino'], ['F', 'Femenino']];

const volverHerramientas = () => el('a', { class: 'volver', href: '#/herramientas' }, '← Herramientas');

// ---------- Almacenamiento ----------
const leerJSON = (clave, defecto) => {
  try { const v = JSON.parse(localStorage.getItem(clave)); return v ?? defecto; } catch { return defecto; }
};
const guardarJSON = (clave, v) => localStorage.setItem(clave, JSON.stringify(v));

const limpiarAlumno = a => ({
  nombre: String(a?.nombre ?? '').trim(),
  nivel: [1, 2, 3].includes(Number(a?.nivel)) ? Number(a.nivel) : null,
  genero: ['M', 'F'].includes(String(a?.genero ?? '').toUpperCase()) ? String(a.genero).toUpperCase() : null,
});

// «A1 2 F», «A1 F 2», «A1 3», «A1» → { nombre, nivel, genero }.
export function leerLinea(linea) {
  const partes = String(linea).trim().split(/\s+/);
  let nivel = null;
  let genero = null;
  for (let i = 0; i < 2 && partes.length > 1; i++) {
    const ult = partes[partes.length - 1];
    if (nivel === null && /^[123]$/.test(ult)) { nivel = Number(ult); partes.pop(); } else if (genero === null && /^[mfMF]$/.test(ult)) { genero = ult.toUpperCase(); partes.pop(); } else break;
  }
  return { nombre: partes.join(' '), nivel, genero };
}
export const leerAlumnado = texto => String(texto || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(leerLinea);

// Las listas antiguas eran texto («A1 3» por línea): se convierten sin perder nombre ni nivel.
export function leerListas() {
  const v = leerJSON(CLAVE_LISTAS, {});
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const listas = {};
  let migrada = false;
  for (const [n, contenido] of Object.entries(v)) {
    if (typeof contenido === 'string') { listas[n] = leerAlumnado(contenido); migrada = true; } else if (Array.isArray(contenido)) listas[n] = contenido.map(limpiarAlumno).filter(a => a.nombre);
  }
  if (migrada) guardarJSON(CLAVE_LISTAS, listas);
  return listas;
}
const guardarListas = listas => guardarJSON(CLAVE_LISTAS, listas);

export const hoyISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const mayuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
const fechaLarga = iso => mayuscula(new Date(`${iso}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
const fechaCorta = iso => mayuscula(new Date(`${iso}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }));

// Faltas: solo valen el día en que se marcan.
function leerHoy() {
  const v = leerJSON(CLAVE_HOY, null);
  return v && v.fecha === hoyISO() && v.faltas && typeof v.faltas === 'object' ? v : { fecha: hoyISO(), faltas: {} };
}
export const faltasDe = lista => new Set(leerHoy().faltas[lista] || []);
function marcarFalta(lista, nombre, falta) {
  const hoy = leerHoy();
  const s = new Set(hoy.faltas[lista] || []);
  if (falta) s.add(nombre); else s.delete(nombre);
  hoy.faltas[lista] = [...s];
  guardarJSON(CLAVE_HOY, hoy);
}

const leerIndumentaria = () => {
  const v = leerJSON(CLAVE_INDUMENTARIA, []);
  return Array.isArray(v) ? v.filter(r => r && r.fecha && r.alumno) : [];
};
const guardarIndumentaria = v => guardarJSON(CLAVE_INDUMENTARIA, v);

export function borrarDatosAlumnado() {
  [CLAVE_LISTAS, CLAVE_HOY, CLAVE_INDUMENTARIA].forEach(c => localStorage.removeItem(c));
  borrarNotas();
  memoria.filas = [];
  memoria.lista = SIN_LISTA;
  bolsasAzar.clear();
}

// ---------- Equipos ----------
const barajar = lista => {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Reparto voraz: cada alumno/a va al equipo permitido con menos de su género (si se equilibra por género)
// y menos suma de nivel (si se equilibra por nivel). Se reparte de nivel 3 a 1 y los tamaños quedan iguales ±1.
export function hacerEquipos(alumnos, numEquipos, { porNivel = true, porGenero = true } = {}) {
  const n = alumnos.length;
  const k = Math.max(1, Math.min(numEquipos, n || 1));
  const base = Math.floor(n / k);
  const extra = n % k;
  const ordenar = grupo => (porNivel
    ? [3, 2, 1].flatMap(v => barajar(grupo.filter(a => a.nivel === v))).concat(barajar(grupo.filter(a => !a.nivel)))
    : barajar(grupo));
  const grupos = porGenero
    ? [alumnos.filter(a => a.genero === 'M'), alumnos.filter(a => a.genero === 'F')].sort((x, y) => y.length - x.length)
      .concat([alumnos.filter(a => !a.genero)])
    : [alumnos];
  const equipos = Array.from({ length: k }, () => []);
  const suma = eq => eq.reduce((s, a) => s + (a.nivel || 2), 0);
  for (const a of grupos.flatMap(ordenar)) {
    const grandes = equipos.filter(eq => eq.length > base).length;
    const permitidos = equipos.filter(eq => eq.length < base || (eq.length === base && grandes < extra));
    const clave = eq => [
      porGenero && a.genero ? eq.filter(x => x.genero === a.genero).length : 0,
      porNivel ? suma(eq) : 0,
      eq.length,
    ];
    const menor = (x, y) => { const p = clave(x); const q = clave(y); for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return p[i] - q[i]; return 0; };
    const mejor = permitidos.reduce((m, eq) => (menor(eq, m) < 0 ? eq : m));
    const empatados = permitidos.filter(eq => menor(eq, mejor) === 0);
    empatados[Math.floor(Math.random() * empatados.length)].push(a);
  }
  return barajar(equipos);
}

// ---------- Estado en memoria (se mantiene al cambiar de pantalla) ----------
const memoria = { lista: SIN_LISTA, filas: null };
const bolsasAzar = new Map();

// Pastilla de nivel y género para listas y equipos.
const marcaNivel = n => (n ? el('span', { class: `marca-nivel marca-nivel--${n}`, title: `Nivel ${n}` }, String(n)) : null);
const marcaGenero = g => (g ? el('span', { class: `marca-genero marca-genero--${g}`, title: g === 'M' ? 'Masculino' : 'Femenino' }, g) : null);

function descargar(nombre, contenido, tipo) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = el('a', { href: url, download: nombre });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const nombreArchivo = t => t.replace(/[ºª]/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '') || 'lista';

// ---------- Vista: equipos, hoy y registro ----------
const PESTANAS = [['lista', 'Lista'], ['hoy', 'Hoy'], ['equipos', 'Equipos'], ['registro', 'Registro']];

export function vistaEquipos(params) {
  let listas = leerListas();
  if (memoria.filas === null || (memoria.lista && !listas[memoria.lista])) {
    memoria.lista = SIN_LISTA;
    memoria.filas = [];
  }
  const raiz = el('section', { class: 'equipos' }, volverHerramientas(), el('h2', {}, 'Equipos y asistencia'));
  const aviso = el('p', { class: 'nota-campo', 'aria-live': 'polite' });
  const alumnos = () => memoria.filas.map(limpiarAlumno).filter(a => a.nombre);
  const guardarSiProcede = () => {
    if (!memoria.lista) return;
    listas = { ...leerListas(), [memoria.lista]: alumnos() };
    guardarListas(listas);
  };

  // --- Cabecera: lista activa ---
  const selector = el('select', { id: 'al-lista' });
  const pintarSelector = () => {
    const nombres = Object.keys(listas).sort((a, b) => a.localeCompare(b, 'es'));
    selector.replaceChildren(el('option', { value: '' }, '— Lista nueva / sin guardar —'),
      ...nombres.map(n => el('option', { value: n }, n)));
    selector.value = memoria.lista;
  };
  selector.addEventListener('change', () => {
    memoria.lista = selector.value;
    memoria.filas = memoria.lista ? (listas[memoria.lista] || []).map(a => ({ ...a })) : [];
    nombreLista.value = memoria.lista;
    aviso.textContent = '';
    pintarTodo();
  });

  // --- Pestaña Lista ---
  const filas = el('ol', { class: 'alumnado' });
  const contador = el('p', { class: 'nota-campo' });
  const pintarContador = () => {
    const a = alumnos();
    const n = c => a.filter(x => x.nivel === c).length;
    contador.textContent = `${a.length} ${a.length === 1 ? 'alumno/a' : 'alumnos/as'} · nivel 1: ${n(1)} · nivel 2: ${n(2)} · nivel 3: ${n(3)} · M: ${a.filter(x => x.genero === 'M').length} · F: ${a.filter(x => x.genero === 'F').length}`;
  };
  const cambio = () => { guardarSiProcede(); pintarContador(); };

  const botonesOpcion = (fila, campo, opciones, etiqueta, clase) => {
    const grupo = el('div', { class: `opciones ${clase}`, role: 'group', 'aria-label': etiqueta });
    const pintar = () => grupo.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(fila[campo]) === b.dataset.v ? 'true' : 'false'));
    opciones.forEach(([v, texto]) => {
      const b = el('button', { type: 'button', class: `opcion opcion--${campo}-${v}`, 'data-v': String(v), 'aria-label': `${etiqueta}: ${texto}` }, String(v));
      b.addEventListener('click', () => {
        fila[campo] = String(fila[campo]) === String(v) ? null : v; // pulsar otra vez = sin indicar
        pintar();
        cambio();
      });
      grupo.append(b);
    });
    pintar();
    return grupo;
  };

  const pintarFilas = () => {
    if (!memoria.filas.length || memoria.filas[memoria.filas.length - 1].nombre) memoria.filas.push({ nombre: '', nivel: null, genero: null });
    filas.replaceChildren(...memoria.filas.map((fila, i) => {
      const ultima = i === memoria.filas.length - 1;
      const nombre = el('input', { type: 'text', id: `al-n-${i}`, class: 'alumnado__nombre', value: fila.nombre, autocomplete: 'off', spellcheck: 'false', placeholder: 'Nombre o iniciales', 'aria-label': `Alumno/a ${i + 1}` });
      nombre.addEventListener('input', () => {
        const antes = fila.nombre;
        fila.nombre = nombre.value;
        if (ultima && !antes && nombre.value.trim()) {
          // Al escribir en la última fila aparece otra vacía; se mantiene el foco donde estaba.
          memoria.filas.push({ nombre: '', nivel: null, genero: null });
          pintarFilas();
          const campo = document.getElementById(`al-n-${i}`);
          campo.focus();
          campo.setSelectionRange(campo.value.length, campo.value.length);
        }
        cambio();
      });
      // Si se cambia el nombre de alguien con notas, las notas pasan al nombre nuevo.
      let alEntrar = fila.nombre.trim();
      nombre.addEventListener('focus', () => { alEntrar = fila.nombre.trim(); });
      nombre.addEventListener('change', () => {
        if (memoria.lista) renombrarAlumno(memoria.lista, alEntrar, fila.nombre.trim());
        alEntrar = fila.nombre.trim();
      });
      nombre.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); document.getElementById(`al-n-${i + 1}`)?.focus(); }
      });
      const quitar = el('button', { type: 'button', class: 'alumnado__quitar', 'aria-label': `Quitar a ${fila.nombre || 'esta fila'}`, hidden: ultima }, '✕');
      const quitarYa = () => {
        if (memoria.lista) borrarNotasDeAlumno(memoria.lista, fila.nombre.trim());
        memoria.filas.splice(i, 1);
        pintarFilas();
        cambio();
      };
      const confirmarQuitar = el('div', { class: 'aviso aviso--error alumnado__confirmar', role: 'alertdialog', hidden: true });
      quitar.addEventListener('click', () => {
        const n = memoria.lista ? notasDeAlumno(memoria.lista, fila.nombre.trim()).length : 0;
        if (!n) { quitarYa(); return; }
        const si = el('button', { type: 'button', class: 'boton boton--peligro' }, 'Quitar y borrar sus notas');
        const no = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Cancelar');
        si.addEventListener('click', quitarYa);
        no.addEventListener('click', () => { confirmarQuitar.hidden = true; quitar.focus(); });
        confirmarQuitar.replaceChildren(el('p', {}, `${fila.nombre.trim()} tiene ${n} ${n === 1 ? 'nota' : 'notas'} en Evaluación. Si lo quitas de la lista, sus notas también se borran.`), si, no);
        confirmarQuitar.hidden = false;
        no.focus();
      });
      return el('li', {}, el('span', { class: 'alumnado__num' }, String(i + 1)), nombre, quitar,
        el('div', { class: 'alumnado__opciones' },
          botonesOpcion(fila, 'nivel', NIVELES, 'Nivel motriz', 'opciones--nivel'),
          botonesOpcion(fila, 'genero', GENEROS, 'Género', 'opciones--genero')),
        confirmarQuitar);
    }));
    pintarContador();
  };

  const leyenda = el('p', { class: 'leyenda-niveles' },
    ...NIVELES.flatMap(([n, t]) => [marcaNivel(n), ` ${t}  `]), el('span', {}, '· M / F: género (pulsa otra vez para dejarlo sin indicar)'));

  const pegar = el('textarea', { id: 'al-pegar', rows: '5', spellcheck: 'false', autocomplete: 'off', placeholder: 'Uno por línea: nombre, nivel y género\nA.B. 3 F\nC.D. 2 M\nE.F.' });
  const anadirPegados = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Añadir a la lista');
  anadirPegados.addEventListener('click', () => {
    const nuevos = leerAlumnado(pegar.value).filter(a => a.nombre);
    if (!nuevos.length) { aviso.textContent = 'No hay nombres para añadir.'; return; }
    memoria.filas = memoria.filas.filter(f => f.nombre.trim()).concat(nuevos);
    pegar.value = '';
    pintarFilas();
    cambio();
    aviso.textContent = `${nuevos.length} añadidos.`;
  });

  const nombreLista = el('input', { type: 'text', id: 'al-nombre', placeholder: '6ºA', autocomplete: 'off', value: memoria.lista });
  const guardar = el('button', { type: 'button', class: 'boton' }, 'Guardar lista');
  guardar.addEventListener('click', () => {
    const n = nombreLista.value.trim();
    if (!n) { aviso.textContent = 'Pon un nombre a la lista (por ejemplo, 6ºA).'; nombreLista.focus(); return; }
    if (!alumnos().length) { aviso.textContent = 'La lista está vacía.'; return; }
    listas = leerListas();
    if (memoria.lista && memoria.lista !== n) { // renombrar
      delete listas[memoria.lista];
      const hoy = leerHoy();
      if (hoy.faltas[memoria.lista]) { hoy.faltas[n] = hoy.faltas[memoria.lista]; delete hoy.faltas[memoria.lista]; guardarJSON(CLAVE_HOY, hoy); }
      renombrarLista(memoria.lista, n);
    }
    listas[n] = alumnos();
    guardarListas(listas);
    memoria.lista = n;
    pintarSelector();
    aviso.textContent = `Lista «${n}» guardada en este aparato. Los cambios se guardan solos.`;
  });

  const exportar = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Exportar lista');
  exportar.addEventListener('click', () => {
    const a = alumnos();
    if (!a.length) { aviso.textContent = 'La lista está vacía.'; return; }
    const nombre = memoria.lista || nombreLista.value.trim() || 'lista';
    descargar(`lista-${nombreArchivo(nombre)}.json`, JSON.stringify({ tipo: 'eff-lista-alumnado', nombre, alumnos: a }, null, 2), 'application/json');
    aviso.textContent = 'Lista exportada. Pásala al otro aparato e impórtala allí.';
  });
  const archivo = el('input', { type: 'file', id: 'al-importar', accept: '.json,application/json' });
  archivo.addEventListener('change', async () => {
    const f = archivo.files[0];
    archivo.value = '';
    if (!f) return;
    try {
      const v = JSON.parse(await f.text());
      const lista = Array.isArray(v?.alumnos) ? v.alumnos.map(limpiarAlumno).filter(a => a.nombre) : [];
      if (v?.tipo !== 'eff-lista-alumnado' || !lista.length) throw new Error();
      listas = leerListas();
      const base = String(v.nombre || 'Lista importada').trim() || 'Lista importada';
      let n = base;
      for (let i = 2; listas[n]; i++) n = `${base} (${i})`;
      listas[n] = lista;
      guardarListas(listas);
      memoria.lista = n;
      memoria.filas = lista.map(a => ({ ...a }));
      nombreLista.value = n;
      pintarTodo();
      aviso.textContent = `Lista «${n}» importada (${lista.length} alumnos/as).`;
    } catch {
      aviso.textContent = 'Ese archivo no es una lista exportada desde esta app.';
    }
  });

  const panelLista = el('div', {},
    el('p', { class: 'nota-campo' }, 'Escribe el nombre y marca su nivel motriz y su género. Al escribir aparece la fila del siguiente.'),
    leyenda, filas, contador,
    el('details', { class: 'pegar' }, el('summary', {}, 'Pegar varios nombres de golpe'),
      el('div', { class: 'campo' }, el('label', { for: 'al-pegar' }, 'Uno por línea: «Nombre nivel género», por ejemplo «A.B. 2 F»'), pegar), anadirPegados),
    el('div', { class: 'temp__fila' },
      el('div', { class: 'campo' }, el('label', { for: 'al-nombre' }, 'Nombre de la lista'), nombreLista),
      el('div', { class: 'campo campo--boton' }, guardar)),
    el('div', { class: 'botones-fila' }, exportar,
      el('label', { class: 'boton boton--secundario', for: 'al-importar' }, 'Importar lista'), archivo));
  archivo.classList.add('oculto-visual');

  // --- Pestaña Hoy ---
  const hoyLista = el('ul', { class: 'hoy' });
  const hoyResumen = el('p', { class: 'contador' });
  const pintarHoy = () => {
    const a = alumnos();
    const faltas = faltasDe(memoria.lista);
    const hoy = hoyISO();
    const sinRopa = new Set(leerIndumentaria().filter(r => r.fecha === hoy && (r.lista || '') === memoria.lista).map(r => r.alumno));
    hoyResumen.textContent = a.length ? `${a.length - a.filter(x => faltas.has(x.nombre)).length} presentes de ${a.length} · ${sinRopa.size} sin indumentaria` : 'Primero escribe la lista en la pestaña «Lista».';
    hoyLista.replaceChildren(...a.map(al => {
      const falta = faltas.has(al.nombre);
      const sin = sinRopa.has(al.nombre);
      const bFalta = el('button', { type: 'button', class: 'conmutador conmutador--falta', 'aria-pressed': falta ? 'true' : 'false' }, falta ? '✕ Falta' : 'Falta');
      bFalta.addEventListener('click', () => { marcarFalta(memoria.lista, al.nombre, !falta); pintarHoy(); });
      const bRopa = el('button', { type: 'button', class: 'conmutador conmutador--ropa', 'aria-pressed': sin ? 'true' : 'false' }, sin ? '👕 Sin indumentaria ✓' : '👕 Sin indumentaria');
      bRopa.addEventListener('click', () => {
        const reg = leerIndumentaria();
        guardarIndumentaria(sin
          ? reg.filter(r => !(r.fecha === hoy && (r.lista || '') === memoria.lista && r.alumno === al.nombre))
          : [...reg, { fecha: hoy, lista: memoria.lista, alumno: al.nombre }]);
        pintarHoy();
      });
      return el('li', { class: falta ? 'falta' : '' },
        el('span', { class: 'hoy__nombre' }, al.nombre, ' ', marcaNivel(al.nivel), marcaGenero(al.genero)),
        el('span', { class: 'hoy__botones' }, bFalta, bRopa));
    }));
  };
  const panelHoy = el('div', {},
    el('p', { class: 'hoy__fecha' }, fechaLarga(hoyISO())),
    el('p', { class: 'nota-campo' }, '«Falta» deja al alumno/a fuera de los equipos y del alumno al azar solo hoy. «Sin indumentaria» queda anotado con la fecha en el Registro.'),
    hoyResumen, hoyLista);

  // --- Pestaña Equipos ---
  const numEquipos = el('select', { id: 'eq-num' }, [2, 3, 4, 5, 6, 7, 8].map(n => el('option', { value: String(n), selected: n === 4 }, `${n} equipos`)));
  const porNivel = el('input', { type: 'checkbox', id: 'eq-nivel', checked: true });
  const porGenero = el('input', { type: 'checkbox', id: 'eq-genero', checked: true });
  const hacer = el('button', { type: 'button', class: 'boton' }, 'Hacer equipos');
  const resultado = el('div', { class: 'equipos__resultado', 'aria-live': 'polite' });
  const generar = () => {
    const faltas = faltasDe(memoria.lista);
    const presentes = alumnos().filter(a => !faltas.has(a.nombre));
    if (presentes.length < 2) {
      resultado.replaceChildren(el('p', { class: 'aviso' }, 'Hacen falta al menos 2 alumnos presentes.'));
      return;
    }
    const equipos = hacerEquipos(presentes, Number(numEquipos.value), { porNivel: porNivel.checked, porGenero: porGenero.checked });
    const repetir = el('button', { type: 'button', class: 'boton' }, '↺ Otros equipos');
    repetir.addEventListener('click', generar);
    resultado.replaceChildren(
      el('h3', {}, `${equipos.length} equipos · ${presentes.length} alumnos/as${alumnos().length > presentes.length ? ` (faltan ${alumnos().length - presentes.length})` : ''}`),
      el('div', { class: 'equipos__grid' }, equipos.map((eq, i) => {
        const conNivel = eq.filter(a => a.nivel);
        const media = conNivel.length ? (conNivel.reduce((s, a) => s + a.nivel, 0) / conNivel.length).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : null;
        return el('section', { class: 'equipo' },
          el('h4', {}, `Equipo ${i + 1}`),
          el('p', { class: 'equipo__datos' }, [`${eq.length}`, `${eq.filter(a => a.genero === 'M').length} M`, `${eq.filter(a => a.genero === 'F').length} F`,
            media ? `nivel medio ${media}` : null].filter(Boolean).join(' · ')),
          el('ul', {}, eq.map(a => el('li', {}, a.nombre, ' ', marcaNivel(a.nivel), marcaGenero(a.genero)))));
      })),
      repetir);
  };
  hacer.addEventListener('click', generar);
  const panelEquipos = el('div', {},
    el('p', { class: 'nota-campo' }, 'Se usan los presentes de hoy de la lista elegida.'),
    el('div', { class: 'campo' }, el('label', { for: 'eq-num' }, 'Número de equipos'), numEquipos),
    el('div', { class: 'campo campo--check' }, porNivel, el('label', { for: 'eq-nivel' }, 'Equilibrar por nivel motriz')),
    el('div', { class: 'campo campo--check' }, porGenero, el('label', { for: 'eq-genero' }, 'Equilibrar por género (equipos mixtos)')),
    hacer, resultado);

  // --- Pestaña Registro ---
  const registro = el('div');
  const pintarRegistro = () => {
    const reg = leerIndumentaria();
    if (!reg.length) { registro.replaceChildren(el('p', { class: 'aviso' }, 'Todavía no hay nadie apuntado sin indumentaria.')); return; }
    const etiquetaLista = l => l || 'Sin guardar';
    const recuento = new Map();
    reg.forEach(r => { const k = `${r.alumno}\u0000${r.lista || ''}`; recuento.set(k, (recuento.get(k) || 0) + 1); });
    const fechas = [...new Set(reg.map(r => r.fecha))].sort().reverse();
    const csv = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Exportar CSV');
    csv.addEventListener('click', () => {
      const celda = v => (/[";\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
      const lineas = [['fecha', 'lista', 'alumno'], ...[...reg].sort((a, b) => a.fecha.localeCompare(b.fecha)).map(r => [r.fecha, r.lista || '', r.alumno])];
      descargar(`indumentaria-${hoyISO()}.csv`, `\uFEFF${lineas.map(l => l.map(c => celda(String(c))).join(';')).join('\r\n')}\r\n`, 'text/csv;charset=utf-8');
    });
    registro.replaceChildren(
      el('div', { class: 'resumen' }, el('p', { class: 'contador' }, `${reg.length} ${reg.length === 1 ? 'anotación' : 'anotaciones'}`), csv),
      el('h3', {}, 'Veces sin indumentaria'),
      el('ul', { class: 'recuento' }, [...recuento].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')).map(([k, n]) => {
        const [alumno, lista] = k.split('\u0000');
        return el('li', {}, el('span', {}, alumno, el('small', {}, ` · ${etiquetaLista(lista)}`)), el('strong', {}, String(n)));
      })),
      el('h3', {}, 'Por fecha'),
      ...fechas.map(f => el('section', { class: 'registro__dia' },
        el('h4', {}, fechaCorta(f)),
        el('ul', {}, reg.map((r, i) => [r, i]).filter(([r]) => r.fecha === f).map(([r, i]) => {
          const quitar = el('button', { type: 'button', class: 'alumnado__quitar', 'aria-label': `Borrar la anotación de ${r.alumno} del ${f}` }, '✕');
          quitar.addEventListener('click', () => {
            const todo = leerIndumentaria();
            todo.splice(i, 1);
            guardarIndumentaria(todo);
            pintarRegistro();
            pintarHoy();
          });
          return el('li', {}, el('span', {}, r.alumno, el('small', {}, ` · ${etiquetaLista(r.lista)}`)), quitar);
        })))));
  };
  const panelRegistro = el('div', {}, el('p', { class: 'nota-campo' }, 'Alumnado anotado sin indumentaria, de todas las listas.'), registro);

  // --- Pestañas ---
  const paneles = [panelLista, panelHoy, panelEquipos, panelRegistro];
  const tablist = el('div', { class: 'pestanas', role: 'tablist', 'aria-label': 'Alumnado' });
  const tabs = PESTANAS.map(([clave, nombre], i) => {
    const t = el('button', { type: 'button', role: 'tab', id: `tab-al-${clave}`, 'aria-controls': `panel-al-${clave}`, class: 'pestana' }, nombre);
    paneles[i].setAttribute('role', 'tabpanel');
    paneles[i].id = `panel-al-${clave}`;
    paneles[i].setAttribute('aria-labelledby', t.id);
    paneles[i].classList.add('panel');
    t.addEventListener('click', () => seleccionar(i, false));
    t.addEventListener('keydown', e => {
      const n = PESTANAS.length;
      const d = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
      if (d === undefined) return;
      e.preventDefault();
      seleccionar(d, true);
    });
    tablist.append(t);
    return t;
  });
  const seleccionar = (i, foco) => {
    tabs.forEach((t, k) => {
      t.setAttribute('aria-selected', k === i ? 'true' : 'false');
      t.tabIndex = k === i ? 0 : -1;
      paneles[k].hidden = k !== i;
    });
    if (PESTANAS[i][0] === 'hoy') pintarHoy();
    if (PESTANAS[i][0] === 'registro') pintarRegistro();
    if (foco) tabs[i].focus();
    history.replaceState(null, '', `#/herramientas/equipos${i ? `?pestana=${PESTANAS[i][0]}` : ''}`);
  };

  // --- Borrar datos del alumnado ---
  const borrar = el('button', { type: 'button', class: 'boton boton--peligro' }, 'Borrar datos del alumnado');
  const confirmar = el('div', { class: 'aviso aviso--error', hidden: true, role: 'alertdialog', 'aria-labelledby': 'al-conf-t' });
  const si = el('button', { type: 'button', class: 'boton boton--peligro' }, 'Sí, borrar todo');
  const no = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Cancelar');
  confirmar.append(el('p', { id: 'al-conf-t' }, 'Se borrarán de este aparato todas las listas, las faltas de hoy, el registro de indumentaria y las notas de Evaluación. No se puede deshacer.'), si, no);
  borrar.addEventListener('click', () => { confirmar.hidden = false; no.focus(); });
  no.addEventListener('click', () => { confirmar.hidden = true; borrar.focus(); });
  si.addEventListener('click', () => {
    borrarDatosAlumnado();
    listas = {};
    nombreLista.value = '';
    resultado.replaceChildren();
    confirmar.hidden = true;
    pintarTodo();
    aviso.textContent = 'Datos del alumnado borrados.';
    borrar.focus();
  });

  function pintarTodo() {
    pintarSelector();
    pintarFilas();
    pintarHoy();
    pintarRegistro();
    resultado.replaceChildren();
  }

  pintarTodo();
  raiz.append(
    el('div', { class: 'campo' }, el('label', { for: 'al-lista' }, 'Lista de clase'), selector),
    aviso, tablist, ...paneles,
    el('div', { class: 'zona-borrar' },
      el('p', { class: 'nota-campo' }, 'Recomendado: usa iniciales. Estos datos solo se guardan en este aparato.'),
      borrar, confirmar));
  const inicial = Math.max(0, PESTANAS.findIndex(([c]) => c === (params && params.get('pestana'))));
  seleccionar(inicial, false);
  return raiz;
}

// ---------- Vista: alumno/a al azar ----------
export function vistaAlumnoAzar() {
  const raiz = el('section', { class: 'alumno-azar' }, volverHerramientas(), el('h2', {}, 'Alumno/a al azar'));
  const listas = leerListas();
  const nombres = Object.keys(listas).sort((a, b) => a.localeCompare(b, 'es'));
  if (!nombres.length) {
    raiz.append(el('p', { class: 'aviso' }, 'Primero guarda una lista de clase en ', el('a', { href: '#/herramientas/equipos' }, 'Equipos y asistencia'), '.'));
    return raiz;
  }
  const selector = el('select', { id: 'az-lista' }, nombres.map(n => el('option', { value: n }, n)));
  if (memoria.lista && listas[memoria.lista]) selector.value = memoria.lista;
  const nombre = el('p', { class: 'alumno-azar__nombre', 'aria-live': 'polite' }, '¿Quién será?');
  const quedan = el('p', { class: 'contador' });
  const elegir = el('button', { type: 'button', class: 'boton alumno-azar__boton' }, '🎲 Elegir');
  const reiniciar = el('button', { type: 'button', class: 'boton boton--secundario' }, '↺ Reiniciar');

  const presentes = () => {
    const faltas = faltasDe(selector.value);
    return (listas[selector.value] || []).map(a => a.nombre).filter(n => n && !faltas.has(n));
  };
  // Se apunta quién ha salido ya; quedan los presentes que no han salido (si llega alguien, entra en la vuelta).
  const salidos = () => bolsasAzar.get(selector.value) || new Set();
  const bolsa = () => presentes().filter(n => !salidos().has(n));
  const pintarQuedan = () => {
    const total = presentes().length;
    quedan.textContent = total ? `Quedan ${bolsa().length} de ${total} presentes` : 'No hay nadie presente en esta lista.';
  };
  elegir.addEventListener('click', () => {
    let b = bolsa();
    if (!presentes().length) { nombre.textContent = '—'; pintarQuedan(); return; }
    if (!b.length) { b = presentes(); bolsasAzar.set(selector.value, new Set()); } // nueva vuelta
    const ultimo = nombre.textContent;
    const opciones = b.length > 1 ? b.filter(x => x !== ultimo) : b; // sin repetir el último seguido
    const elegido = opciones[Math.floor(Math.random() * opciones.length)];
    nombre.textContent = elegido;
    bolsasAzar.set(selector.value, new Set([...salidos(), elegido]));
    pintarQuedan();
  });
  reiniciar.addEventListener('click', () => {
    bolsasAzar.delete(selector.value);
    nombre.textContent = '¿Quién será?';
    pintarQuedan();
  });
  selector.addEventListener('change', () => { nombre.textContent = '¿Quién será?'; pintarQuedan(); });
  pintarQuedan();
  raiz.append(
    el('div', { class: 'campo' }, el('label', { for: 'az-lista' }, 'Lista'), selector),
    el('p', { class: 'nota-campo' }, 'No repite hasta que hayan salido todos. Quien falta hoy no sale.'),
    nombre, quedan,
    el('div', { class: 'botones-fila' }, elegir, reiniciar));
  return raiz;
}
