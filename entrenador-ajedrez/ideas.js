/* Lo que hay que entender de cada apertura: qué se busca después y preguntas sobre el porqué.
   q = [línea del curso, medias jugadas ya hechas, pregunta, respuesta buena, mala, mala, explicación] */
const IDEAS={
ita:{p:['Enroca pronto y lleva la torre a e1.','Tu golpe en el centro es d4. Prepáralo con c3 y dalo cuando e4 esté defendido.','El caballo de b1 va por d2 y f1 hasta g3: así llega al ataque.'],q:[
[0,5,'¿A qué apunta tu alfil de c4?','A f7, que al principio solo la defiende el rey','A e6, donde irá siempre su alfil','A g8, para capturar el caballo','Por eso tantos ataques de la italiana pasan por f7: otra pieza más mirando ahí y el rey tiene problemas.'],
[0,7,'¿Para qué juegas c3?','Para preparar d4 y ocupar el centro con peones','Para defender el peón de b2','Para sacar la dama por b3 cuanto antes','Si después capturan en d4, recapturas con el peón de c3 y conservas el centro.'],
[1,6,'Acaba de jugar …Cf6. ¿Por qué ahora puedes ir a g5 con el caballo?','Porque su dama ya no vigila g5, y alfil y caballo atacan f7','Porque amenaza capturar la dama','Porque gana el peón de e5','El caballo de f6 tapa la diagonal de la dama. Antes, en g5 te lo capturaba.']]},
lon:{p:['Monta la pirámide: peones en c3, d4 y e3.','Lleva un caballo a e5 cuando puedas y apóyalo con f4.','Con el alfil en d3 miras a h7: por ahí llega el ataque.'],q:[
[0,3,'¿Por qué sacas el alfil antes de jugar e3?','Porque con e3 se quedaría encerrado','Porque desde f4 da jaque','Porque así defiende d4','El peón de e3 tapa la diagonal del alfil de c1. Primero fuera el alfil y luego la pirámide.'],
[0,7,'¿Qué hace c3?','Sostiene d4: si capturan, sigues con un peón en el centro','Prepara el enroque largo','Ataca el peón de c5','Es la base de la pirámide: d4 queda defendido por dos peones.'],
[0,13,'Si captura en g3 con el alfil, ¿qué haces?','Recapturo con el peón de h y mi torre gana la columna h','Recapturo con el peón de f para abrir la columna f','Dejo el alfil y enroco','La torre de h1 se pone a mirar a h7 sin haberse movido. Con el peón de f debilitarías e3 y tu rey.']]},
gdd:{p:['Presiona d5 con Cc3 y Ag5.','Recupera el peón de c4 con el alfil y enroca.','Pon una torre en la columna c en cuanto se abra.'],q:[
[1,3,'¿Estás regalando el peón de c4?','No: si lo captura, lo recupero y mando en el centro','Sí, a cambio de un ataque directo al rey','Sí, porque es un peón que molesta','El negro casi nunca puede conservarlo. Si lo intenta con …b5, a4 rompe su cadena.'],
[0,5,'¿Qué consigue e3?','Abre el alfil de f1, que pasa a atacar c4','Defiende mi peón de c4','Impide que el rival enroque','El alfil recuperará el peón y quedará en una buena casilla.'],
[1,7,'¿Qué hace el alfil en g5?','Clava el caballo de f6, que defiende d5','Ataca el peón de e6','Amenaza mate','Si el caballo se mueve, cae la dama. Un defensor clavado defiende peor.']]},
vie:{p:['Juega f4 para romper el centro, sin permitir el jaque de la dama en h4.','Desarrolla con Cf3 y el alfil a c4 o d3, y enroca corto.','Si se abre la columna f, tu torre va ahí.'],q:[
[0,3,'¿Qué ventaja tiene sacar primero este caballo?','Deja libre el peón de f para jugar f4','Ataca el peón de e5','Prepara un mate rápido con la dama','Con el caballo en f3, el peón de f queda tapado.'],
[1,6,'Ha capturado en f4. ¿Qué es lo mejor?','e5: echo al caballo, que no tiene casilla buena','Dh5: amenazo mate','d3: defiendo e4','Ataca el caballo con un peón y casi siempre tiene que volver a g8. Dh5 pierde la dama por el caballo de f6.'],
[0,9,'Además de desarrollar, ¿qué evita Cf3?','El jaque de la dama en h4','Que el rival enroque','Que capture en c3','Has movido el peón de f, así que la diagonal de h4 a e1 está abierta.']]},
cs:{p:['Busca dos peones juntos en el centro: d4 con e4 o con e5.','Desarrolla con Cf3 y el alfil a d3 o c4, y enroca.','Si te queda un peón aislado en d4, juega activo y no cambies piezas sin motivo.'],q:[
[0,3,'¿Para qué juegas c3?','Para jugar d4 y recapturar con el peón','Para defender b4','Para dar jaque con la dama en a4','Así, si cambia en d4, sigues teniendo un peón en el centro.'],
[1,4,'El caballo ataca e4. ¿Qué es lo mejor?','e5: avanzo y le hago mover el caballo otra vez','f3: defiendo el peón','Dejo el peón y saco el alfil','Ganas espacio y una jugada. f3 aguanta, pero le quita la mejor casilla a tu caballo.'],
[0,7,'¿Por qué no puedes atacar su dama con Cc3?','Porque mi peón ocupa c3','Porque el caballo está clavado','Porque la dama defiende c3','Es el precio de jugar c3. A cambio tienes el centro.']]},
cd:{p:['En la francesa y la Caro-Kann, el peón de e5 te da espacio en el lado del rey: ataca por ahí.','Cuida d4: es la base de tu cadena.','En la escandinava, gana jugadas atacando la dama.'],q:[
[0,5,'¿Qué pieza rival queda encerrada?','El alfil de c8, detrás de su peón de e6','La dama','La torre de h8','Es el gran problema de la francesa: ese alfil tarda mucho en salir.'],
[0,6,'¿Qué ataca …c5 y cómo respondes?','Ataca d4, y lo sostengo con c3','Ataca e5, y lo sostengo con f4','Ataca d4, y capturo siempre en c5','Si cae d4, también se queda sin apoyo e5.'],
[2,5,'¿Qué ganas con Cc3?','Una jugada: saco una pieza y su dama tiene que moverse','La dama','El peón de d5','Desarrollar atacando es lo mejor que se puede hacer en la apertura.']]},
sic:{p:['Pon una torre en la columna c y presiona por ahí.','En el dragón, el alfil de g7 es tu mejor pieza: no lo cambies a la ligera.','La ruptura …d5 suele liberarte: búscala cuando esté bien apoyada.'],q:[
[1,2,'¿Qué controla tu peón de c5?','La casilla d4, para que no monte el centro gratis','La casilla e4','La casilla e5','Si juega d4, le cambias un peón lateral por uno central.'],
[1,6,'¿Qué consigues con este cambio?','Cambiar un peón lateral por uno central','Ganar un peón','Abrir la columna d para mi torre','Te quedas con dos peones centrales contra uno, y con la columna c medio abierta.'],
[1,10,'¿Adónde va tu alfil de f8?','A g7, en la gran diagonal','A b4, a clavar el caballo','A e7, a tapar la columna','Para eso era …g6. Desde g7 mira a d4 y al flanco de dama.']]},
e5:{p:['Casillas naturales: caballos a c6 y f6, alfil a c5 o e7, y enroque.','Busca …d5: si lo consigues sin perder nada, ya no tienes problemas.','Si saca la dama pronto, desarrolla atacándola.'],q:[
[1,3,'¿Qué amenaza la dama en h5?','Capturar en e5 con jaque','Mate en f7 en la siguiente jugada','Ganar gratis el peón de h7','El mate en f7 necesita otra pieza que apoye. Ahora mismo, el problema es e5.'],
[1,5,'Ahora ha sacado el alfil. ¿Qué amenaza?','Mate en f7: la dama entra apoyada por el alfil','Capturar el caballo de c6','Nada: puedo enrocar','Por eso juegas …g6: tapas a la dama y la atacas.'],
[2,5,'¿Amenaza ya ganar el peón de e5?','No: si captura en c6 y luego en e5, lo recupero con …Dd4','Sí, tengo que defenderlo ya','Sí, y además con jaque','La dama en d4 ataca a la vez el caballo de e5 y el peón de e4.']]},
car:{p:['Saca el alfil de c8 antes de jugar …e6.','Tu golpe contra el centro es …c5.','Tu estructura es sólida: no tengas miedo a llegar al final.'],q:[
[0,2,'¿Para qué juegas …c6?','Para apoyar …d5 con un peón','Para sacar la dama y dar jaque','Para que no pueda jugar d4','Si captura en d5, recapturas con el peón de c y sigues con uno en el centro.'],
[0,6,'¿Qué has mejorado frente a la francesa?','Mi alfil de c8 ya está fuera de la cadena de peones','Tengo un peón más','Puedo enrocar ya','En la francesa ese alfil se queda detrás de e6.'],
[1,11,'¿Qué quiere con h4?','Jugar h5 y atrapar mi alfil','Enrocar corto','Abrir su alfil de c1','Por eso respondes …h6: le dejas al alfil la casilla h7.']]},
d4:{p:['Desarrolla y enroca sin prisa.','Tu ruptura es …c5: ataca d4 cuando estés listo.','El alfil de c8 es tu pieza difícil: búscale b7.'],q:[
[0,4,'¿Por qué sostienes d5 en vez de capturar en c4?','Porque capturar le deja el centro a él','Porque capturar pierde la dama','Porque el peón está clavado','Se puede capturar, pero entonces él juega e4 o e3 y recupera el peón con buen centro.'],
[0,8,'¿Qué resuelve …Ae7?','El caballo de f6 deja de estar clavado','Gana el alfil de g5','Defiende el peón de d5','Con el alfil en medio, si el caballo se mueve ya no pierdes la dama.'],
[1,10,'¿Puede capturar gratis en d5 con el caballo?','No: capturo con el mío y, si toma la dama, tengo …Ab4+','Sí, porque mi caballo está clavado','Sí, y además amenaza mate','Es la trampa del elefante: solo puede tapar con su dama y acabas con una pieza de más.']]}};
