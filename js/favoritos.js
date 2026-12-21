// Juegos favoritos: lista de ids en localStorage (solo en este dispositivo).
// Los ids que ya no existan en juegos.json se ignoran sin error.
import { el } from './dom.js';

const CLAVE = 'eff.favoritos';

export function leerFavoritos() {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE));
    return Array.isArray(v) ? [...new Set(v.filter(id => typeof id === 'string' && id))] : [];
  } catch { return []; }
}
const guardar = ids => {
  localStorage.setItem(CLAVE, JSON.stringify(ids));
  window.dispatchEvent(new Event('eff-favoritos'));
};
export const esFavorito = id => leerFavoritos().includes(id);
export function alternarFavorito(id) {
  const ids = leerFavoritos();
  guardar(ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]);
}
// Suma sin duplicar (al importar una copia de seguridad). Devuelve cuántos son nuevos.
export function sumarFavoritos(ids) {
  const actuales = leerFavoritos();
  const nuevos = (Array.isArray(ids) ? ids : []).filter(id => typeof id === 'string' && id && !actuales.includes(id));
  if (nuevos.length) guardar([...actuales, ...new Set(nuevos)]);
  return new Set(nuevos).size;
}
export const numFavoritos = juegos => {
  const ids = new Set(leerFavoritos());
  return juegos.filter(j => ids.has(j.id)).length;
};

// Botón estrella ☆/★ (≥48 px).
export function botonFavorito(j, { clase = '' } = {}) {
  const b = el('button', { type: 'button', class: `fav ${clase}`.trim() });
  const pintar = () => {
    const si = esFavorito(j.id);
    b.setAttribute('aria-pressed', si ? 'true' : 'false');
    b.setAttribute('aria-label', `${si ? 'Quitar de favoritos' : 'Añadir a favoritos'}: ${j.nombre || j.id}`);
    b.title = si ? 'Quitar de favoritos' : 'Añadir a favoritos';
    b.textContent = si ? '★' : '☆';
  };
  b.addEventListener('click', e => { e.preventDefault(); alternarFavorito(j.id); pintar(); });
  pintar();
  return b;
}
