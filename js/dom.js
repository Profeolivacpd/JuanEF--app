// Utilidad para crear nodos sin innerHTML: todo el texto va por textContent.
export function el(tag, attrs = {}, ...hijos) {
  const nodo = document.createElement(tag);
  for (const [clave, valor] of Object.entries(attrs)) {
    if (valor === null || valor === undefined || valor === false) continue;
    if (clave === 'class') nodo.className = valor;
    else nodo.setAttribute(clave, valor === true ? '' : String(valor));
  }
  for (const hijo of hijos.flat()) {
    if (hijo === null || hijo === undefined || hijo === false) continue;
    nodo.append(hijo instanceof Node ? hijo : document.createTextNode(String(hijo)));
  }
  return nodo;
}

// Enlace de un recurso de SDA: web externa en pestaña nueva, o ruta propia de la app (p. ej. #/bingo) en la misma.
export function enlaceRecurso(r) {
  const url = typeof r?.url === 'string' ? r.url : '';
  if (/^https?:\/\//i.test(url)) return el('a', { class: 'boton', href: url, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir enlace');
  if (/^#\/[\w/-]+$/.test(url)) return el('a', { class: 'boton', href: url }, 'Abrir en la app');
  return null;
}
