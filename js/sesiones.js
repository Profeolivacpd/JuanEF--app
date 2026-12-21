// Generador de sesiones: motivación (5 min, sin juegos), activación, aplicación y conclusión.
// Tiempos orientativos: 6 min por juego y 15 por deporte alternativo. La sesión en curso se guarda en este dispositivo.
import { el } from './dom.js';
import { normalizar, GRUPOS_MATERIAL } from './filtros.js';
import { icono, ICONO_FASE } from './iconos.js';

const CLAVE = 'eff.sesionActual';
const MIN_MOTIVACION = 5;
const FASES_JUEGOS = [['activacion', 'Activación'], ['aplicacion', 'Aplicación'], ['conclusion', 'Conclusión']];
const DURACIONES = [45, 50, 55, 60];

export const minutosJuego = j => (j && j.tipo === 'deporte alternativo' ? 15 : 6);
const urlSegura = u => /^https?:\/\//i.test(u || '');
const texto = v => (v === null || v === undefined ? '' : String(v).trim());
const lista = v => (Array.isArray(v) ? v.map(texto).filter(Boolean) : []);

const barajar = a => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [b[i], b[k]] = [b[k], b[i]];
  }
  return b;
};

// Coincidencia con el objetivo: 2 si está en las etiquetas (campo opcional), 1 si está en el texto, 0 si no.
function puntuacion(j, objetivo) {
  const palabras = normalizar(objetivo).split(/\s+/).filter(Boolean);
  if (!palabras.length) return 0;
  const res = palabras.map(w => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  const cumple = t => res.every(re => re.test(normalizar(t)));
  if (cumple(lista(j.etiquetas).join(' '))) return 2;
  if (cumple([j.nombre, j.desarrollo, ...lista(j.reglas), ...lista(j.material)].join(' '))) return 1;
  return 0;
}

// Ordena: primero los que coinciden con el objetivo (etiquetas antes que texto), al azar dentro de cada grupo.
const ordenarPorObjetivo = (juegos, objetivo) =>
  [2, 1, 0].flatMap(p => barajar(juegos.filter(j => puntuacion(j, objetivo) === p)));

const juegosDe = (datos, sdaId) => datos.juegos.filter(j => !sdaId || j.sda_id === sdaId);

export function generarSesion(datos, { duracion, sda, objetivo }) {
  const pool = juegosDe(datos, sda);
  const usados = new Set();
  const fases = { activacion: [], aplicacion: [], conclusion: [] };

  const conclusion = ordenarPorObjetivo(pool.filter(j => j.fase === 'conclusion'), objetivo)[0];
  if (conclusion) { fases.conclusion.push(conclusion.id); usados.add(conclusion.id); }

  const resto = duracion - MIN_MOTIVACION - (conclusion ? minutosJuego(conclusion) : 0);
  const presupuesto = { activacion: Math.round(resto * 0.4) };
  presupuesto.aplicacion = resto - presupuesto.activacion;

  for (const fase of ['activacion', 'aplicacion']) {
    let total = 0;
    for (const j of ordenarPorObjetivo(pool.filter(x => x.fase === fase && !usados.has(x.id)), objetivo)) {
      if (total >= presupuesto[fase]) break;
      const m = minutosJuego(j);
      if (total + m > presupuesto[fase] + 3) continue; // no pasarse más de 3 min
      fases[fase].push(j.id);
      usados.add(j.id);
      total += m;
    }
  }

  let aviso = '';
  const obj = texto(objetivo);
  if (obj) {
    const elegidos = [...usados].map(id => datos.juegos.find(j => j.id === id));
    const coinciden = elegidos.filter(j => puntuacion(j, obj) > 0).length;
    if (coinciden === 0) aviso = `Ningún juego contiene «${obj}»; se han elegido otros.`;
    else if (coinciden < elegidos.length) {
      aviso = `Solo ${coinciden === 1 ? '1 juego contiene' : `${coinciden} juegos contienen`} «${obj}»; el resto se ha completado con otros.`;
    }
  }

  return {
    duracion, sda: sda || '', objetivo: obj, fecha: new Date().toISOString().slice(0, 10), aviso, fases,
    notas: { motivacion: '', activacion: '', aplicacion: '', conclusion: '' },
  };
}

function leerSesion(datos) {
  try {
    const s = JSON.parse(localStorage.getItem(CLAVE) || 'null');
    if (!s || typeof s !== 'object' || !s.fases) return null;
    const existe = id => datos.juegos.some(j => j.id === id);
    for (const [f] of FASES_JUEGOS) s.fases[f] = (Array.isArray(s.fases[f]) ? s.fases[f] : []).filter(existe);
    s.notas = { motivacion: '', activacion: '', aplicacion: '', conclusion: '', ...(s.notas || {}) };
    return s;
  } catch { return null; }
}
const guardarSesion = s => localStorage.setItem(CLAVE, JSON.stringify(s));

// «Material de la sesión» agrupado como en el buscador: «Aros (tres aros, aros (aprox. 12))».
// Lo que no encaja en ningún grupo va tal cual.
export function materialAgrupado(materiales) {
  const grupos = new Map();
  const sueltos = [];
  for (const m of materiales) {
    const n = normalizar(m);
    const de = GRUPOS_MATERIAL.filter(([, , re]) => re.test(n));
    if (!de.length) { sueltos.push(m); continue; }
    for (const [clave, nombre, re] of de) {
      if (!grupos.has(clave)) grupos.set(clave, { nombre, variantes: [] });
      // La palabra sola («aros», «cono») no se repite como variante.
      if (!re.test(n) || n.replace(re, '').trim()) grupos.get(clave).variantes.push(m);
    }
  }
  const lineas = GRUPOS_MATERIAL.filter(([c]) => grupos.has(c)).map(([c]) => {
    const g = grupos.get(c);
    return g.variantes.length ? `${g.nombre} (${g.variantes.join(', ')})` : g.nombre;
  });
  return [...lineas, ...sueltos];
}

const fechaES = iso => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
};

// ---------- Vista ----------
export function vistaSesion(datos) {
  const raiz = el('section', { class: 'sesion' });
  let sesion = leerSesion(datos);
  const juego = id => datos.juegos.find(j => j.id === id);
  const sdaDe = id => datos.sdas.find(s => s.id === id);
  const minutosFase = f => (f === 'motivacion' ? MIN_MOTIVACION : sesion.fases[f].reduce((t, id) => t + minutosJuego(juego(id)), 0));
  const enSesion = () => new Set(FASES_JUEGOS.flatMap(([f]) => sesion.fases[f]));
  const poolFase = f => juegosDe(datos, sesion.sda).filter(j => j.fase === f);
  const guardarYPintar = () => { guardarSesion(sesion); pintar(); };

  // --- Formulario ---
  function formulario() {
    const dur = el('select', { id: 's-duracion' }, DURACIONES.map(d =>
      el('option', { value: String(d), selected: d === (sesion ? sesion.duracion : 60) }, `${d} min`)));
    const sda = el('select', { id: 's-sda' }, el('option', { value: '' }, 'Todas'),
      datos.sdas.map(s => el('option', { value: s.id, selected: sesion && sesion.sda === s.id }, s.titulo)));
    const obj = el('input', { type: 'text', id: 's-objetivo', value: sesion ? sesion.objetivo : '', autocomplete: 'off', placeholder: 'Por ejemplo: equilibrio' });
    const generar = el('button', { type: 'submit', class: 'boton' }, sesion ? 'Generar otra' : 'Generar');
    const f = el('form', { class: 'sesion__form no-imprimir' },
      el('div', { class: 'temp__fila temp__fila--3' },
        el('div', { class: 'campo' }, el('label', { for: 's-duracion' }, 'Duración'), dur),
        el('div', { class: 'campo' }, el('label', { for: 's-sda' }, 'SDA'), sda),
        el('div', { class: 'campo' }, el('label', { for: 's-objetivo' }, 'Objetivo (opcional)'), obj)),
      generar);
    f.addEventListener('submit', e => {
      e.preventDefault();
      sesion = generarSesion(datos, { duracion: Number(dur.value), sda: sda.value, objetivo: obj.value });
      guardarYPintar();
      raiz.querySelector('.sesion__resumen')?.focus();
    });
    return f;
  }

  // --- Una fila de juego ---
  function filaJuego(fase, id, i) {
    const j = juego(id);
    const ids = sesion.fases[fase];
    const boton = (txt, etiqueta, accion, desactivado = false) => {
      const b = el('button', { type: 'button', class: 'mini', 'aria-label': `${etiqueta}: ${j.nombre}`, disabled: desactivado }, txt);
      b.addEventListener('click', accion);
      return b;
    };
    return el('li', { class: 'sesion__juego' },
      el('div', { class: 'sesion__juego-info' },
        el('a', { href: `#/juego/${encodeURIComponent(j.id)}` }, j.nombre || '(sin nombre)'),
        el('span', { class: 'sesion__min' }, `${minutosJuego(j)} min${j.tipo === 'deporte alternativo' ? ' · deporte alternativo' : ''}`)),
      el('div', { class: 'sesion__acciones no-imprimir' },
        boton('↑', 'Subir', () => { [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; guardarYPintar(); }, i === 0),
        boton('↓', 'Bajar', () => { [ids[i + 1], ids[i]] = [ids[i], ids[i + 1]]; guardarYPintar(); }, i === ids.length - 1),
        boton('Cambiar', 'Cambiar', () => {
          const usados = enSesion();
          const otros = poolFase(fase).filter(x => !usados.has(x.id));
          if (!otros.length) { mensaje(`No quedan más juegos de ${nombreFase(fase)} para cambiar.`); return; }
          ids[i] = otros[Math.floor(Math.random() * otros.length)].id;
          guardarYPintar();
        }),
        boton('Quitar', 'Quitar', () => { ids.splice(i, 1); guardarYPintar(); })));
  }

  const nombreFase = f => (f === 'motivacion' ? 'Motivación' : Object.fromEntries(FASES_JUEGOS)[f]);
  const avisoZona = el('p', { class: 'nota-campo', 'aria-live': 'polite' });
  const mensaje = t => { avisoZona.textContent = t; };

  // --- «Añadir juego»: buscador por nombre entre los juegos de esa fase ---
  function anadir(fase) {
    const buscar = el('input', { type: 'search', id: `s-add-${fase}`, autocomplete: 'off', placeholder: 'Nombre del juego' });
    const res = el('ul', { class: 'sesion__resultados' });
    const pintarRes = () => {
      const usados = enSesion();
      const q = normalizar(buscar.value);
      const cand = poolFase(fase).filter(j => !usados.has(j.id) && (!q || normalizar(j.nombre).includes(q)))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).slice(0, 8);
      res.replaceChildren(...(cand.length ? cand.map(j => {
        const b = el('button', { type: 'button', class: 'sesion__opcion' }, `${j.nombre} · ${minutosJuego(j)} min`);
        b.addEventListener('click', () => { sesion.fases[fase].push(j.id); guardarYPintar(); document.getElementById(`s-add-${fase}`)?.focus(); });
        return el('li', {}, b);
      }) : [el('li', { class: 'nota-campo' }, 'No hay juegos de esta fase con ese nombre.')]));
    };
    buscar.addEventListener('input', pintarRes);
    const d = el('details', { class: 'sesion__anadir no-imprimir' },
      el('summary', {}, '+ Añadir juego'),
      el('div', { class: 'sesion__anadir-cuerpo' },
        el('label', { for: `s-add-${fase}` }, `Buscar en ${nombreFase(fase)}`), buscar, res));
    d.addEventListener('toggle', () => { if (d.open) pintarRes(); });
    return d;
  }

  function notas(fase) {
    const id = `s-notas-${fase}`;
    const area = el('textarea', { id, rows: fase === 'motivacion' ? '4' : '2',
      placeholder: fase === 'motivacion' ? 'Escribe aquí la motivación de la sesión' : 'Notas de esta fase' });
    area.value = sesion.notas[fase] || '';
    area.addEventListener('input', () => { sesion.notas[fase] = area.value; guardarSesion(sesion); });
    return el('div', { class: 'campo no-imprimir' },
      el('label', { for: id }, fase === 'motivacion' ? 'Motivación' : 'Notas'), area);
  }

  function bloqueMotivacion() {
    const sda = sdaDe(sesion.sda);
    const recursos = sda && Array.isArray(sda.recursos) ? sda.recursos : [];
    const nombreTipo = { tecnologico: 'Tecnológico', plan_lector: 'Plan lector' };
    return el('section', { class: 'sesion__fase fase--motivacion' },
      el('h3', {}, icono(ICONO_FASE.motivacion, { tam: 26 }), `Motivación · ${MIN_MOTIVACION} min`),
      recursos.length ? el('details', { class: 'sesion__recursos no-imprimir', open: recursos.length <= 6 },
        el('summary', {}, `Recursos de la SDA (${recursos.length})`),
        el('ul', { class: 'lista-recursos' }, recursos.map(r => el('li', {},
          el('p', { class: 'recurso__titulo' }, [r.sesion != null ? `Sesión ${r.sesion}` : null, nombreTipo[r.tipo], texto(r.titulo)].filter(Boolean).join(' · ')),
          texto(r.descripcion) ? el('p', {}, texto(r.descripcion)) : null,
          urlSegura(r.url) ? el('a', { class: 'boton', href: r.url, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir enlace') : null)))) : null,
      notas('motivacion'));
  }

  function bloqueFase(fase, nombre) {
    const ids = sesion.fases[fase];
    return el('section', { class: `sesion__fase fase--${fase}` },
      el('h3', {}, icono(ICONO_FASE[fase], { tam: 26 }), `${nombre} · ${minutosFase(fase)} min`),
      ids.length ? el('ol', { class: 'sesion__juegos' }, ids.map((id, i) => filaJuego(fase, id, i)))
        : el('p', { class: 'nota-campo' }, 'Sin juegos en esta fase.'),
      anadir(fase),
      notas(fase));
  }

  // --- Hoja para imprimir (oculta en pantalla) ---
  function hojaImpresion() {
    const sda = sdaDe(sesion.sda);
    const total = MIN_MOTIVACION + FASES_JUEGOS.reduce((t, [f]) => t + minutosFase(f), 0);
    const material = new Map();
    const fases = [['motivacion', 'Motivación'], ...FASES_JUEGOS].map(([f, nombre]) => {
      const ids = f === 'motivacion' ? [] : sesion.fases[f];
      const nota = texto(sesion.notas[f]);
      return el('section', { class: 'hoja__fase' },
        el('h2', {}, icono(ICONO_FASE[f], { tam: 18, clase: 'icono hoja__icono' }), `${nombre} · ${minutosFase(f)} min`),
        ids.map(id => {
          const j = juego(id);
          lista(j.material).forEach(m => { const k = normalizar(m); if (!material.has(k)) material.set(k, m); });
          const reglas = lista(j.reglas);
          return el('div', { class: 'hoja__juego' },
            el('h3', {}, `${j.nombre} (${minutosJuego(j)} min)`),
            lista(j.material).length ? el('p', {}, el('strong', {}, 'Material: '), lista(j.material).join(', ')) : null,
            reglas.length ? el('ul', {}, reglas.map(r => el('li', {}, r)))
              : (texto(j.organizacion) ? el('p', {}, el('strong', {}, 'Organización: '), texto(j.organizacion)) : null));
        }),
        nota ? el('p', { class: 'hoja__nota' }, el('strong', {}, f === 'motivacion' ? '' : 'Notas: '), nota) : null);
    });
    return el('div', { class: 'hoja' },
      el('img', { class: 'hoja__logo', src: 'img/logo-colegio.webp', alt: '' }),
      el('h1', {},`Sesión de EF · ${sda ? sda.titulo : 'Todas las SDA'}`),
      el('p', { class: 'hoja__datos' }, [fechaES(sesion.fecha), `${sesion.duracion} min previstos`, `${total} min estimados`,
        sesion.objetivo ? `Objetivo: ${sesion.objetivo}` : null].filter(Boolean).join(' · ')),
      fases,
      el('section', { class: 'hoja__fase' }, el('h2', {}, 'Material de la sesión'),
        material.size ? el('ul', { class: 'hoja__material' }, materialAgrupado([...material.values()]).map(m => el('li', {}, m))) : el('p', {}, '—')));
  }

  function pintar() {
    raiz.replaceChildren(el('h2', { class: 'no-imprimir' }, 'Generador de sesiones'), formulario());
    if (!sesion) {
      raiz.append(el('p', { class: 'aviso no-imprimir' }, 'Elige la duración y, si quieres, una SDA y un objetivo. Después pulsa «Generar».'));
      return;
    }
    const sda = sdaDe(sesion.sda);
    const total = MIN_MOTIVACION + FASES_JUEGOS.reduce((t, [f]) => t + minutosFase(f), 0);
    const imprimir = el('button', { type: 'button', class: 'boton' }, '🖨 Imprimir');
    imprimir.addEventListener('click', () => { refrescarHoja(); window.print(); });
    const nueva = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Nueva sesión');
    nueva.addEventListener('click', () => { localStorage.removeItem(CLAVE); sesion = null; pintar(); document.getElementById('s-duracion')?.focus(); });

    raiz.append(el('div', { class: 'pantalla-sesion no-imprimir' },
      el('div', { class: 'sesion__resumen', tabindex: '-1' },
        el('p', { class: 'sesion__titulo' }, `${sda ? sda.titulo : 'Todas las SDA'} · ${fechaES(sesion.fecha)}`),
        el('p', { class: `sesion__total${total > sesion.duracion ? ' sesion__total--pasa' : ''}` },
          `${total} min estimados de ${sesion.duracion}`),
        el('p', { class: 'nota-campo' }, 'Tiempos orientativos: 6 min por juego y 15 por deporte alternativo.'),
        sesion.aviso ? el('p', { class: 'aviso' }, sesion.aviso) : null),
      avisoZona,
      bloqueMotivacion(),
      FASES_JUEGOS.map(([f, n]) => bloqueFase(f, n)),
      el('div', { class: 'sesion__botones' }, imprimir, nueva)),
    hojaImpresion());
  }

  // La hoja se rehace justo antes de imprimir (también con Ctrl+P), para incluir las notas recién escritas.
  function refrescarHoja() { if (sesion) raiz.querySelector('.hoja')?.replaceWith(hojaImpresion()); }
  const antesDeImprimir = () => {
    if (!document.body.contains(raiz)) { window.removeEventListener('beforeprint', antesDeImprimir); return; }
    refrescarHoja();
  };
  window.addEventListener('beforeprint', antesDeImprimir);

  pintar();
  return raiz;
}
