# Entrenador de ajedrez, app para el móvil

App web instalable (iPhone y Android). Trae tus partidas de chess.com con su API pública, las revisa con Stockfish 18 en el propio móvil y convierte tus errores en ejercicios. Funciona sin conexión una vez abierta.

## Publicarla

Tiene que servirse por HTTPS. Con GitHub Pages: Settings → Pages → Deploy from a branch → elige la rama y `/ (root)`. Queda en `https://<usuario>.github.io/<repositorio>/entrenador-ajedrez/`.

## Instalarla

- iPhone: ábrela en Safari → Compartir → Añadir a pantalla de inicio. Hazlo antes de poner tus datos: la app instalada guarda los suyos aparte de Safari.
- Android: ábrela en Chrome → menú → Instalar aplicación.

## Datos

Se guardan solo en el dispositivo. En Ajustes hay copia de seguridad, que también sirve para traer los datos del artifact de Claude. La clave de API de Claude no va en la copia.

## Cambiar cosas

No hay que compilar nada salvo `claude.js`, que sale de `fuente/claude.mjs` con `npm install && npm run build`. Al publicar cambios, sube `V` en `sw.js`; si no, los móviles siguen con la versión guardada.

## Licencias

Stockfish 18 (GPLv3, de [stockfish.js](https://github.com/nmrugg/stockfish.js)), piezas de Colin M.L. Burnett (GPLv2+), chess.js (BSD), libro de aperturas de lichess-org/chess-openings (CC0), SDK de Anthropic (MIT).
