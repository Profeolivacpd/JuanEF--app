// Herramientas → Datos: exportar e importar juegos (JSON y CSV) y descartar los cambios locales.
import { el } from './dom.js';
import { aJSON, aCSV, plantillaCSV, prepararImportacion, aplicarImportados, descartarCambios, numCambios } from './cambios.js';

function descargar(nombre, contenido, tipo) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = el('a', { href: url, download: nombre });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

export function vistaDatos(datos) {
  const raiz = el('section', { class: 'datos' },
    el('a', { class: 'volver', href: '#/herramientas' }, '← Herramientas'),
    el('h2', {}, 'Datos de los juegos'));
  const estado = el('p', { class: 'aviso', role: 'status', tabindex: '-1' });
  const pintarEstado = () => {
    const n = numCambios();
    estado.textContent = n
      ? `Tienes ${plural(n, 'cambio', 'cambios')} sin publicar en este dispositivo (${datos.juegos.length} juegos en total). Exporta juegos.json y súbelo a /data para publicarlos.`
      : `Sin cambios locales: los ${datos.juegos.length} juegos son los de la app publicada.`;
    descartar.hidden = n === 0;
  };

  // Exportar
  const expJSON = el('button', { type: 'button', class: 'boton' }, 'Exportar juegos.json');
  const expCSV = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Exportar CSV (Excel)');
  const plantilla = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Descargar plantilla CSV');
  expJSON.addEventListener('click', () => descargar('juegos.json', aJSON(datos.juegos), 'application/json'));
  expCSV.addEventListener('click', () => descargar('juegos.csv', aCSV(datos.juegos), 'text/csv;charset=utf-8'));
  plantilla.addEventListener('click', () => descargar('plantilla-juegos.csv', plantillaCSV(), 'text/csv;charset=utf-8'));

  // Importar: vista previa y «Aplicar»
  const archivo = el('input', { type: 'file', id: 'd-archivo', accept: '.json,.csv,application/json,text/csv' });
  const previa = el('div', { class: 'datos__previa', 'aria-live': 'polite' });
  archivo.addEventListener('change', async () => {
    const f = archivo.files[0];
    if (!f) return;
    const r = prepararImportacion(await f.text(), f.name, datos);
    if (r.error) {
      previa.replaceChildren(el('p', { class: 'aviso aviso--error', role: 'alert' }, r.error));
      return;
    }
    const de = e => r.filas.filter(x => x.estado === e);
    const nuevos = de('nuevo'), modificados = de('modificado'), iguales = de('igual'), errores = de('error'), ignoradas = de('ignorada');
    const aplicables = [...nuevos, ...modificados];
    const lista = (titulo, filas, conErrores) => (filas.length ? el('details', { open: conErrores },
      el('summary', {}, `${titulo} (${filas.length})`),
      el('ul', {}, filas.map(x => el('li', {}, conErrores ? `${x.etiqueta}: ${x.errores.join(' ')}` : `${x.juego.nombre} (${x.juego.id})`)))) : null);
    const aplicar = el('button', { type: 'button', class: 'boton', disabled: aplicables.length === 0 },
      aplicables.length ? `Aplicar ${plural(aplicables.length, 'cambio', 'cambios')}` : 'No hay nada que aplicar');
    const cancelar = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Cancelar');
    aplicar.addEventListener('click', () => {
      aplicarImportados(datos, aplicables.map(x => x.juego));
      archivo.value = '';
      previa.replaceChildren(el('p', { class: 'aviso', role: 'status' }, `Aplicado: ${plural(nuevos.length, 'juego nuevo', 'juegos nuevos')} y ${plural(modificados.length, 'modificado', 'modificados')}.`));
      pintarEstado();
    });
    cancelar.addEventListener('click', () => { archivo.value = ''; previa.replaceChildren(); archivo.focus(); });
    previa.replaceChildren(...[
      el('p', { class: 'contador' }, `${f.name}: ${plural(nuevos.length, 'nuevo', 'nuevos')} · ${plural(modificados.length, 'modificado', 'modificados')} · ${iguales.length} sin cambios · ${errores.length} con errores`),
      lista('Con errores (no se importan)', errores, true),
      lista('Ignoradas', ignoradas, true),
      lista('Nuevos', nuevos, false),
      lista('Modificados', modificados, false),
      el('div', { class: 'form__botones' }, aplicar, cancelar)].filter(Boolean));
  });

  // Descartar cambios locales
  const descartar = el('button', { type: 'button', class: 'boton boton--peligro' }, 'Descartar cambios locales');
  const confirmar = el('div', { class: 'aviso aviso--error', hidden: true, role: 'alertdialog', 'aria-labelledby': 'd-conf-t' });
  const si = el('button', { type: 'button', class: 'boton boton--peligro' }, 'Sí, descartar');
  const no = el('button', { type: 'button', class: 'boton boton--secundario' }, 'Cancelar');
  confirmar.append(el('p', { id: 'd-conf-t' }, 'Se perderán las altas, ediciones y borrados hechos en este dispositivo que no hayas publicado. No se puede deshacer.'), si, no);
  descartar.addEventListener('click', () => { confirmar.hidden = false; no.focus(); });
  no.addEventListener('click', () => { confirmar.hidden = true; descartar.focus(); });
  si.addEventListener('click', () => { descartarCambios(datos); confirmar.hidden = true; pintarEstado(); estado.focus(); });

  pintarEstado();
  raiz.append(
    estado,
    el('h3', {}, 'Exportar'),
    el('p', {}, 'juegos.json lleva todos los juegos con tus cambios: es el archivo que se publica. El CSV se abre en Excel; las listas van separadas por «|».'),
    el('div', { class: 'form__botones' }, expJSON, expCSV, plantilla),
    el('h3', {}, 'Importar'),
    el('div', { class: 'campo' }, el('label', { for: 'd-archivo' }, 'Archivo JSON o CSV'), archivo),
    el('p', { class: 'campo__ayuda' }, 'Primero verás cuántos juegos son nuevos, cuáles cambian y qué filas tienen errores. Nada cambia hasta pulsar «Aplicar».'),
    previa,
    el('h3', {}, 'Cambios locales'),
    el('div', { class: 'zona-borrar' }, descartar, confirmar),
  );
  return raiz;
}
