// Carga de datos (/data) y almacenamiento local.
// Listas de alumnado, sesión y cambios de juegos en localStorage.
import { aplicarCapa } from './cambios.js';

async function cargarJSON(ruta) {
  const resp = await fetch(ruta, { cache: 'no-cache' });
  if (!resp.ok) throw new Error(`No se pudo cargar ${ruta} (error ${resp.status}).`);
  try {
    return await resp.json();
  } catch {
    throw new Error(`El archivo ${ruta} no es un JSON válido.`);
  }
}

export async function cargarDatos() {
  const [juegos, sdas] = await Promise.all([
    cargarJSON('data/juegos.json'),
    cargarJSON('data/sda.json'),
  ]);
  if (!Array.isArray(juegos) || !Array.isArray(sdas)) {
    throw new Error('Los datos no tienen el formato esperado (deben ser listas).');
  }
  // juegos.json tal cual en «base»; «juegos» lleva además los cambios locales (js/cambios.js).
  const datos = { base: juegos, juegos, sdas };
  aplicarCapa(datos);
  return datos;
}
