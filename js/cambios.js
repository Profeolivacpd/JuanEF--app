// Cambios locales sobre data/juegos.json: altas, ediciones y borrados hechos en este dispositivo.
// Datos efectivos = juegos.json + cambios locales. Exportar los saca como un juegos.json nuevo para publicarlo.
// Incluye el modelo (normalizar/validar), la plataforma de los vídeos, el id nuevo y la conversión a/desde JSON y CSV.

const CLAVE = 'eff.cambiosJuegos';

export const CAMPOS = ['id', 'nombre', 'sda_id', 'sesion', 'fase', 'orden', 'cursos', 'tipo', 'espacio',
  'alumnos_min', 'alumnos_max', 'material', 'organizacion', 'desarrollo', 'reglas', 'variantes',
  'adaptaciones_neae', 'videos', 'imagen_ficha', 'origen', 'revisado', 'etiquetas'];
export const FASES_VALIDAS = ['motivacion', 'activacion', 'aplicacion', 'conclusion'];
export const TIPOS = ['motor', 'cooperativo', 'pausa activa', 'deporte alternativo', 'popular/autóctono andaluz', 'vuelta a la calma'];
const PLATAFORMAS = ['instagram', 'youtube', 'drive', 'otro'];
const LISTAS = ['material', 'reglas', 'variantes', 'etiquetas'];
const TEXTOS = ['nombre', 'tipo', 'espacio', 'organizacion', 'desarrollo', 'adaptaciones_neae', 'imagen_ficha'];
const ENTEROS = ['sesion', 'orden', 'alumnos_min', 'alumnos_max'];

// ---------- Modelo ----------
export function detectarPlataforma(url) {
  let host = '';
  try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { return 'otro'; }
  if (/(^|\.)instagram\.com$/.test(host)) return 'instagram';
  if (/(^|\.)(youtube\.com|youtube-nocookie\.com)$/.test(host) || host === 'youtu.be') return 'youtube';
  if (/^(drive|docs)\.google\.com$/.test(host)) return 'drive';
  return 'otro';
}

export const urlValida = u => {
  try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:'; } catch { return false; }
};

const txt = v => (v === null || v === undefined ? '' : String(v)).trim();
const listaTxt = v => (Array.isArray(v) ? v.map(txt).filter(Boolean) : []);

// Forma completa del modelo, con los campos en orden. «etiquetas» solo aparece si tiene alguna.
export function normalizar(j) {
  const n = {};
  for (const c of CAMPOS) {
    if (c === 'id') n.id = txt(j.id);
    else if (c === 'sda_id') n.sda_id = txt(j.sda_id) || null;
    else if (c === 'fase') n.fase = txt(j.fase);
    else if (c === 'cursos') n.cursos = Array.isArray(j.cursos) ? j.cursos.map(Number) : [];
    else if (c === 'videos') {
      n.videos = (Array.isArray(j.videos) ? j.videos : []).filter(v => v && txt(v.url))
        .map(v => ({ url: txt(v.url), titulo: txt(v.titulo), plataforma: PLATAFORMAS.includes(v.plataforma) ? v.plataforma : detectarPlataforma(txt(v.url)) }));
    } else if (c === 'origen') n.origen = j.origen === 'ejemplo' ? 'ejemplo' : 'propia';
    else if (c === 'revisado') n.revisado = j.revisado === true;
    else if (c === 'etiquetas') { const e = listaTxt(j.etiquetas); if (e.length) n.etiquetas = e; }
    else if (LISTAS.includes(c)) n[c] = listaTxt(j[c]);
    else if (ENTEROS.includes(c)) n[c] = j[c] === null || j[c] === undefined || j[c] === '' ? null : Number(j[c]);
    else if (TEXTOS.includes(c)) n[c] = txt(j[c]);
  }
  if (n.orden === null) n.orden = 0;
  return n;
}

export const iguales = (a, b) => JSON.stringify(normalizar(a)) === JSON.stringify(normalizar(b));

const entero = (v, min) => Number.isInteger(v) && v >= min;

// Lista de errores en castellano; vacía si el juego es válido.
export function validar(j, sdas) {
  const e = [];
  if (!j.id) e.push('Falta el id.');
  else if (!/^[A-Za-z0-9_-]+$/.test(j.id)) e.push(`El id «${j.id}» solo puede llevar letras sin tilde, números, «-» y «_».`);
  if (!j.nombre) e.push('Falta el nombre.');
  if (j.sda_id !== null && !sdas.some(s => s.id === j.sda_id)) e.push(`La SDA «${j.sda_id}» no existe.`);
  if (!FASES_VALIDAS.includes(j.fase)) e.push(j.fase ? `La fase «${j.fase}» no es válida (motivacion, activacion, aplicacion o conclusion).` : 'Falta la fase.');
  if (!TIPOS.includes(j.tipo)) e.push(j.tipo ? `El tipo «${j.tipo}» no es válido.` : 'Falta el tipo.');
  if (j.sesion !== null && !entero(j.sesion, 1)) e.push('La sesión debe ser un número entero mayor que 0.');
  if (!entero(j.orden, 0)) e.push('El orden debe ser un número entero.');
  if (j.cursos.some(c => !entero(c, 1) || c > 6)) e.push('Los cursos deben ser números del 1 al 6.');
  if (j.alumnos_min !== null && !entero(j.alumnos_min, 1)) e.push('El mínimo de alumnado debe ser un número entero mayor que 0.');
  if (j.alumnos_max !== null && !entero(j.alumnos_max, 1)) e.push('El máximo de alumnado debe ser un número entero mayor que 0.');
  if (entero(j.alumnos_min, 1) && entero(j.alumnos_max, 1) && j.alumnos_min > j.alumnos_max) e.push('El mínimo de alumnado es mayor que el máximo.');
  j.videos.forEach((v, i) => { if (!urlValida(v.url)) e.push(`El enlace ${i + 1} no es una dirección web válida (debe empezar por https://).`); });
  return e;
}

// Id nuevo: <sda>-n<número>, o libre-n<número> sin SDA. «ocupados» añade ids reservados en la misma importación.
export function nuevoId(sdaId, juegos, ocupados = new Set()) {
  const prefijo = sdaId || 'libre';
  const re = new RegExp(`^${prefijo.replace(/[^A-Za-z0-9]/g, '\\$&')}-n(\\d+)$`);
  let max = 0;
  for (const id of [...juegos.map(j => j.id), ...ocupados]) {
    const m = re.exec(id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefijo}-n${max + 1}`;
}

// ---------- Capa local ----------
function leerCapa() {
  try {
    const c = JSON.parse(localStorage.getItem(CLAVE) || 'null');
    if (c && typeof c.juegos === 'object' && Array.isArray(c.borrados)) return c;
  } catch { /* capa dañada: se ignora */ }
  return { juegos: {}, borrados: [] };
}

// Quita lo que ya coincide con juegos.json (por ejemplo, tras publicar el archivo exportado).
function podar(base, capa) {
  const porId = new Map(base.map(j => [j.id, j]));
  for (const [id, j] of Object.entries(capa.juegos)) if (porId.has(id) && iguales(porId.get(id), j)) delete capa.juegos[id];
  capa.borrados = [...new Set(capa.borrados)].filter(id => porId.has(id));
  return capa;
}

function efectivos(base, capa) {
  const borrados = new Set(capa.borrados);
  const enBase = new Set(base.map(j => j.id));
  return [
    ...base.filter(j => !borrados.has(j.id)).map(j => capa.juegos[j.id] || j),
    ...Object.values(capa.juegos).filter(j => !enBase.has(j.id) && !borrados.has(j.id)),
  ];
}

function guardarCapa(datos, capa) {
  podar(datos.base, capa);
  if (Object.keys(capa.juegos).length || capa.borrados.length) localStorage.setItem(CLAVE, JSON.stringify(capa));
  else localStorage.removeItem(CLAVE);
  datos.juegos = efectivos(datos.base, capa);
}

// Se llama al cargar: datos.base es juegos.json tal cual; datos.juegos pasa a ser lo efectivo.
export function aplicarCapa(datos) {
  guardarCapa(datos, leerCapa());
}

export function numCambios() {
  const c = leerCapa();
  return Object.keys(c.juegos).length + c.borrados.length;
}

export function guardarJuego(datos, juego) {
  const capa = leerCapa();
  capa.juegos[juego.id] = normalizar(juego);
  capa.borrados = capa.borrados.filter(id => id !== juego.id);
  guardarCapa(datos, capa);
}

export function borrarJuego(datos, id) {
  const capa = leerCapa();
  delete capa.juegos[id];
  if (datos.base.some(j => j.id === id)) capa.borrados.push(id);
  guardarCapa(datos, capa);
}

export function aplicarImportados(datos, juegos) {
  const capa = leerCapa();
  for (const j of juegos) {
    capa.juegos[j.id] = normalizar(j);
    capa.borrados = capa.borrados.filter(id => id !== j.id);
  }
  guardarCapa(datos, capa);
}

export function descartarCambios(datos) {
  localStorage.removeItem(CLAVE);
  datos.juegos = [...datos.base];
}

// ---------- JSON y CSV ----------
const SEP_LISTA = ' | ';
const COLUMNAS = CAMPOS.flatMap(c => (c === 'videos' ? ['videos_url', 'videos_titulo'] : [c]));

export const aJSON = juegos => `${JSON.stringify(juegos, null, 2)}\n`;

function celda(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return /[";\r\n]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function filaCSV(j) {
  return COLUMNAS.map(c => {
    if (c === 'videos_url') return (j.videos || []).map(v => v.url).join(SEP_LISTA);
    if (c === 'videos_titulo') return (j.videos || []).map(v => v.titulo || '').join(SEP_LISTA);
    const v = j[c];
    if (c === 'revisado') return v === true ? 'sí' : 'no';
    return Array.isArray(v) ? v.join(SEP_LISTA) : v;
  }).map(celda).join(';');
}

// «;» como separador y BOM para que Excel en español lo abra con tildes y en columnas.
export const aCSV = juegos => `\uFEFF${[COLUMNAS.join(';'), ...juegos.map(filaCSV)].join('\r\n')}\r\n`;

export function plantillaCSV() {
  const ejemplo = {
    id: 'ejemplo', nombre: 'EJEMPLO: borra esta fila (no se importa)', sda_id: 'sda1', sesion: 3, fase: 'aplicacion', orden: 1,
    cursos: [6], tipo: 'cooperativo', espacio: 'Pista', alumnos_min: 10, alumnos_max: 25, material: ['aros', 'conos'],
    organizacion: 'Por parejas', desarrollo: 'Descripción del juego.', reglas: ['Primera regla', 'Segunda regla'],
    variantes: ['Una variante'], adaptaciones_neae: '', imagen_ficha: '', origen: 'propia', revisado: false, etiquetas: ['equilibrio'],
    videos: [{ url: 'https://www.instagram.com/reel/CODIGO/', titulo: 'Vídeo de ejemplo' }],
  };
  return aCSV([ejemplo]);
}

// Lector CSV con comillas. Separador «;» (o «,» si la cabecera no tiene «;»).
function leerCSV(texto) {
  texto = texto.replace(/^\uFEFF/, '');
  const primera = texto.split(/\r?\n/, 1)[0] || '';
  const sep = primera.includes(';') ? ';' : ',';
  const filas = [];
  let fila = [], campo = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (comillas) {
      if (ch === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else comillas = false; }
      else campo += ch;
    } else if (ch === '"') comillas = true;
    else if (ch === sep) { fila.push(campo); campo = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && texto[i + 1] === '\n') i++;
      fila.push(campo); filas.push(fila); fila = []; campo = '';
    } else campo += ch;
  }
  if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
  return filas.filter(f => f.some(c => c.trim() !== ''));
}

const partir = s => s.split('|').map(x => x.trim()).filter(Boolean);

// Convierte una fila CSV en un objeto parcial (solo las columnas presentes). Errores de formato aparte.
function objetoDeFila(cab, valores) {
  const o = {}, errores = [];
  cab.forEach((c, i) => {
    const v = (valores[i] ?? '').trim();
    if (c === 'videos_url' || c === 'videos_titulo') return;
    if (!CAMPOS.includes(c)) return;
    if (LISTAS.includes(c)) o[c] = partir(v);
    else if (c === 'cursos') {
      o.cursos = partir(v).map(Number);
      if (o.cursos.some(Number.isNaN)) errores.push('Los cursos deben ser números separados por «|».');
    } else if (ENTEROS.includes(c)) {
      o[c] = v === '' ? null : Number(v.replace(',', '.'));
      if (Number.isNaN(o[c])) errores.push(`«${c}» no es un número («${v}»).`);
    } else if (c === 'revisado') {
      const n = v.toLowerCase();
      if (['sí', 'si', 'true', '1', 'x'].includes(n)) o.revisado = true;
      else if (['no', 'false', '0', ''].includes(n)) o.revisado = false;
      else errores.push(`«revisado» debe ser sí o no («${v}»).`);
    } else o[c] = v;
  });
  const iu = cab.indexOf('videos_url');
  if (iu !== -1) {
    const urls = partir(valores[iu] ?? '');
    const it = cab.indexOf('videos_titulo');
    const titulos = it === -1 ? [] : (valores[it] ?? '').split('|').map(x => x.trim());
    o.videos = urls.map((url, k) => ({ url, titulo: titulos[k] || '' }));
  }
  return { o, errores };
}

// Prepara una importación: { filas: [{ etiqueta, estado: nuevo|modificado|igual|ignorada|error, juego, errores }], error }.
// Un juego que ya existe conserva los campos que no traiga el archivo.
function clasificar(entradas, datos) {
  const porId = new Map(datos.juegos.map(j => [j.id, j]));
  const vistos = new Set(), reservados = new Set();
  return entradas.map(({ etiqueta, o, errores }) => {
    if (txt(o.id).toLowerCase() === 'ejemplo') return { etiqueta, estado: 'ignorada', errores: ['Fila de ejemplo de la plantilla: no se importa.'] };
    const id = txt(o.id);
    const previo = id ? porId.get(id) : null;
    const juego = normalizar({ origen: 'propia', ...(previo || {}), ...o });
    if (!id) {
      juego.id = nuevoId(juego.sda_id, datos.juegos, reservados);
      reservados.add(juego.id);
    }
    const errs = [...errores, ...validar(juego, datos.sdas)];
    if (vistos.has(juego.id)) errs.push(`El id «${juego.id}» está repetido en el archivo.`);
    vistos.add(juego.id);
    if (errs.length) return { etiqueta: juego.nombre ? `${etiqueta} (${juego.nombre})` : etiqueta, estado: 'error', errores: errs };
    const estado = !previo ? 'nuevo' : iguales(previo, juego) ? 'igual' : 'modificado';
    return { etiqueta, estado, juego, errores: [] };
  });
}

export function prepararImportacion(texto, nombreArchivo, datos) {
  const esJSON = /\.json$/i.test(nombreArchivo) || /^\s*[[{]/.test(texto.replace(/^\uFEFF/, ''));
  if (esJSON) {
    let arr;
    try { arr = JSON.parse(texto.replace(/^\uFEFF/, '')); } catch { return { error: 'El archivo no es un JSON válido.' }; }
    if (arr && !Array.isArray(arr) && Array.isArray(arr.juegos)) arr = arr.juegos;
    if (!Array.isArray(arr)) return { error: 'El JSON debe ser una lista de juegos, como data/juegos.json.' };
    return {
      filas: clasificar(arr.map((o, i) => (o && typeof o === 'object' && !Array.isArray(o)
        ? { etiqueta: `Juego ${i + 1}`, o, errores: [] }
        : { etiqueta: `Juego ${i + 1}`, o: {}, errores: ['No es un juego (debe ser un objeto con sus campos).'] })), datos),
    };
  }
  const filas = leerCSV(texto);
  if (filas.length < 2) return { error: 'El CSV no tiene filas de juegos.' };
  const cab = filas[0].map(c => c.trim().toLowerCase());
  if (!cab.includes('nombre')) return { error: 'La primera fila del CSV debe ser la cabecera, con la columna «nombre» (usa la plantilla).' };
  return { filas: clasificar(filas.slice(1).map((f, i) => ({ etiqueta: `Fila ${i + 2}`, ...objetoDeFila(cab, f) })), datos) };
}
