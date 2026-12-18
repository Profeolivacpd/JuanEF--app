// Punto de entrada: carga datos y registra las rutas.
import { el } from './dom.js';
import { cargarDatos } from './storage.js';
import { ruta, iniciarRouter } from './router.js';
import { vistaListado, vistaFicha } from './juegos.js';

const contenedor = document.getElementById('app');

const pendiente = (titulo, fase) => () =>
  el('section', {}, el('h2', {}, titulo), el('p', { class: 'aviso' }, `Disponible en la fase ${fase}.`));

function vistaInicio(datos) {
  return el('section', {},
    el('h2', {}, 'Inicio'),
    el('p', {}, `${datos.juegos.length} juegos en ${datos.sdas.length} SDA.`),
    el('div', { class: 'tarjetas' },
      el('a', { href: '#/juegos' }, 'Ver juegos por SDA'),
    ),
  );
}

async function iniciar() {
  let datos;
  try {
    datos = await cargarDatos();
  } catch (err) {
    contenedor.replaceChildren(el('div', { class: 'aviso aviso--error', role: 'alert' },
      el('h2', {}, 'No se han podido cargar los datos'),
      el('p', {}, err.message),
      el('p', {}, 'Comprueba la conexión y que la app se abre desde un servidor (no con doble clic en el archivo).'),
    ));
    return;
  }

  ruta(/^\/$/, 'inicio', () => vistaInicio(datos));
  ruta(/^\/juegos$/, 'juegos', () => vistaListado(datos));
  ruta(/^\/juego\/(.+)$/, 'juegos', id => vistaFicha(datos, id));
  ruta(/^\/sda$/, 'sda', pendiente('SDA', 3));
  ruta(/^\/sesion$/, 'sesion', pendiente('Sesión', 6));
  ruta(/^\/herramientas$/, 'herramientas', pendiente('Herramientas', 5));

  iniciarRouter(contenedor, () =>
    el('section', {}, el('p', { class: 'aviso' }, 'Página no encontrada.'), el('a', { href: '#/' }, 'Ir a Inicio')));
}

iniciar();
