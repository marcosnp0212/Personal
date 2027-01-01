/* Planes de medio juego. Cada uno empieza donde acaba una línea de tu apertura: [línea, título, idea, [[objetivo, código] ×3]].
   Código: letra inglesa de tu pieza + casilla (Ne5) o columna (Rc); P peón; O enrocado; -q sin la dama rival; M2 dos puntos de material más que al empezar; | cualquiera vale. */
const MEDIO={
gdd:[
['Aceptado: castiga …b5','Gana y simplifica','Vas a ganar una pieza. Con ventaja no hace falta atacar: pon tu rey a salvo, termina de sacar piezas y cambia todo lo que puedas.',[['Quédate con una pieza de más','M2'],['Enroca','O'],['Saca los dos caballos','Nf3+Nc3|Nf3+Nd2|Ne2+Nc3|Ne2+Nd2|Nh3+Nc3|Ne5']]],
['Rehusado','Ataque de minorías','Tienes dos peones contra tres en el lado de la dama. Avanza el tuyo de b hasta b5: cuando se cambie, a él le quedará un peón débil en c6 para siempre.',[['Enroca','O'],['Pon una torre detrás, en b1 o c1','Rb1|Rc1'],['Avanza el peón a b4 o más','Pb4|Pb5']]],
['Eslava','Prepara e4','Tu centro crece con el peón de e a e4. Antes, apóyalo con la dama y una torre: si avanza sin ayuda, se pierde.',[['Apoya con la dama en e2 o c2','Qe2|Qc2|Qb3'],['Trae una torre a d1 o e1','Rd1|Re1'],['Juega e4','Pe4|Pe5']]],
['Aceptado: si juega bien','Torres en las columnas abiertas','El centro se abre y la posición es igualada. Manda quien antes ponga las torres en c y d y saque el último alfil.',[['Una torre en la columna d','Rd'],['La otra en la columna c','Rc'],['Saca el alfil de c1','Bd2|Bb2|Be3|Bf4|Bg5']]],
['Si juega 2…Cf6','Espacio y ataque al rey','Tienes todo el centro. Avanza e5 para echar al caballo que defiende a su rey y apunta a h7 con dama y alfil.',[['Echa al caballo con e5','Pe5'],['Pon la dama donde ayude al ataque','Qc2|Qe2|Qe4|Qd3|Qg4|Qh5|Qf3'],['Activa una torre en e1 o d1','Re1|Rd1']]],
['Si clava con …Ab4','Saca tu alfil encerrado','Tu punto débil es el alfil de c1. Resuelve la tensión del centro y búscale salida, por b2 o por d2.',[['Pregunta a su alfil con a3','Pa3'],['Saca el alfil de c1','Bd2|Bb2|Be3|Bf4|Bg5|Ba3'],['Trae una torre al centro','Rd1|Re1|Rc1']]]],
acel:[
['El plan: enroque y …d5','Presión con tus alfiles','Ya has roto el centro. Ahora tus piezas viven mejor: el alfil a e6 o f5, las torres a d8 y b8, y el de g7 apunta a b2.',[['Saca el alfil de c8','Be6|Bf5|Bd7|Bb7|Ba6|Bg4'],['Una torre a d8, c8 o b8','Rd8|Rb8|Rc8'],['La otra también en el lado de la dama o el centro','Rd8+Rb8|Rd8+Rc8|Rb8+Rc8|Rd8+Re8|Rb8+Re8|Rc8+Re8|Rb8+Rd7|Rc8+Rd7']]],
['Si prepara el ataque con f3','Abre líneas contra su rey','Su rey sigue en el centro o irá a c1. La columna b y tu alfil de g7 apuntan justo ahí.',[['Torre a b8','Rb'],['Gana centro con …e5','Pe5|Pe4'],['Saca el alfil de c8','Be6|Bf5|Bd7|Bb7|Ba6']]],
['Contra 3.Ac4','Ataca el peón de d4','Los dos tenéis un peón en el centro, pero el suyo de d4 es fácil de atacar: alfil a g4 y caballo a f5.',[['Enroca','O'],['Alfil a g4 o e6','Bg4|Be6'],['Caballo a f5 o a5','Nf5|Na5']]],
['Si salta a g5 a por f7','Gana espacio','Ha perdido tiempo con el caballo y tú tienes el centro. Avánzalo y gana casillas para tus piezas.',[['Avanza en el lado de la dama','Pb6|Pb5|Pa6'],['Saca el alfil de c8','Bb7|Bd7|Ba6'],['Ocupa d4 con peón o caballo','Pd4|Nd4']]],
['Si captura con la dama','La columna c es tuya','Juego normal de siciliana: el peón de c ya no está y esa columna es para tu torre.',[['Saca el alfil de c8','Bb7|Bd7|Be6|Bg4|Bf5'],['Torre a c8','Rc'],['Expándete con …a6 o …b5','Pa6|Pb5|Pb6']]],
['Cerrada: 2.Cc3 y g3','Avanza por el lado de la dama','Él mira a tu rey y tú al lado de la dama. Tu alfil de g7 empuja y los peones abren camino con …b5.',[['Enroca','O'],['Torre a b8','Rb8'],['Avanza …b5','Pb5|Pb4']]],
['Contra 7.Ac4','Columna c y …b5','Tu ataque va por la columna c. Pon ahí una torre y echa al caballo de c3 con …b5.',[['Torre a c8','Rc'],['Avanza …b5','Pb5|Pb4'],['Cambia el caballo de d4 o lleva el tuyo a e5 o a5','Ne5|Na5|Nd4|Bc6']]],
['Contra la Alapin','Contra su centro','Su peón de e5 llega lejos pero necesita ayuda. Cámbialo o rodéalo y termina de sacar piezas.',[['Que no quede peón blanco en e5','*e5'],['Saca el alfil de c8','Bg4|Bf5|Be6|Bd7|Ba6|Bb7'],['Enroca','O']]],
['Contra 3.Ab5','Ataca la base del centro','Su cadena de peones se apoya en d4. Presiónala con dama, alfil y torre.',[['Dama a b6, a5 o c7','Qb6|Qa5|Qc7'],['Saca el alfil de c8','Bg4|Bf5|Be6|Bd7|Ba6'],['Una torre a c8, b8 o d8','Rc8|Rb8|Rd8']]],
['Maróczy: 5.c4, lo principal','Casillas oscuras','Él tiene más espacio, pero sus peones de c4 y e4 han dejado flojas c5, d4 y b4. Lleva ahí tus piezas: caballo a c5 y dama o torre a a5.',[['Caballo a c5','Nc5'],['Saca el alfil de c8','Be6|Bd7|Bg4'],['Dama o torre al lado de la dama','Qa5|Ra5|Rc8|Qc7']]]],
indr:[
['Contra el Londres','Rompe con …e5','El Londres es sólido pero lento. Saca el caballo a c6 y prepara …e5, que además molesta a su alfil.',[['Caballo a c6','Nc6'],['Saca el alfil de c8','Bf5|Be6|Bd7|Bg4'],['Avanza …e5','Pe5|Pe4']]],
['Clásica: ataque al rey','Todos los peones al rey','La posición más famosa de tu apertura. Él ataca por el lado de la dama y tú por el del rey, y tu ataque acaba en mate.',[['Avanza …f4','Pf4|Pf3'],['Sigue con …g5 o …h5','Pg5|Ph5|Pg4'],['Lleva una pieza al ataque','Nf6|Ng6|Rf6|Nf5|Rf7']]],
['Londres con c4','Prepara …e5','Tu ruptura es …e5. Ponle antes una torre detrás y así, al abrirse la columna, ya estás allí.',[['Torre a e8','Re8'],['Avanza …e5','Pe5|Pe4'],['Caballo a h5, e4 o f8','Nh5|Ne4|Nf8|Nc5|Ng4']]],
['Si solo juega e3 y Ad3','Rompe antes de que ataque','Quiere atacar a tu rey con calma. No se la des: caballo a c6 y golpe en el centro con …e5.',[['Caballo a c6','Nc6'],['Avanza …e5','Pe5|Pe4'],['Saca el alfil de c8','Bg4|Bf5|Be6|Bd7']]],
['Contra la Colle','Presiona e4','Has frenado su avance. Ahora todas tus piezas miran a e4: torre en e8 y alfil en b7.',[['Prepara la casilla con …b6 o …a5','Pb6|Pa5|Pb5'],['Alfil a b7','Bb7'],['Golpea con …d5, …c5 o cambiando en d4','Pd5|Pc5|Pd4|*d4']]],
['Si juega Cc3 y e4','Golpe con …e5','Tiene un centro grande y tú, una posición sin debilidades. Rompe con …e5 y coloca el caballo.',[['Avanza …e5','Pe5|Pe4'],['Dama a c7 o e7, o torre a e8','Qc7|Qe7|Re8'],['Caballo a c5, e5 o b6','Nc5|Ne5|Nb6|Nh5']]],
['Contra Ag5','Persigue al alfil','Su alfil se ha quedado sin casa buena. Échalo con los peones y cámbialo por tu caballo.',[['Pregunta con …h6','Ph6'],['Échalo con …g5','Pg5|Pg4'],['Caballo a h5 o torre a e8','Nh5|Re8']]],
['Contra f3','Los dos atacáis','Él enrocará largo y vendrá a por tu rey. Saca piezas deprisa y pon un caballo en c5.',[['Saca el caballo de b8','Nd7|Na6|Nc6'],['Llévalo a c5','Nc5'],['Saca el alfil de c8','Bd7|Bf5|Be6|Bg4']]],
['Contra g3','El caballo a c5','Has abierto la diagonal de tu alfil y la columna e. Pon el caballo en c5, sujétalo con …a5 y aprieta sobre e4.',[['Caballo a c5 o e5','Nc5|Ne5'],['Sujétalo con …a5','Pa5|Pa4'],['Juega …c6 o saca el alfil','Pc6|Bd7|Be6|Bg4']]],
['Contra 1.c4','Caballo a d4','Centro cerrado y juego tranquilo. Tu casilla es d4: mete ahí el caballo y saca el alfil.',[['Frena su avance con …a5 o …h6','Pa5|Ph6'],['Caballo a d4','Nd4'],['Saca el alfil de c8','Be6|Bg4|Bd7|Bf5']]]],
colle:[
['Tu montaje y el golpe e4','Aprovecha el golpe','Has abierto el centro con todo listo. Ahora gana espacio con e5 o, si se adelanta con …e5, busca casillas para tu caballo.',[['Avanza e5, captura en d5 o mueve el caballo a b3 o c4','Pe5|Pd5|Nb3|Nc4|Nd5|Qd5'],['Trae una torre a e1 o d1','Rd1|Re1'],['Saca el alfil de c1','Bd2|Bb2|Be3|Bf4|Bg5']]],
['Si captura en e4','Apunta a h7','Tu alfil de e4 mira a su rey. Pon la dama en la misma diagonal o cerca, y saca el resto.',[['Dama a c2, d3, e2 o h5','Qc2|Qd3|Qe2|Qh5'],['Saca el alfil de c1','Bb2|Be3|Bf4|Bg5|Bd2'],['Una torre a d1 o e1','Rd1|Re1']]],
['Si cambia pronto en d4','Al lado del rey','Tu torre manda en la columna e y tus piezas van hacia su rey. El caballo de d2 viaja por f1 a g3.',[['Caballo a f1, g3 o e5','Nf1|Ng3|Ne5|Ng5'],['Dama a c2 o e2','Qc2|Qe2|Qb3'],['Saca el alfil de c1','Bg5|Be3|Bf4|Bd2']]]],
zuk:[
['Tu montaje y el plan','La torre al ataque','Tu caballo de e5 y el peón de f4 ya están. Falta llevar piezas pesadas contra su rey, por la tercera fila.',[['Torre o dama a f3','Rf3|Qf3|Qg4|Qe2'],['Una pieza pesada a h3, h5 o g3','Rh3|Qh3|Qh5|Rg3|Qg3'],['Guarda tu alfil de …Cb4 con a3 o c3','Pa3|Pc3|Be2']]],
['Si cambia en d4 y da jaque','Caballo a e5','La columna e es tuya. Mete el caballo en e5 y apóyalo.',[['Caballo a e5 o g5','Ne5|Ng5'],['Saca el caballo de b1','Nd2|Na3'],['Saca el alfil de c1','Bg5|Bf4|Ba3|Bd2|Bb2|Be3']]],
['Si va a por tu alfil: …Cb4','Centro con c4','Le has echado el caballo y ha perdido tiempo. Úsalo para jugar c4 y ganar centro.',[['Avanza c4','Pc4|Pc5'],['Saca el caballo de b1','Nc3|Nd2'],['Una torre a c1 o d1','Rc1|Rd1|Re1']]],
['Si cambia en d4 más tarde','Fortaleza en e5','La posición es tranquila y tú tienes un plan claro: caballo a e5, apoyo con f4 y a por el rey.',[['Saca el caballo de b1','Nd2|Nc3'],['Caballo a e5','Ne5'],['Apoya con f4 o torre a e1','Pf4|Re1']]]],
sic:[
['Najdorf: el ataque inglés','Llega tú antes','Los dos reyes están en lados opuestos: no defiendas, ataca. Cada peón que avances abre una línea contra el suyo.',[['Avanza …b4','Pb4'],['Caballo a b6, c5 o c4','Nb6|Nc5|Nc4'],['Una torre a c8 o b8','Rc8|Rb8']]],
['Dragón: el ataque yugoslavo','La columna b y la gran diagonal','Tu torre en b8 y tu alfil de g7 apuntan los dos a b2, justo delante de su rey.',[['Torre a b8','Rb8'],['Saca el alfil de c8','Be6|Bf5|Bd7|Bb7|Ba6'],['Gana centro con …e5','Pe5']]],
['Cerrada: 2.Cc3 y g3','Avanza por el lado de la dama','Él prepara f5 contra tu rey. Tú vas por el otro lado: …Tb8, …b5 y …b4.',[['Torre a b8','Rb8'],['Avanza …b5','Pb5|Pb4'],['Caballo a d4','Nd4']]]],
d4:[
['Tartakower: la línea principal','Peones colgantes','Tus peones de c5 y d5 están solos, pero controlan todo el centro. Apóyalos con piezas y avanza uno cuando gane algo.',[['Saca el caballo de b8','Nd7|Nc6|Na6'],['Avanza …a5 o …c4','Pa5|Pc4'],['Dama a una casilla activa','Qb7|Qf6|Qd6|Qf8|Qe8|Qd7']]],
['Variante del cambio: 4.cxd5','Estructura Carlsbad','Él va a por tu peón de c6 con b4 y b5. Tú pones un caballo en e4 y atacas a su rey.',[['Caballo a e4','Ne4'],['El caballo de f8 a g6 o e6','Ng6|Ne6'],['Saca el alfil de c8','Bg4|Be6|Bd7|Bf5']]],
['Londres: si cambia en d6','Gana espacio con …e4','Has conseguido …e5. Si avanzas a e4, echas a sus piezas del lado de su rey.',[['Avanza …e4','Pe4'],['Torre a e8 o d8','Re8|Rd8'],['Saca el alfil de c8','Bb7|Bg4|Be6|Bf5|Bd7']]]]
};
/* objetivo cumplido: basta con que se haya dado en alguna posición (F) desde el principio */
function metaOk(cod,F,c){const m0=mater(F[0])*(c==='w'?1:-1);return cod.split('|').some(alt=>F.some((f,i)=>i&&alt.split('+').every(k=>{const T=tabl(f),mio=(q,t)=>T[q]?.c===c&&T[q].t===t;
  if(k==='O')return mio(c==='w'?'g1':'g8','k')||mio(c==='w'?'c1':'c8','k')&&!mio(c==='w'?'a1':'a8','r');
  if(k==='-q')return !Object.values(T).some(p=>p.t==='q'&&p.c!==c);
  if(k[0]==='M')return i>1&&turno(f)===c&&mater(f)*(c==='w'?1:-1)-m0>=+k[1];
  if(k[0]==='*'){const p=T[k.slice(1)];return !(p&&p.c!==c&&p.t==='p')}
  const t=k[0].toLowerCase(),q=k.slice(1);return q[1]?mio(q,t):Object.keys(T).some(s=>s[0]===q&&mio(s,t)&&(c==='w'?+s[1]<9:1))})))}
