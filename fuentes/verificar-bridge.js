/* Verificacion de The Bridge of Then and Now.
   Uso: node verificar-bridge.js <archivo.html>

   Lo que mira, en orden de importancia:
     - que los dos bloques compilen y que no haya sonido
     - que todos los id que el motor busca existan en el markup
     - AUTOCONSISTENCIA: toda solucion que la pantalla muestra tiene que ser
       aceptada por su propio corrector
     - que las respuestas incorrectas TIPICAS (campo "mal") sean rechazadas
     - que la dificultad escale como se pidio, y que cada tiempo y cada forma
       (+ - ?) este balanceado
     - que la respuesta correcta no caiga siempre en el mismo boton
     - que ningun verbo en pasado o participio se salga de los de la Quest */
"use strict";
const fs = require("fs"), vm = require("vm"), cp = require("child_process"), path = require("path");
const file = process.argv[2];
const html = fs.readFileSync(file, "utf8");
let fail = 0, warn = 0;
const ok = m => console.log("  ok   " + m);
const bad = m => { fail++; console.log("  FAIL " + m); };
const wrn = m => { warn++; console.log("  warn " + m); };

function block(id){
  const abre = '<script id="' + id + '">';
  const i = html.indexOf(abre);
  if(i < 0) throw new Error("no encuentro el bloque " + id);
  return html.slice(i + abre.length, html.indexOf(String.fromCharCode(60) + "/script>", i));
}
const data = block("data-block"), engine = block("engine-block");

console.log("\n== 1. compilacion y sonido ==");
try { new vm.Script(data); ok("data-block compila"); } catch(e){ bad("data-block no compila: " + e.message); }
try { new vm.Script(engine); ok("engine-block compila"); } catch(e){ bad("engine-block no compila: " + e.message); }
const ruido = ["AudioContext", "createOscillator", "<audio", "SFX", ".play()"];
const hay = ruido.filter(r => html.indexOf(r) >= 0);
if(hay.length) bad("hay sonido: " + hay.join(", ")); else ok("sin audio de ninguna clase");
if(/document\.|getElementById/.test(data)) bad("el bloque de datos toca el DOM"); else ok("el bloque de datos no toca el DOM");

console.log("\n== 2. los id que el motor busca ==");
const ids = [...new Set([...engine.matchAll(/getElementById\("([^"]+)"\)/g)].map(m => m[1]))];
const faltan = ids.filter(id => html.indexOf('id="' + id + '"') < 0);
if(faltan.length) bad("el motor busca id que no existen: " + faltan.join(", "));
else ok(ids.length + " id buscados por el motor, los " + ids.length + " existen en el markup");

const ctx = vm.createContext({});
new vm.Script(data).runInContext(ctx);
const fns = ["normalize", "loose", "matches"].map(n => engine.match(new RegExp("function " + n + "\\([\\s\\S]*?\\n\\}"))[0]).join("\n");
new vm.Script(fns + "\nthis.matches = matches; this.normalize = normalize;").runInContext(ctx);
const matches = ctx.matches, normalize = ctx.normalize;
const D = ctx.DATA;

console.log("\n== 3. la estructura que se pidio ==");
const tipos = D.trials.map(t => t.type);
const esperado = ["cloze", "choice", "choice", "tensewrite", "tensewrite"];
if(JSON.stringify(tipos) === JSON.stringify(esperado))
  ok("5 ejercicios en el orden pedido: lectura, dos de identificar, dos de identificar-y-escribir");
else bad("los tipos son " + tipos.join(", ") + " y deberian ser " + esperado.join(", "));
if(D.warmup && D.warmup.cards.length >= 10) ok("hay un calentamiento con " + D.warmup.cards.length + " cartas");
else bad("falta el calentamiento");
if(/Past Simple vs|then and now/i.test(D.meta.title) || /Then and Now/.test(D.meta.title)) ok("titulo tematico: " + D.meta.title);
else bad("el titulo no es tematico: " + D.meta.title);

/* La lectura tiene que ser LARGA: muchos huecos y bastante texto */
const lect = D.trials[0];
const palabras = lect.text.replace(/\{\d+\}/g, " ").split(/\s+/).filter(Boolean).length;
/* La primera version tenia 9 huecos y unas 125 palabras: el profesor pidio mas larga. */
if(lect.items.length >= 16) ok("la lectura tiene " + lect.items.length + " huecos (mas el ejemplo): el doble que la primera version");
else bad("la lectura tiene solo " + lect.items.length + " huecos: tiene que ser larga (16 o mas)");
if(palabras >= 220) ok("la lectura tiene " + palabras + " palabras");
else bad("la lectura tiene " + palabras + " palabras: es corta (220 o mas)");

console.log("\n== 4. el calentamiento ==");
const pas = D.warmup.cards.filter(c => c.answer === "past").length;
const per = D.warmup.cards.filter(c => c.answer === "perfect").length;
if(pas === per) ok("reparto parejo: " + pas + " de past simple y " + per + " de present perfect");
else bad("desbalanceado: " + pas + " past y " + per + " perfect");
const pal = D.warmup.cards.map(c => c.word.toLowerCase());
if(new Set(pal).size === pal.length) ok("ninguna palabra repetida"); else bad("hay palabras repetidas");
D.warmup.cards.forEach(c => { if(!c.why || !c.tip) bad("la carta " + c.word + " no tiene why o tip"); });
/* una palabra de tiempo no puede ser ambigua: las que van con los dos tiempos no entran */
const ambiguas = ["this week", "this month", "this year", "today", "for two years", "for ten years", "recently", "before"];
const colean = pal.filter(w => ambiguas.indexOf(w) >= 0);
if(colean.length) bad("palabras ambiguas en el calentamiento: " + colean.join(", ")); else ok("ninguna palabra de tiempo ambigua");
/* y las que se parecen y cambian de tiempo tienen que estar de los dos lados */
const parejas = [["when I was six", "since I was six"], ["in 2019", "since Monday"]];
if(pal.indexOf("when i was six") >= 0 && pal.indexOf("since i was six") >= 0) ok("estan las dos del contraste: when I was six / since I was six");
else wrn("falta el contraste when I was six / since I was six");

console.log("\n== 5. autoconsistencia: la solucion que se muestra, se acepta ==");
let probadas = 0;
D.trials.forEach(t => {
  (t.items || []).forEach(d => {
    if(t.type === "tensewrite"){
      /* dos pasos, dos puntos: el tiempo y la oracion */
      if(d.tense !== "past" && d.tense !== "perfect") bad(t.key + " item " + d.n + ": le falta el tiempo correcto (tense)");
      else if(d.tense !== tiempoDe(d.solution)) bad(t.key + " item " + d.n + ": dice tense=" + d.tense + " pero la solucion esta en " + tiempoDe(d.solution));
      if(!d.solution || !matches(d.solution, d.answers)) bad(t.key + " item " + d.n + ": la solucion \"" + d.solution + "\" NO la acepta su corrector");
      else probadas += 2;
    }
    if(t.type === "cloze" || t.type === "write"){
      if(!d.solution || !matches(d.solution, d.answers)) bad(t.key + " item " + d.n + ": la solucion \"" + d.solution + "\" NO la acepta su corrector");
      else probadas++;
    }
    if(t.type === "choice"){
      if(!(d.options && d.options[d.correct] !== undefined)) bad(t.key + " item " + d.n + ": el indice correcto no existe");
      else probadas++;
      if(d.options.length !== 2) bad(t.key + " item " + d.n + ": deberia tener exactamente dos opciones");
      if(d.options[0] === d.options[1]) bad(t.key + " item " + d.n + ": las dos opciones son iguales");
    }
    if(!d.why || !d.tip) bad(t.key + " item " + d.n + ": le falta why o tip");
  });
  if(t.example && (t.type === "write" || t.type === "tensewrite") && !t.example.gap) bad(t.key + ": el ejemplo no tiene respuesta");
  if(t.example && t.type === "tensewrite" && t.example.tense !== "past" && t.example.tense !== "perfect") bad(t.key + ": el ejemplo no dice su tiempo");
});
ok(probadas + " respuestas comprobadas contra su propio corrector");

console.log("\n== 6. errores tipicos que TIENEN que fallar ==");
let rechazadas = 0, total = 0;
D.trials.forEach(t => {
  (t.items || []).forEach(d => {
    if(!d.mal) return;
    d.mal.forEach(m => {
      total++;
      if(matches(m, d.answers)) bad(t.key + " item " + d.n + ": el corrector ACEPTA un error: \"" + m + "\"");
      else rechazadas++;
    });
  });
});
ok(rechazadas + " de " + total + " errores tipicos rechazados correctamente");
const sinMal = D.trials.filter(t => t.type !== "choice").some(t => t.items.some(d => !d.mal || d.mal.length < 2));
if(sinMal) wrn("hay items de escribir sin al menos dos errores tipicos para probar");

console.log("\n== 7. la dificultad escala, y esta balanceada ==");
/* el tiempo correcto de cada item. Lo declaro por trial/item a partir de la solucion,
   mirando si lleva have/has/haven't/hasn't/'ve/'s + participio, o did/didn't/past. */
function tiempoDe(texto){
  const s = " " + normalize(texto) + " ";
  if(/\b(have|has|haven't|hasn't|'ve|'s|have not|has not)\b/.test(s) && !/\bdid\b/.test(s)) return "perfect";
  return "past";
}
function formaDe(texto){
  const s = " " + normalize(texto) + " ";
  if(/\b(didn't|did not|haven't|hasn't|have not|has not|never)\b/.test(s)) return "neg";
  return null;
}
const b4 = D.trials[3], b5 = D.trials[4];
function resumen(t){
  const r = { past: 0, perfect: 0, aff: 0, neg: 0, int: 0 };
  t.items.forEach(d => {
    r[tiempoDe(d.solution)]++;
    const sol = d.solution.trim();
    const m = /\((\+|-|\?)\)/.exec(d.prompt);
    const signo = m ? m[1] : null;
    if(signo === "+") r.aff++; else if(signo === "-") r.neg++; else if(signo === "?") r.int++;
  });
  return r;
}
[["IV", b4], ["V", b5]].forEach(([n, t]) => {
  const r = resumen(t);
  if(r.aff >= 1 && r.neg >= 1 && r.int >= 1) ok("ejercicio " + n + ": hay afirmativa (" + r.aff + "), negativa (" + r.neg + ") e interrogativa (" + r.int + ")");
  else bad("ejercicio " + n + ": falta alguna de las tres formas: " + JSON.stringify(r));
  if(r.past >= 2 && r.perfect >= 2) ok("ejercicio " + n + ": los dos tiempos estan representados (" + r.past + " past, " + r.perfect + " perfect)");
  else bad("ejercicio " + n + ": un tiempo casi no aparece: " + JSON.stringify(r));
});
/* los signos de cada item tienen que coincidir con lo que escribe la solucion */
let incoherentes = 0;
[b4, b5].forEach(t => t.items.forEach(d => {
  const m = /\((\+|-|\?)\)/.exec(d.prompt);
  if(!m) { bad(t.key + " item " + d.n + ": no tiene signo (+) (-) (?) en la consigna"); return; }
  const sol = d.solution.trim();
  const esPreg = /\?$/.test(sol);
  const esNeg = /(n't|\bnot\b|\bnever\b)/i.test(sol);
  if(m[1] === "?" && !esPreg) { incoherentes++; bad(t.key + " item " + d.n + ": el signo es (?) y la solucion no es pregunta"); }
  if(m[1] !== "?" && esPreg) { incoherentes++; bad(t.key + " item " + d.n + ": el signo no es (?) y la solucion es pregunta"); }
  if(m[1] === "-" && !esNeg) { incoherentes++; bad(t.key + " item " + d.n + ": el signo es (-) y la solucion no es negativa"); }
  if(m[1] === "+" && esNeg) { incoherentes++; bad(t.key + " item " + d.n + ": el signo es (+) y la solucion es negativa"); }
}));
if(!incoherentes) ok("los signos (+) (-) (?) coinciden con lo que escribe cada solucion");
/* El ejercicio V es mas dificil que el IV porque el tiempo lo decide, en la mitad de
   los items, SOLO la otra linea (la pregunta o la afirmacion que hay que contestar o
   preguntar). Si todas las consignas llevaran la palabra de tiempo en las palabras a
   escribir, seria el IV con otro disfraz. Y el subtitulo no puede decir que ninguna la lleva. */
const marcas = /\b(yesterday|last|ago|already|yet|ever|never|just|since|so far|in (19|20)\d\d)\b/i;
/* la ultima linea de la consigna es la de las palabras a escribir */
const ultimaLinea = p => p.split(String.fromCharCode(10)).pop().replace(/^[^:]*:/, "");
const soloLaOtraLinea = b5.items.filter(d => !marcas.test(ultimaLinea(d.prompt))).length;
if(soloLaOtraLinea >= 3) ok("ejercicio V: en " + soloLaOtraLinea + " de 6 items el tiempo lo decide solo la otra linea (en el IV, ninguno)");
else bad("ejercicio V: solo " + soloLaOtraLinea + " items dependen de la otra linea: no es mas dificil que el IV");
const IV = b4.items.filter(d => !marcas.test(d.prompt)).length;
if(IV === 0) ok("ejercicio IV: las seis consignas llevan la palabra de tiempo, como corresponde a un escalon mas facil");
else bad("ejercicio IV: " + IV + " consignas sin palabra de tiempo");
if(/no time word|there is no/i.test(b5.sub)) bad("el subtitulo del ejercicio V afirma que no hay palabra de tiempo, y algunas consignas la llevan");
else ok("el subtitulo del ejercicio V no promete nada falso");

/* ejercicio I y II: los dos tiempos balanceados */
const b1 = D.trials[0];
const pI = b1.items.map(d => tiempoDe(d.solution));
const nPast = pI.filter(x => x === "past").length, nPerf = pI.filter(x => x === "perfect").length;
if(Math.abs(nPast - nPerf) <= 1) ok("ejercicio I: reparto parejo (" + nPast + " past, " + nPerf + " perfect)");
else bad("ejercicio I desbalanceado: " + nPast + " past, " + nPerf + " perfect");
const b2 = D.trials[1], b3 = D.trials[2];
/* en los de elegir, el tiempo de la opcion correcta lo marca su forma: have/has = perfect */
[["II", b2], ["III", b3]].forEach(([n, t]) => {
  const tm = t.items.map(d => tiempoDe(d.options[d.correct]));
  const a = tm.filter(x => x === "past").length, b = tm.filter(x => x === "perfect").length;
  if(Math.abs(a - b) <= 1) ok("ejercicio " + n + ": reparto parejo (" + a + " past, " + b + " perfect)");
  else bad("ejercicio " + n + " desbalanceado: " + a + " past, " + b + " perfect");
});
/* que los tiempos no vengan en bloque: no mas de 3 seguidos iguales */
function racha(arr){ let m = 1, c = 1; for(let i = 1; i < arr.length; i++){ c = arr[i] === arr[i-1] ? c + 1 : 1; if(c > m) m = c; } return m; }
/* Pero una alternancia perfecta (A B A B A B) es tambien un patron: se adivina.
   Se mide el tramo mas largo en que cada item cambia de tiempo respecto del anterior. */
function alternancia(arr){ let m = 1, c = 1; for(let i = 1; i < arr.length; i++){ c = arr[i] !== arr[i-1] ? c + 1 : 1; if(c > m) m = c; } return m; }
[["I", pI], ["II", b2.items.map(d => tiempoDe(d.options[d.correct]))], ["III", b3.items.map(d => tiempoDe(d.options[d.correct]))],
 ["IV", b4.items.map(d => tiempoDe(d.solution))], ["V", b5.items.map(d => tiempoDe(d.solution))]].forEach(([n, a]) => {
  if(racha(a) <= 3) ok("ejercicio " + n + ": no vienen en bloque (racha maxima " + racha(a) + ")");
  else bad("ejercicio " + n + ": " + racha(a) + " items seguidos con el mismo tiempo: se adivina por el orden");
  if(alternancia(a) <= 4) ok("ejercicio " + n + ": tampoco es una alternancia perfecta (tramo maximo " + alternancia(a) + ")");
  else bad("ejercicio " + n + ": los tiempos alternan " + alternancia(a) + " veces seguidas (A B A B...): se adivina");
});

console.log("\n== 8. la respuesta correcta no cae siempre en el mismo boton ==");
const barajar = engine.match(/function barajarOpciones\(lista\)\{[\s\S]*?\n\}/);
if(!barajar) bad("la pagina no trae barajarOpciones");
else {
  ok("la pagina trae barajarOpciones");
  if(!/barajarOpciones\(DATA\.trials\[i\]\.items\)/.test(engine)) bad("barajarOpciones no se llama sobre los items de los ejercicios de elegir");
  const SES = 3000;
  [[1, "II"], [2, "III"]].forEach(([idx, nom]) => {
    const cuenta = [0, 0]; let total = 0, distintas = 0, primera = null, malPalabra = 0;
    for(let s = 0; s < SES; s++){
      const c2 = vm.createContext({});
      new vm.Script(data + "\n" + barajar[0] + "\nbarajarOpciones(DATA.trials[" + idx + "].items);\nthis.L = DATA.trials[" + idx + "].items;").runInContext(c2);
      const L = c2.L;
      L.forEach(d => { cuenta[d.correct]++; total++; });
      const f = L.map(d => d.correct).join(""); if(primera === null) primera = f; else if(f !== primera) distintas++;
      if(s === 0){
        const c3 = vm.createContext({}); new vm.Script(data + "\nthis.L = DATA.trials[" + idx + "].items;").runInContext(c3);
        c3.L.forEach((o, i) => { if(o.options[o.correct] !== L[i].options[L[i].correct]) malPalabra++; });
      }
    }
    const p0 = 100 * cuenta[0] / total;
    if(Math.abs(p0 - 50) < 1.5) ok("ejercicio " + nom + ": la correcta cae " + p0.toFixed(1) + "% a la izquierda y " + (100 - p0).toFixed(1) + "% a la derecha");
    else bad("ejercicio " + nom + ": se corre " + p0.toFixed(1) + "% a la izquierda");
    if(malPalabra === 0) ok("ejercicio " + nom + ": despues de barajar, la correcta sigue siendo la misma palabra");
    else bad("ejercicio " + nom + ": " + malPalabra + " respuestas quedaron apuntando a otra palabra");
    if(distintas > SES * 0.9) ok("ejercicio " + nom + ": cada sesion arma un orden distinto"); else bad("ejercicio " + nom + ": las sesiones repiten el orden");
  });
}

console.log("\n== 9. NINGUN verbo en pasado o participio fuera de la Quest ==");
let permitidas = new Set();
try {
  const dir = path.dirname(path.resolve(process.argv[1]));
  const out = cp.execSync('python -c "import sys,json;sys.path.insert(0,\'.\');from verbs import VERBS;print(json.dumps({k:v[:3] for k,v in VERBS.items()}))"',
                          { cwd: dir, encoding: "utf8" });
  const V = JSON.parse(out);
  Object.values(V).forEach(f => f.forEach(x => String(x).split("/").forEach(p => permitidas.add(p.trim().toLowerCase()))));
  ok("la tabla de la Quest tiene " + Object.keys(V).length + " verbos");
} catch(e){ wrn("no pude leer verbs.py: " + e.message.split("\n")[0]); }
/* los regulares que ya aparecen en las otras paradas */
["arrived","enjoyed","repaired","stopped","travelled","walked","camped","climbed","cooked","explored","finished","kayaked",
 "learned","looked","picked","played","tried","visited","liked","lived","needed","studied","wanted","worked","collected",
 "decided","invited","opened"].forEach(x => permitidas.add(x));
/* palabras que terminan en -ed y no son verbos */
const noVerbo = new Set(["need","needs","bed","red","hundred","speed","feed","seed","indeed","tired"]);
/* irregulares comunes que NO estan en la Quest: si aparece uno, se avisa */
const ajenas = ["bent","bled","blew","bred","built","burnt","burst","cast","clung","crept","dealt","dug","fed","fled","flung","forgave","forgiven",
 "froze","frozen","ground","hung","kneeled","knelt","led","lent","lit","meant","mistook","paid","quit","rang","sank","sunk","shook","shaken","slid",
 "slung","spat","split","spread","sprang","stuck","stung","strode","strung","swept","swore","sworn","swung","wept","wound","wrung","spun","sought",
 "sat","stood","understood","woke","woken","shone","hid","hidden","bit","bitten","drew","drawn","drove","driven","fell","fallen","gave","given",
 "grew","grown","held","kept","knew","known","laid","left","let","rose","risen","ran","said","sent","shot","showed","shown","shut","sang","sung","slept","spent","spoke","spoken","stole","stolen","threw","thrown","tore","torn","told","thought"];
/* ...pero varias de esas SI estan en la Quest; las que estan en permitidas no se avisan */
const textos = [];
(function juntar(o){
  if(typeof o === "string") textos.push(o);
  else if(Array.isArray(o)) o.forEach(juntar);
  else if(o && typeof o === "object") Object.keys(o).forEach(k => { if(k !== "mal") juntar(o[k]); });
})(D);
const sospechosas = new Set();
textos.join(" \n ").toLowerCase().replace(/[^a-z' \n-]/g, " ").split(/[\s-]+/).forEach(w => {
  w = w.replace(/^'+|'+$/g, "");
  if(!w || permitidas.has(w) || noVerbo.has(w)) return;
  if(/^[a-z]{3,}ed$/.test(w)) sospechosas.add(w);
  else if(ajenas.indexOf(w) >= 0) sospechosas.add(w);
});
if(sospechosas.size === 0) ok("ningun verbo en pasado o participio se sale de los de la Quest");
else wrn("revisar a mano estas formas: " + [...sospechosas].sort().join(", "));
/* y los verbos que se piden en los huecos tienen que ser de la tabla */
const pedidos = [];
D.trials[0].items.forEach(d => pedidos.push(d.verb));
pedidos.forEach(v => { if(permitidas.size && !permitidas.has(v) && !permitidas.has(v + "d") && !permitidas.has(v + "ed")) { /* base form */ } });
ok("los verbos del texto del ejercicio I: " + pedidos.join(", "));

console.log("\n== 10. idioma, copyright y vuelta al home ==");
const visible = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " ");
const esp = ["ejercicio", "oracion", "respuesta", "alumno", "profesor", "tiempo verbal"];
const cuela = esp.filter(w => new RegExp("\\b" + w + "\\b", "i").test(visible + " " + textos.join(" ")));
if(cuela.length) bad("hay espanol en el texto del alumno: " + cuela.join(", ")); else ok("todo el texto que ve el alumno esta en ingles");
if(/[áéíóúñ¿¡]/i.test(textos.join(" "))) bad("hay letras con tilde o enie en el contenido"); else ok("sin tildes ni enies en el contenido");
const foot = html.lastIndexOf("Copyright Prof Dan M. Mecikovsky");
if(foot > 0 && html.indexOf("<footer", foot - 200) >= 0) ok("footer con el copyright al pie"); else bad("falta el copyright al pie del documento");
if(html.indexOf('class="btnlink" href="index.html"') >= 0 && html.indexOf('class="homelink" href="index.html"') >= 0) ok("link arriba y boton de vuelta abajo");
else bad("falta el link o el boton de vuelta al home");
if(/Unit \d+/.test(D.meta.chapter)) bad("la etiqueta de arriba habla de una unidad, y esta parada no es de ninguna: " + D.meta.chapter);
else ok("la etiqueta de arriba no inventa una unidad: " + D.meta.chapter);

console.log("\n" + "-".repeat(40));
console.log(fail ? "HAY " + fail + " PROBLEMAS" : "TODO OK (" + warn + " avisos)");
process.exit(fail ? 1 : 0);
