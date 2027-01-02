# Hoja de estilos del rediseño

Diseño aprobado en bocetos. Todavía no está programado en la app.

## Colores
| Nombre | Valor | Significado |
|---|---|---|
| Página y casilla clara | `#ebe1cf` | Fondo |
| Tinta | `#211c17` | Texto, bordes |
| Texto secundario | `#5d5347` | Ayudas |
| Casilla oscura | `#a9aa96` | Tablero |
| Amarillo | `#cf922a` | La jugada |
| Verde | `#2f5d56` | Lo bueno, lo que se toca |
| Rojo | `#a8432a` | Error, amenaza, jaque |
| Azul | `#7d93ab` oscura, `#b7c3cf` clara | La idea que se lee |
| Morado | `#7a4a86` | Lo que dibuja el usuario |

Casilla de salida: color mezclado con la página, sin transparencia (48 %; verde 68 %; jaque 60 %).

## Letra
Newsreader 500 en títulos y jugada destacada. Literata en texto, botones y notación. Mínimo 14 px. Piezas Merida.

## Tablero (casilla de 10 unidades)
- Coordenadas siempre fuera. Borde del tablero de 1,5 px.
- Jugada: salida teñida, llegada con borde de 0,65 por dentro.
- Flechas de 0,95, siempre encima de las piezas. Verde ataca, roja amenaza.
- Sellos de radio 2,4 en la esquina superior derecha (centro 8,1 / 2; en la columna h 7,55 y en la fila de arriba 2,45). Signo centrado por su tinta, no por su caja.
- Pieza elegida: puntos verdes y esquinas en las capturas. Sin aros.
- Mate: el rey salta (360 ms), se tiñe su casilla y aparece «#». Verde si gana el usuario, rojo si pierde.
- Mover: levantar 160 ms y soltar 170 ms, `cubic-bezier(.23,1,.32,1)`. Con movimiento reducido, sin salto.
- Clavada: flecha y línea a trozos hasta la pieza de detrás.
- Casilla clave: azul con el nombre dentro. Zona, peón débil o columna abierta: azul.

## Reglas
- El tablero solo enseña lo que dice la frase que se toca, una idea cada vez.
- Jugando, ninguna casilla de color mientras se piensa: la última jugada va escrita junto al nombre (tocarla la marca un momento). Color solo con jaque, aviso, pista o mate. En ejercicios, nada hasta responder.
- «Interesante» (!?) solo si lo dice un libro o lo marca el usuario. No se inventa.
- Los botones no se mueven al responder ni al pasar de jugada.
- Un solo botón verde por pantalla. Zona táctil mínima de 44 px.
- Móvil sin barra inferior: óvalo con el número, que abre el índice. Tableta a doble página, sin marcapáginas.
- Dibujos del usuario: se guardan en cursos, libros y partidas; se borran en los ejercicios.

## Repaso de partida, de arriba abajo
Tira de jugadas, barra de ventaja pegada al tablero, tablero, explicación, gráfica, óvalo. Tocar la jugada activa abre la lista completa.

## Pantallas del móvil (aprobadas)
- **Hoy**: fecha, tablero grande con lo que toca, botón «Empezar» con los minutos, y debajo el resto del día en líneas. Al terminar, la portada cambia a un reto de sus partidas («Aquí ibas ganando») y cosas opcionales. Solo aquí van las cinco secciones abajo: Libros, Ejercicios, Partidas, Jugar, Progreso.
- **Partidas**: «La última» con tablero y «Repasar»; debajo, lista por días. Cada fila: peón del color jugado, rival, apertura, curva (verde por encima, gris por debajo) y 1, ½ o 0. Sin rojo y sin contar errores.
- **Libros**: «Leyendo» con portada y «Seguir»; debajo, «Mis cursos» y «Mi biblioteca», que se deslizan de lado. Portada de tela lisa con la posición que define el libro abajo; si no tiene, solo el título.
- **Jugar**: los seis rivales como piezas en una fila del tablero, color, ayuda, «En chess.com» y «Empezar»; debajo, «Desde tus partidas». Una partida a medias sale arriba del todo.
- **Jugando**: rival con su jugada, tablero, «Tú» con la tuya; solo se enseña la ventaja de material. El texto aparece debajo cuando hay algo que decir. Pista, Amenaza, Deshacer, Rendirse. El aviso salta antes de que conteste el rival y no dice la buena: «Jugarla igual» o «Pensar otra». El óvalo abre la lista de jugadas.
- **Progreso**: pestañas Resumen, Partidas, Errores y Aperturas; arriba, mes, año o todo. Resumen en frases sacadas de los datos, con barra de ganadas. Junto a cada porcentaje, cuántas partidas son. Nunca resultados como «1 1 0 1».

## Tableta (boceto, sin probar en el aparato)
- Siempre a dos páginas. Con tablero: tablero a la izquierda, texto y botones a la derecha, óvalo abajo a la derecha.
- **Partidas**: lista a la izquierda; la partida tocada se ve a la derecha.
- **Libros**: el que se está leyendo a la izquierda; cursos y biblioteca a la derecha.
- **Jugando y repaso**: la lista de jugadas va a la vista en la página derecha, sin colores mientras se juega.
- **Progreso**: pestañas en la página izquierda; el contenido sigue en la derecha.

## Pendiente de arreglar al programar
- Una partida añadida a mano y luego traída de chess.com se guarda dos veces. Reconocerla por jugadas y nombres también al importar, y quitar las repetidas.
- Progreso: las partidas ganadas yendo por debajo se llaman «Ibas perdiendo y ganaste», no «remontaste»: pueden ser por tiempo o abandono, y la app no guarda cómo acabaron.

## Versión 4.1
- Una sola navegación en todas las pantallas, Hoy incluida: el óvalo dice dónde estás y abre el índice. A los lados, volver o pasar jugadas y páginas.
- Lector: un solo tablero, fijo arriba (a la derecha en pantalla ancha). Lo mueven las jugadas del texto, las flechas y la mano. Los diagramas del texto no se mueven ni se insertan tableros.
- Sin difuminados: la barra inferior es lisa.
- Los avisos dicen el hecho, sin animar ni reñir.

## Textos
- Tono de manual: el hecho, el motivo y la línea. Sin ánimos, metáforas, coletillas ni consejos que valgan para cualquier posición.
- Si una frase no cambia lo que se sabe de la posición, no se pone.
