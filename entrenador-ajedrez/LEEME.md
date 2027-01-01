# Entrenador de ajedrez, app para el móvil

App Android nativa (carpeta `android/`) y web instalable. Trae tus partidas de chess.com con su API pública, las revisa con Stockfish 18 en el propio móvil y convierte tus errores en ejercicios. Funciona sin conexión una vez abierta.

## App Android

`android/` mete esta web en un APK. Las partidas las pide Android, así que no hace falta publicar nada. También acepta lo que compartas desde la app de chess.com.

Para compilar hacen falta JDK 17 o posterior, Gradle 8.13 o posterior y el SDK de Android (plataforma 34):

    cd android && gradle assembleRelease

La firma va en `android/firma/`, que no se sube al repositorio. Hay que conservarla: Android solo actualiza la app si el APK nuevo lleva la misma firma. En cada versión sube `versionCode` y `versionName` en `app/build.gradle`, copia el APK a `descarga/ajedrez.apk` y pon los mismos números en `descarga/version.json`: la app lo mira al abrirse y ofrece la descarga. La dirección está en `DESCARGA`, en `app.js`, y lleva el nombre de la rama; si cambia la rama, hay que cambiarla antes de borrar la vieja.

La tarea de fondo (`Fondo.java`) mira cada hora si hay partidas nuevas y, entre las 18 y las 23 h, recuerda los ejercicios pendientes.

## Versión web

### Publicarla

Tiene que servirse por HTTPS. Con GitHub Pages: Settings → Pages → Deploy from a branch → elige la rama y `/ (root)`. Queda en `https://<usuario>.github.io/<repositorio>/entrenador-ajedrez/`.

### Instalarla

- iPhone: ábrela en Safari → Compartir → Añadir a pantalla de inicio. Hazlo antes de poner tus datos: la app instalada guarda los suyos aparte de Safari.
- Android: ábrela en Chrome → menú → Instalar aplicación.

## Datos

Se guardan solo en el dispositivo. En Ajustes hay copia de seguridad, que también sirve para traer los datos del artifact de Claude. La clave de API de Claude no va en la copia.

## Cambiar cosas

No hay que compilar nada salvo `claude.js`, que sale de `fuente/claude.mjs` con `npm install && npm run build`. Al publicar cambios, sube `V` en `sw.js`; si no, los móviles siguen con la versión guardada.

## Licencias

Stockfish 18 (GPLv3, de [stockfish.js](https://github.com/nmrugg/stockfish.js)), piezas de Colin M.L. Burnett (GPLv2+), chess.js (BSD), tipografía Plus Jakarta Sans (OFL 1.1, `jakarta-licencia.txt`), libro de aperturas de lichess-org/chess-openings (CC0), SDK de Anthropic (MIT).

## Explicaciones

`explica.js` convierte el análisis en palabras. Regla: solo se afirma lo que se puede comprobar con las reglas del juego o con la línea de Stockfish; si no hay nada demostrable, se enseña la idea del motor. Si cambian los textos, sube `VEX` en `app.js` y las partidas ya revisadas se vuelven a explicar al abrirlas.

## Aperturas

Las líneas de `cursos.js` son teoría de aperturas, no lo que se juega en un nivel concreto. Los cursos `zuk`, `sic`, `acel` y `d4` se han comparado con 112.000 partidas de maestros (los dos con 2350 o más, 2023-2026) sacadas de las [retransmisiones de Lichess](https://database.lichess.org/#broadcasts) (CC BY-SA 4.0), y todas las jugadas se han comprobado con Stockfish. Los porcentajes que aparecen en los textos salen de ahí.

Cada línea puede llevar un id fijo como tercer dato: es la clave del progreso, así que se puede cambiar el orden pero no el id.

## Móvil y PC con el mismo progreso

La versión de PC es esta misma carpeta servida como web (GitHub Pages desde la raíz de la rama): `https://marcosnp0212.github.io/Personal/entrenador-ajedrez/`. Al publicar cambios hay que subir `V` en `sw.js`.

`nube.js` guarda el progreso en un repositorio privado del usuario llamado `ajedrez-progreso`: un archivo por mes de partidas y `progreso.json` con ejercicios, aperturas y ajustes. Cada dispositivo usa su propia clave de GitHub limitada a ese repositorio (Contents: Read and write), que no sale de él. Antes de subir se juntan los dos lados; las reglas están en `junta`.

## Sesión diaria y cursos

`plan.js` tiene el temario y las reglas: qué se propone según el tiempo, racha, tema en el que conviene trabajar y nivel de los ejercicios. `etapas.txt` son 1.951 ejercicios de la [base de Lichess](https://database.lichess.org/#puzzles) (CC0), uno por línea: `etapa|posición|jugada anterior|solución|evaluación (#n = mate en n)|cómo sigue`. Van de fácil a difícil y el progreso se guarda por su orden: **no reordenar ni quitar líneas**, solo añadir etapas nuevas.

Cada día es `ajustes/dia-AAAA-MM-DD` y cada etapa `ajustes/et-<id>`; se comparten con `nube.js`. En Android, `Recordar.java` avisa a la hora habitual y a las 21:00 si falta la sesión.

`notacion.js` tiene las reglas de las etapas para leer y escribir jugadas: corrige lo escrito, lo dice con palabras y saca las posiciones de las partidas guardadas. Una etapa pide 16 respuestas rápidas de las últimas 20, en tres días distintos.

Pantallas de referencia: Redmi Note 15 Pro (unos 392 puntos de ancho) y Lenovo Tab P12 en vertical (920 × 1380) y horizontal (1472 × 828). En la tablet vertical el tablero ocupa todo el ancho.

Antes de avisar, `Recordar.java` mira en `ajedrez-progreso` si la sesión de hoy ya se hizo en otro dispositivo. Para eso la clave de GitHub se guarda también en los datos privados de la app.

## Informe, relojes y sonido
- `informe.js`: repaso rápido de las partidas antiguas (Stockfish a profundidad 10, resultados en `ajustes` como `inf-AAAA-MM`), informe y resumen de la semana. Cada frase exige un mínimo de casos; con pocos, no sale.
- Los relojes salen del `[%clk]` de chess.com (`ck`, en décimas, y `ct`). Los de partidas guardadas antes se piden una vez, un mes por consulta.
- `sonido.js`: sonidos fabricados al vuelo y vibración. Los ajustes, como el modo claro u oscuro, son de cada dispositivo.
- «¿Qué amenaza?» usa posiciones de tus partidas; lo que está en peligro se calcula con las reglas, y la jugada la juzga Stockfish.

## Qué cuenta como saber algo
- Líneas: cuatro niveles, y solo se sube cuando toca el repaso (1, 3 y 7 días). Fallar baja dos.
- Aperturas (`avCurso`): 40 % recordar líneas, 15 % ideas (`ideas.js`), 25 % jugar contra un rival que cambia y 20 % usarla en partidas reales.
- Etapas de ejercicios: 17 de las últimas 20 a la primera, tres días distintos y ejercicios de dificultad media; o un examen de 10 con 9 bien. Un tercio de cada tanda es de otras etapas y no se dice el tema.
- Finales: conseguidos tres días distintos.
- `ajustes/yo.rep` guarda las dos aperturas elegidas. No hay ninguna por defecto; al elegir, la sesión diaria incluye un paso de una u otra.
