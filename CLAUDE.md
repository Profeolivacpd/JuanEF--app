# CLAUDE.md — App de Educación Física (eff-app)

## Qué es
PWA para el maestro de EF (6º de Primaria).
- En pista: consulta en el móvil.
- En aula: proyección en pizarra digital.
- Sin cuentas ni servidor.
- Referencia funcional: patioactivo.com, sin copiar nada de ella.

## Stack
- HTML + CSS + JS sin frameworks, módulos ES. Sin npm, sin compilación, sin dependencias externas.
- Datos en `/data` (`juegos.json`, `sda.json`).
- Favoritos, ajustes y listas de alumnado en `localStorage`.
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
| recursos | `[{tipo: "tecnologico"\|"plan_lector", titulo, url, sesion, descripcion}]` |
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
