// Punto de entrada: carga datos y registra las rutas.
import { el } from './dom.js';
import { cargarDatos } from './storage.js';
import { ruta, iniciarRouter } from './router.js';
import { vistaListado, vistaFicha } from './juegos.js';
import { vistaListaSda, vistaSda } from './sda.js';
import { vistaProyeccion } from './proyeccion.js';
import { vistaSesion } from './sesiones.js';
import { vistaHerramientas, vistaTemporizador, vistaEquipos, vistaAzar } from './herramientas.js';
import { vistaFormulario } from './formulario.js';
import { vistaDatos } from './datos.js';
import { numCambios } from './cambios.js';
import { registrarSW } from './pwa.js';

const contenedor = document.getElementById('app');

function vistaInicio(datos) {
  const n = numCambios();
  return el('section', {},
    el('div', { class: 'inicio__cabecera' },
      el('img', { class: 'inicio__logo', src: 'img/logo-colegio.webp', alt: 'Logotipo del CEIP Nuestra Señora de la Oliva', width: 72, height: 71 }),
      el('h2', {}, 'Inicio')),
    n ? el('p', { class: 'aviso aviso--cambios' }, `Tienes ${n} ${n === 1 ? 'cambio' : 'cambios'} sin publicar · `, el('a', { href: '#/herramientas/datos' }, 'Exportar')) : null,
    el('p', {}, `${datos.juegos.length} juegos en ${datos.sdas.length} SDA.`),
    el('div', { class: 'tarjetas' },
      el('a', { href: '#/juegos' }, 'Buscar juegos'),
      el('a', { href: '#/sda' }, 'Ver las SDA'),
      el('a', { href: '#/herramientas/temporizador' }, '⏱ Temporizador'),
      el('a', { href: '#/herramientas/azar' }, '🎲 Juego al azar'),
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
  ruta(/^\/juegos$/, 'juegos', query => vistaListado(datos, query));
  ruta(/^\/juegos\/nuevo$/, 'juegos', query => vistaFormulario(datos, null, query));
  ruta(/^\/juego\/([^/]+)\/editar$/, 'juegos', id => vistaFormulario(datos, id));
  ruta(/^\/juego\/([^/]+)$/, 'juegos', id => vistaFicha(datos, id));
  ruta(/^\/sda$/, 'sda', () => vistaListaSda(datos));
  ruta(/^\/sda\/([^/]+)$/, 'sda', (id, query) => vistaSda(datos, id, query));
  ruta(/^\/proyectar\/([^/]+)$/, 'proyectar', (id, query) => vistaProyeccion(datos, id, query));
  ruta(/^\/sesion$/, 'sesion', () => vistaSesion(datos));
  ruta(/^\/herramientas$/, 'herramientas', () => vistaHerramientas());
  ruta(/^\/herramientas\/temporizador$/, 'herramientas', () => vistaTemporizador());
  ruta(/^\/herramientas\/equipos$/, 'herramientas', () => vistaEquipos());
  ruta(/^\/herramientas\/azar$/, 'herramientas', query => vistaAzar(datos, query));
  ruta(/^\/herramientas\/datos$/, 'herramientas', () => vistaDatos(datos));

  iniciarRouter(contenedor, () =>
    el('section', {}, el('p', { class: 'aviso' }, 'Página no encontrada.'), el('a', { href: '#/' }, 'Ir a Inicio')));
}

iniciar();
registrarSW();
