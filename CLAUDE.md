# CLAUDE.md — App de Educación Física (eff-app)

## Qué es
PWA para el maestro de EF (6º de Primaria).
- En pista: consulta en el móvil.
- En aula: proyección en pizarra digital.
- Sin cuentas ni servidor.
- Referencia funcional: patioactivo.com, sin copiar nada de ella.

## Stack
- HTML + CSS + JS sin frameworks, módulos ES. Sin npm, sin compilación, sin dependencias externas.
- Datos en `/data` (`juegos.json`, `sda.json`, `criterios.json` con los 14 CE oficiales, sin modificar).
- Favoritos, ajustes y listas de alumnado en `localStorage` (`eff.listasAlumnado` con nombre, nivel 1–3 y género M/F; `eff.alumnadoHoy` faltas del día; `eff.indumentaria` registro {fecha, lista, alumno}; `eff.evaluacion` notas por CE {lista, alumno, ce, nota 1–10, fecha, sda, instrumento}; `eff.copiaEvaluacion` fecha de la última copia). "Borrar datos del alumnado" borra todo eso. Favoritos en `eff.favoritos` (ids) y valoraciones de juegos en `eff.valoraciones` ({id, juego, valor si|no, nota, fecha}): no se borran con eso y van en la copia de seguridad de Evaluación. PIN de Evaluación en `eff.pin` (solo hash SHA-256 con sal; no cifra los datos) y `eff.pinBloqueo`; «He olvidado el PIN» borra notas y PIN. Bingo navideño (`#/bingo`, cartones en `#/bingo/cartones`): bolas y retos en `data/bingo.json` (para cambiar un reto basta con editarlo); la partida en curso en `eff.bingo` ({salidas: [ids]}).
- Service worker: app y fichas offline; vídeos solo con conexión.
- Despliegue: GitHub Pages.

## Alcance v1
- Banco de juegos con fichas legibles en móvil.
- Buscador y filtros: curso, tipo, espacio, material, SDA, con vídeo. **Sin duración.**
- Vista por SDA.
- Favoritos.
- Herramientas: temporizador con sonido y vibración, equipos equilibrados desde lista pegada, juego al azar.
- Generador de sesiones con las fases motivación, activación, aplicación y conclusión.
- Modo proyección (`#/proyectar/<id>`): SDA entera con flechas, vídeo grande y reglas en letra grande (usa el campo `reglas` del juego como resumen).
- Alta/edición de fichas + importar/exportar JSON y CSV.

## Vídeos
- Instagram es la plataforma preferida: incrustar con la URL `/embed` solo al pulsar "Reproducir", con botón de respaldo "Abrir en Instagram".
- YouTube con `youtube-nocookie.com`.
- Drive/otros: botón que abre en pestaña nueva.
- Sin conexión: aviso claro.
- No guardar vídeos en el repo.

## Importación (desde /fichas-origen/, excluida de Git)
- Nunca inventar contenido ni códigos curriculares; campos ausentes, vacíos.
- `origen: "propia"`, `revisado: false`.
- Juegos de Estructuración/Exploración → `fase: "activacion"`.
- Actividades no motoras → `recursos` de la SDA.
- Informe en `/docs/informe-importacion.md`.

## Diseño
- Móvil primero, objetivos táctiles ≥ 48 px, alto contraste para el sol, modo oscuro, WCAG AA.
- Barra inferior: Inicio, Juegos, SDA, Sesión, Herramientas.
- Dentro de cada SDA, pestañas: Juegos, Recursos tecnológicos, Plan lector.
- Texto de datos siempre escapado (textContent), nunca innerHTML con datos.

## Privacidad
- Los nombres del alumnado nunca salen del dispositivo. Sin analítica.
- Botón "Borrar datos del alumnado".

## Fases
1. Estructura + modelo + listado.
2. Importación.
3. Buscador, filtros y vista SDA.
4. Proyección.
5. Herramientas.
6. Generador de sesiones.
7. Formulario + PWA + despliegue.

Plan antes de cada fase y esperar OK. Commit al terminar cada fase.

## Edición de juegos → exportar → publicar
1. Editar: "Editar" en la ficha o "+ Nuevo juego" en Juegos. Id nuevo: `<sda>-n<número>` (o `libre-n<número>` sin SDA).
2. Los cambios (altas, ediciones, borrados) se guardan en `localStorage` (`eff.cambiosJuegos`) como capa sobre `data/juegos.json`; toda la app usa los datos efectivos. Inicio avisa: "Tienes N cambios sin publicar · Exportar".
3. Exportar: Herramientas → Datos → "Exportar juegos.json" (todos los juegos con los cambios). CSV para Excel: `;`, UTF-8 con BOM, listas con " | ", vídeos en `videos_url`/`videos_titulo`.
4. Publicar: sustituir `data/juegos.json` por el exportado, commit y push. Al cargar la versión publicada, la capa local se vacía sola (los cambios ya coinciden).
5. Importar JSON o CSV: vista previa (nuevos, modificados, errores por fila) y "Aplicar" a la capa local. La fila `id = ejemplo` de la plantilla se ignora.
- Service worker (`sw.js`): si cambia el código de la app (HTML, CSS, JS, iconos), subir `VERSION` para que salga "Hay una versión nueva · Recargar". Los datos van con red primero y no lo necesitan. Al añadir un archivo JS, añadirlo a `SHELL`.
- Rutas siempre relativas: se publica en `/ef-app/`.

## Modelo de datos

### sda.json — array de objetos
| Campo | Tipo |
|---|---|
| id | string (`sda1`) |
| titulo | string |
| cursos | number[] |
| trimestre | 1–3 |
| temporalizacion | string |
| num_sesiones | number |
| criterios_evaluacion | `[{codigo, texto}]` (todos los de la ficha) |
| metodologia | string |
| producto_final | string |
| producto_final_url | string opcional (archivo propio en `recursos/`, p. ej. el PDF del pasaporte; la vista de la SDA muestra "Abrir pasaporte (PDF para imprimir)") |
| recursos | `[{tipo: "tecnologico"\|"plan_lector", titulo, url, sesion, descripcion}]` (`url`: web `https://…` o ruta propia de la app como `#/bingo`) |
| descripcion | string |
| archivo_origen | string |

### juegos.json — array de objetos
| Campo | Tipo |
|---|---|
| id | string (`sda1-01`) |
| nombre | string |
| sda_id | string o null |
| sesion | number o null |
| fase | `"motivacion"\|"activacion"\|"aplicacion"\|"conclusion"` |
| orden | number |
| cursos | number[] |
| tipo | motor \| cooperativo \| pausa activa \| deporte alternativo \| popular/autóctono andaluz \| vuelta a la calma |
| espacio | string |
| alumnos_min, alumnos_max | number o null |
| material | string[] |
| organizacion | string |
| desarrollo | string |
| reglas | string[] (frases sacadas del texto de la ficha; puede ir vacío) |
| variantes | string[] |
| adaptaciones_neae | string |
| videos | `[{url, titulo, plataforma: "instagram"\|"youtube"\|"drive"\|"otro"}]` |
| imagen_ficha | string |
| origen | `"propia"\|"ejemplo"` |
| revisado | boolean |
| etiquetas | string[] opcional (palabras clave; el generador de sesiones las prioriza al buscar por objetivo; se editarán con el formulario de la fase 7) |

Sin `duracion_min`, sin competencias ni saberes.

Notas:
- La ficha muestra "Reglas" como lista después de Desarrollo, solo si hay alguna.
- El modo proyección (fase 4) usará `reglas` como resumen en letra grande.
- Una sesión puede no tener juegos (p. ej. la 11 de la SDA 1 solo tiene un Kahoot en `sda.recursos`).
