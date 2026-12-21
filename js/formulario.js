// Alta y edición de juegos (#/juegos/nuevo, #/juego/<id>/editar). Los cambios quedan en este dispositivo (js/cambios.js).
import { el } from './dom.js';
import { FASES } from './juegos.js';
import { TIPOS, normalizar, validar, nuevoId, detectarPlataforma, guardarJuego, borrarJuego } from './cambios.js';

const NOMBRE_PLATAFORMA = { instagram: 'Instagram', youtube: 'YouTube', drive: 'Drive', otro: 'Otro enlace' };
const lineas = s => s.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
const comas = s => s.split(',').map(x => x.trim()).filter(Boolean);
const numero = s => (s.trim() === '' ? null : Number(s.trim().replace(',', '.')));

function campo(id, etiqueta, control, ayuda) {
  if (ayuda) control.setAttribute('aria-describedby', `${id}-ayuda`);
  return el('div', { class: 'campo' },
    el('label', { for: id }, etiqueta),
    ayuda ? el('p', { class: 'campo__ayuda', id: `${id}-ayuda` }, ayuda) : null,
    control);
}
const entrada = (id, valor, extra = {}) => el('input', { id, type: 'text', value: valor ?? '', autocomplete: 'off', ...extra });
const area = (id, valor, filas = 3) => { const t = el('textarea', { id, rows: filas }); t.value = valor ?? ''; return t; };
const desplegable = (id, opciones, valor) => {
  const s = el('select', { id }, opciones.map(([v, t]) => el('option', { value: v }, t)));
  s.value = valor ?? '';
  return s;
};

export function vistaFormulario(datos, id, params) {
  const editando = id != null;
  const previo = editando ? datos.juegos.find(j => j.id === id) : null;
  const volverA = editando ? `#/juego/${encodeURIComponent(id)}` : '#/juegos';
  const raiz = el('section', { class: 'formulario' }, el('a', { class: 'volver', href: volverA }, editando ? '← Volver a la ficha' : '← Volver a juegos'));
  if (editando && !previo) {
    raiz.append(el('p', { class: 'aviso aviso--error' }, 'No se encuentra ese juego.'));
    return raiz;
  }
  const j = previo ? normalizar(previo) : normalizar({
    sda_id: params?.get('sda') || null, fase: 'aplicacion', tipo: 'motor', cursos: [6], origen: 'propia', revisado: false,
  });

  const errores = el('div', { class: 'aviso aviso--error', role: 'alert', tabindex: '-1', hidden: true });
  const c = {
    nombre: entrada('j-nombre', j.nombre, { required: true }),
    sda: desplegable('j-sda', [['', 'Sin SDA'], ...datos.sdas.map(s => [s.id, s.titulo])], j.sda_id || ''),
    sesion: entrada('j-sesion', j.sesion, { inputmode: 'numeric' }),
    fase: desplegable('j-fase', FASES, j.fase),
    orden: entrada('j-orden', editando ? j.orden : '', { inputmode: 'numeric' }),
    tipo: desplegable('j-tipo', TIPOS.map(t => [t, t]), j.tipo),
    cursos: entrada('j-cursos', j.cursos.join(', '), { inputmode: 'numeric' }),
    espacio: entrada('j-espacio', j.espacio),
    min: entrada('j-min', j.alumnos_min, { inputmode: 'numeric' }),
    max: entrada('j-max', j.alumnos_max, { inputmode: 'numeric' }),
    material: area('j-material', j.material.join('\n')),
    organizacion: area('j-organizacion', j.organizacion, 2),
    desarrollo: area('j-desarrollo', j.desarrollo, 6),
    reglas: area('j-reglas', j.reglas.join('\n'), 4),
    variantes: area('j-variantes', j.variantes.join('\n')),
    neae: area('j-neae', j.adaptaciones_neae, 2),
    etiquetas: entrada('j-etiquetas', (j.etiquetas || []).join(', ')),
    imagen: entrada('j-imagen', j.imagen_ficha),
    origen: desplegable('j-origen', [['propia', 'Propia'], ['ejemplo', 'Ejemplo']], j.origen),
    revisado: el('input', { id: 'j-revisado', type: 'checkbox', checked: j.revisado }),
  };

  // Vídeos y enlaces: una fila por enlace; la plataforma se detecta sola.
  let videos = j.videos.map(v => ({ url: v.url, titulo: v.titulo }));
  const zonaVideos = el('div', { class: 'form__videos' });
  const leerVideos = () => zonaVideos.querySelectorAll('.form__video').forEach((f, i) => {
    videos[i] = { url: f.querySelector('.v-url').value, titulo: f.querySelector('.v-titulo').value };
  });
  function pintarVideos() {
    zonaVideos.replaceChildren(...videos.map((v, i) => {
      const url = entrada(`j-video-${i}`, v.url, { type: 'url', class: 'v-url', inputmode: 'url', placeholder: 'https://www.instagram.com/reel/…' });
      const plataforma = el('span', { class: 'form__plataforma', 'aria-live': 'polite' });
      const detectar = () => { plataforma.textContent = url.value.trim() ? NOMBRE_PLATAFORMA[detectarPlataforma(url.value.trim())] : ''; };
      url.addEventListener('input', detectar);
      detectar();
      const quitar = el('button', { type: 'button', class: 'boton boton--secundario', 'aria-label': `Quitar el enlace ${i + 1}` }, 'Quitar');
      quitar.addEventListener('click', () => { leerVideos(); videos.splice(i, 1); pintarVideos(); anadirVideo.focus(); });
      return el('fieldset', { class: 'form__video' },
        el('legend', {}, `Enlace ${i + 1} `, plataforma),
        campo(`j-video-${i}`, 'Dirección', url),
        campo(`j-video-t-${i}`, 'Título (opcional)', entrada(`j-video-t-${i}`, v.titulo, { class: 'v-titulo' })),
        quitar);
    }));
  }
  const anadirVideo = el('button', { type: 'button', class: 'boton boton--secundario' }, '+ Añadir vídeo o enlace');
  anadirVideo.addEventListener('click', () => {
    leerVideos();
    videos.push({ url: '', titulo: '' });
    pintarVideos();
    zonaVideos.querySelector(`#j-video-${videos.length - 1}`).focus();
  });
  pintarVideos();

  function leerFormulario() {
    leerVideos();
    return normalizar({
      ...j,
      nombre: c.nombre.value, sda_id: c.sda.value || null, sesion: numero(c.sesion.value), fase: c.fase.value,
      orden: numero(c.orden.value), tipo: c.tipo.value, cursos: comas(c.cursos.value).map(Number), espacio: c.espacio.value,
      alumnos_min: numero(c.min.value), alumnos_max: numero(c.max.value), material: lineas(c.material.value),
      organizacion: c.organizacion.value, desarrollo: c.desarrollo.value, reglas: lineas(c.reglas.value),
      variantes: lineas(c.variantes.value), adaptaciones_neae: c.neae.value, etiquetas: comas(c.etiquetas.value),
      imagen_ficha: c.imagen.value, origen: c.origen.value, revisado: c.revisado.checked,
      videos: videos.filter(v => v.url.trim()).map(v => ({ url: v.url.trim(), titulo: v.titulo.trim(), plataforma: detectarPlataforma(v.url.trim()) })),
    });
  }

  const form = el('form', { class: 'form', novalidate: true });
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const nuevo = leerFormulario();
    if (!editando) nuevo.id = nuevoId(nuevo.sda_id, datos.juegos);
    // Sin orden: al final de su fase en esa sesión.
    if (c.orden.value.trim() === '') {
      const hermanos = datos.juegos.filter(x => x.id !== nuevo.id && x.sda_id === nuevo.sda_id && (x.sesion ?? null) === nuevo.sesion && x.fase === nuevo.fase);
      nuevo.orden = hermanos.reduce((m, x) => Math.max(m, Number(x.orden) || 0), 0) + 1;
    }
    const errs = validar(nuevo, datos.sdas);
    c.nombre.toggleAttribute('aria-invalid', !nuevo.nombre);
    if (errs.length) {
      errores.replaceChildren(el('p', {}, el('strong', {}, 'Revisa estos datos:')), el('ul', {}, errs.map(e => el('li', {}, e))));
      errores.hidden = false;
      errores.focus();
      return;
    }
    guardarJuego(datos, nuevo);
    location.hash = `#/juego/${encodeURIComponent(nuevo.id)}`;
  });

  form.append(
    errores,
    campo('j-nombre', 'Nombre *', c.nombre),
    el('div', { class: 'form__fila' }, campo('j-sda', 'SDA', c.sda), campo('j-sesion', 'Sesión', c.sesion)),
    el('div', { class: 'form__fila' }, campo('j-fase', 'Fase', c.fase), campo('j-orden', 'Orden', c.orden, editando ? null : 'Vacío: al final de la fase.')),
    el('div', { class: 'form__fila' }, campo('j-tipo', 'Tipo', c.tipo), campo('j-cursos', 'Cursos', c.cursos, 'Separados por comas.')),
    campo('j-espacio', 'Espacio', c.espacio),
    el('div', { class: 'form__fila' }, campo('j-min', 'Alumnado mínimo', c.min), campo('j-max', 'Alumnado máximo', c.max)),
    campo('j-material', 'Material', c.material, 'Uno por línea.'),
    campo('j-organizacion', 'Organización', c.organizacion),
    campo('j-desarrollo', 'Desarrollo', c.desarrollo),
    campo('j-reglas', 'Reglas', c.reglas, 'Una por línea. Salen en la ficha y en grande al proyectar.'),
    campo('j-variantes', 'Variantes', c.variantes, 'Una por línea.'),
    campo('j-neae', 'Adaptaciones NEAE', c.neae),
    el('h3', {}, 'Vídeos y enlaces'),
    zonaVideos,
    anadirVideo,
    campo('j-etiquetas', 'Etiquetas', c.etiquetas, 'Palabras clave separadas por comas. El generador de sesiones las usa primero al buscar por objetivo.'),
    campo('j-imagen', 'Imagen de la ficha', c.imagen, 'Ruta de la imagen, si la hay (por ejemplo img/fichas/…).'),
    campo('j-origen', 'Origen', c.origen),
    el('div', { class: 'campo campo--check' }, c.revisado, el('label', { for: 'j-revisado' }, 'Revisado')),
    el('p', { class: 'campo__ayuda' }, 'Los cambios se guardan en este dispositivo. Para publicarlos, expórtalos desde Herramientas → Datos.'),
    el('div', { class: 'form__botones' },
      el('button', { type: 'submit', class: 'boton' }, editando ? 'Guardar cambios' : 'Crear juego'),
      el('a', { class: 'boton boton--secundario', href: volverA }, 'Cancelar')),
  );

  raiz.append(el('h2', {}, editando ? `Editar: ${j.nombre}` : 'Nuevo juego'), form);

  if (editando) {
    const enBase = datos.base.some(x => x.id === id);
    const borrar = el('button', { type: 'button', class: 'boton boton--peligro' }, 'Borrar juego');
    const confirmar = el('div', { class: 'aviso aviso--error', hidden: true, role: 'alertdialog', 'aria-labelledby': 'j-borrar-t' });
    const si = el('button', { type: 'button', class: 'boton boton--peligro' }, 'Sí, borrar');
    const no = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Cancelar');
    confirmar.append(el('p', { id: 'j-borrar-t' }, `¿Borrar «${j.nombre}»?`,
      enBase ? ' Desaparece de este dispositivo; en la app publicada seguirá hasta que exportes y publiques los datos.' : ''), si, no);
    borrar.addEventListener('click', () => { confirmar.hidden = false; no.focus(); });
    no.addEventListener('click', () => { confirmar.hidden = true; borrar.focus(); });
    si.addEventListener('click', () => { borrarJuego(datos, id); location.hash = '#/juegos'; });
    raiz.append(el('div', { class: 'zona-borrar' }, borrar, confirmar));
  }
  return raiz;
}
