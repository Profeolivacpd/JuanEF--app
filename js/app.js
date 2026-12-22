// Punto de entrada: carga datos y registra las rutas.
import { el } from './dom.js';
import { cargarDatos } from './storage.js';
import { ruta, iniciarRouter } from './router.js';
import { vistaListado, vistaFicha } from './juegos.js';
import { vistaListaSda, vistaSda } from './sda.js';
import { vistaProyeccion } from './proyeccion.js';
import { vistaSesion } from './sesiones.js';
import { vistaHerramientas, vistaTemporizador, vistaEquipos, vistaAlumnoAzar, vistaAzar } from './herramientas.js';
import { vistaFormulario } from './formulario.js';
import { vistaDatos } from './datos.js';
import { numCambios } from './cambios.js';
import { registrarSW } from './pwa.js';
import { vistaEvaluacion } from './evaluacion.js';
import { vistaEvaluacionRapida } from './evaluacion-rapida.js';
import { conPin } from './pin.js';
import { numFavoritos } from './favoritos.js';
import { icono, escenaPista } from './iconos.js';
import { vistaBingo, vistaCartones } from './bingo.js';

// Iconos dibujados en la barra inferior.
document.querySelectorAll('.barra a').forEach(a => a.querySelector('span')?.replaceWith(icono(a.dataset.ruta, { tam: 26 })));

const contenedor = document.getElementById('app');

function vistaInicio(datos) {
  const n = numCambios();
  const tarjeta = (href, dibujo, texto, detalle) => el('a', { href, class: 'inicio__tarjeta' },
    icono(dibujo, { tam: 48 }), el('span', {}, el('strong', {}, texto), detalle ? el('small', {}, detalle) : null));
  return el('section', { class: 'inicio' },
    el('div', { class: 'inicio__portada' },
      escenaPista(),
      el('div', { class: 'inicio__cabecera' },
        el('img', { class: 'inicio__logo', src: 'img/logo-colegio.webp', alt: 'Logotipo del CEIP Nuestra Señora de la Oliva', width: 72, height: 71 }),
        el('div', {},
          el('h2', {}, 'Educación Física'),
          el('p', {}, `${datos.juegos.length} juegos en ${datos.sdas.length} SDA`)))),
    n ? el('p', { class: 'aviso aviso--cambios' }, `Tienes ${n} ${n === 1 ? 'cambio' : 'cambios'} sin publicar · `, el('a', { href: '#/herramientas/datos' }, 'Exportar')) : null,
    el('div', { class: 'inicio__tarjetas' },
      tarjeta('#/juegos', 'pelota', 'Buscar juegos', 'Por material, tipo o SDA'),
      tarjeta('#/sda', 'montana', 'Ver las SDA', 'Sesiones y recursos'),
      tarjeta('#/herramientas/temporizador', 'cronometro', 'Temporizador', 'Cuenta atrás e intervalos'),
      tarjeta('#/herramientas/azar', 'dado', 'Juego al azar', 'Sin repetir'),
      tarjeta('#/evaluacion', 'evaluacion', 'Evaluación', 'Notas por criterio (CE)'),
      tarjeta('#/juegos?fav=1', 'estrella', '★ Mis favoritos', (f => `${f} ${f === 1 ? 'juego' : 'juegos'}`)(numFavoritos(datos.juegos))),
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
  ruta(/^\/evaluacion$/, 'evaluacion', query => conPin(repintar => vistaEvaluacion(datos, repintar, query)));
  ruta(/^\/evaluacion\/rapida$/, 'evaluacion', query => conPin(repintar => vistaEvaluacionRapida(datos, query, repintar)));
  ruta(/^\/herramientas$/, 'herramientas', () => vistaHerramientas());
  ruta(/^\/herramientas\/temporizador$/, 'herramientas', () => vistaTemporizador());
  ruta(/^\/herramientas\/equipos$/, 'herramientas', query => vistaEquipos(query));
  ruta(/^\/herramientas\/alumno-azar$/, 'herramientas', () => vistaAlumnoAzar());
  ruta(/^\/herramientas\/azar$/, 'herramientas', query => vistaAzar(datos, query));
  ruta(/^\/herramientas\/datos$/, 'herramientas', () => vistaDatos(datos));
  ruta(/^\/bingo$/, 'herramientas', () => vistaBingo(datos));
  ruta(/^\/bingo\/cartones$/, 'herramientas', () => vistaCartones(datos));

  iniciarRouter(contenedor, () =>
    el('section', {}, el('p', { class: 'aviso' }, 'Página no encontrada.'), el('a', { href: '#/' }, 'Ir a Inicio')));
}

iniciar();
registrarSW();
