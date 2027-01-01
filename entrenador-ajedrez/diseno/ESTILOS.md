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
- Jugando, solo última jugada y jaque. En ejercicios, nada hasta responder.
- «Interesante» (!?) solo si lo dice un libro o lo marca el usuario. No se inventa.
- Los botones no se mueven al responder ni al pasar de jugada.
- Un solo botón verde por pantalla. Zona táctil mínima de 44 px.
- Móvil sin barra inferior: óvalo con el número, que abre el índice. Tableta a doble página, sin marcapáginas.
- Dibujos del usuario: se guardan en cursos, libros y partidas; se borran en los ejercicios.

## Repaso de partida, de arriba abajo
Tira de jugadas, barra de ventaja pegada al tablero, tablero, explicación, gráfica, óvalo. Tocar la jugada activa abre la lista completa.
