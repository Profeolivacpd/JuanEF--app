// Notas de evaluación por criterio (solo en este dispositivo, localStorage).
// Cada nota: { id, lista, alumno, ce, nota (1–10), fecha (AAAA-MM-DD), sda, instrumento }.
export const CLAVE_NOTAS = 'eff.evaluacion';
export const CLAVE_COPIA = 'eff.copiaEvaluacion'; // fecha ISO de la última copia de seguridad exportada

export function leerNotas() {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE_NOTAS));
    return Array.isArray(v) ? v.filter(n => n && n.id && n.alumno && n.ce && Number.isFinite(Number(n.nota))) : [];
  } catch { return []; }
}
export const guardarNotas = notas => localStorage.setItem(CLAVE_NOTAS, JSON.stringify(notas));

export const notasDeAlumno = (lista, alumno) => leerNotas().filter(n => n.lista === lista && n.alumno === alumno);

export function borrarNotasDeAlumno(lista, alumno) {
  guardarNotas(leerNotas().filter(n => !(n.lista === lista && n.alumno === alumno)));
}

// Si cambia el nombre de un alumno o de una lista, sus notas le siguen.
export function renombrarAlumno(lista, antes, despues) {
  if (!antes || !despues || antes === despues) return;
  const notas = leerNotas();
  if (!notas.some(n => n.lista === lista && n.alumno === antes)) return;
  guardarNotas(notas.map(n => (n.lista === lista && n.alumno === antes ? { ...n, alumno: despues } : n)));
}
export function renombrarLista(antes, despues) {
  if (!antes || antes === despues) return;
  const notas = leerNotas();
  if (!notas.some(n => n.lista === antes)) return;
  guardarNotas(notas.map(n => (n.lista === antes ? { ...n, lista: despues } : n)));
}

export function borrarNotas() {
  localStorage.removeItem(CLAVE_NOTAS);
  localStorage.removeItem(CLAVE_COPIA);
}
