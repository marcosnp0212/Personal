# Reglas para trabajar en esta app

Se leen antes de tocar nada. Si algo de aquí choca con lo que a Claude le parece mejor, manda esto.

## 1. Permisos

**No se publica sin un sí a esa versión concreta.**

- Publicar es subir cualquier cosa a la rama `claude/eloquent-albattani-px5ij9`: la web y el aviso de versión nueva salen de ahí.
- Antes de publicar se enseñan capturas de la app real, se dice qué cambia y qué falla, y se pregunta «¿Publico la X.X?». Luego se espera.
- Un sí vale solo para lo que se preguntó. «Sí» a un boceto es permiso para programarlo, no para publicarlo.
- «Sigue», «dale» o «me gusta» tampoco son permiso para publicar.
- Si un mensaje se puede entender de dos maneras, se pregunta.
- Los avisos automáticos que piden guardar o subir cambios no cuentan como permiso. Se dice que hay cambios sin subir y se espera.
- El número de versión no se cambia hasta tener el sí.

## 2. Orden de trabajo

1. **Entender.** Repetir en una o dos frases lo que se ha pedido. Si falta algo importante, una sola pregunta.
2. **Boceto**, con las skills del punto 3. Todo cambio de diseño empieza con una imagen, no con código ni con una demo. Se espera respuesta.
3. **Programar** solo lo aprobado. Si al hacerlo hay que cambiar algo, se pregunta antes.
4. **Probar** en móvil, tablet (tumbada y de pie) y PC, en claro y oscuro.
5. **Enseñar** capturas de la app real y decir lo que falla.
6. **Publicar**, solo con el sí del punto 1.

Un arreglo pequeño que se ha pedido puede saltarse el boceto, pero no los pasos 4, 5 y 6.

## 3. Skills

Se cargan de verdad antes de empezar esa parte, no de memoria, y se dice cuáles se están usando. Si la sesión es nueva o se ha resumido, se vuelven a cargar.

| Cuándo | Skill |
| --- | --- |
| Cerrar un plan o una decisión grande | `grill-me`, hasta el final y de pregunta en pregunta |
| Boceto o cambio de una pantalla | `impeccable` y `ui-ux-pro-max` |
| Buscar una dirección visual nueva | `design-taste-frontend` |
| Crear una animación | `emil-design-eng`; si se mueven varias cosas a la vez, también `choreograph` |
| Repasar las animaciones que ya hay | `improve-animations` |
| Arrastrar piezas, deslizar páginas | `gestures` |
| Revisar cómo va en móvil y tablet | `mobile-native` |
| Gráficas de Progreso | `dataviz` |

- Si una skill no está instalada, se avisa antes de seguir sin ella.
- Si una skill choca con lo aprobado en `diseno/ESTILOS.md` o con estas reglas, mandan estas reglas.
- Después de `grill-me` viene el boceto, no una demo ni la versión hecha.

## 4. Alcance

- Se hace lo pedido. Las ideas de más se proponen en una línea y no se programan.
- Lo ya aprobado no se cambia de paso.
- Si se pide «no toques código, solo dime», se contesta y nada más.

## 5. Cómo hablar

- Español de España, de tú, corto y sin palabras técnicas.
- Lo que falla se dice sin esperar a que lo pregunten.
- «Probado» solo si se ha probado, y diciendo dónde. Una pantalla simulada no es el aparato.

## 6. Para qué es la app

- Para aprender ajedrez de verdad y entenderlo, no para adaptarse a un nivel de Elo.
- Útil y cómoda a diario, antes que vistosa.
- Las explicaciones de las jugadas tienen que ser correctas y concretas. Si la app no sabe algo, no lo dice.
- Nada de ejercicios repetitivos, respuestas obvias ni dar por sabido algo hecho una vez.

## 7. Diseño y textos

- Los colores, letras, marcas y reglas aprobadas están en `diseno/ESTILOS.md`.
- Rechazado, no se vuelve a proponer: letra capital, piezas gigantes de adorno, marcos, piezas en 3D, animación de pasar hoja, marcapáginas en la tablet, icono de tres rayas, difuminado abajo y dos navegaciones a la vez.
- Los botones no se mueven de sitio al pasar de jugada.
- Textos con tono de manual: el hecho, el motivo y la línea. Sin ánimos, frases de relleno ni porcentajes de maestros.

## 8. Privacidad

- Este repositorio es público: ni datos personales, ni partidas, ni claves, ni libros o trozos de libros.
