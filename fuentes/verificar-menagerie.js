/* Verificacion de The Menagerie Door.
   Uso: node verificar-menagerie.js <archivo.html>

   Lo que mira, en orden de importancia:
     - que los dos bloques compilen y que no haya sonido
     - FIDELIDAD: que cada consigna, oracion y grupo de palabras coincida con la
       hoja original. El PDF es escaneado (no tiene capa de texto), asi que la
       hoja esta transcripta AQUI una segunda vez, aparte de los datos: si
       alguien toca un dato por error, esta comparacion lo delata.
     - AUTOCONSISTENCIA: toda solucion que se muestra la acepta su corrector
     - que los errores tipicos (campo "mal") sean rechazados
     - que el corrector del ejercicio 5 acepte lo bueno y rechace lo malo
     - que la correcta del ejercicio 2 no caiga siempre en el mismo boton
     - que no aparezca un verbo en pasado o participio ajeno a la Quest y a la hoja */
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
/* las funciones REALES de la pagina: el corrector y el validador del ejercicio 5 */
function funcion(nombre){
  const m = engine.match(new RegExp("function " + nombre + "\\([\\s\\S]*?\\n\\}"));
  if(!m) throw new Error("no encuentro la funcion " + nombre + " en el motor");
  return m[0];
}
const nombres = ["normalize", "loose", "matches", "gramatica", "irregularRegularizado", "esParticipio", "validarFrase"];
new vm.Script("var GRAM = null;\n" + nombres.map(funcion).join("\n") +
  "\nthis.matches = matches; this.normalize = normalize; this.validarFrase = validarFrase; this.esParticipio = esParticipio;").runInContext(ctx);
const { matches, normalize, validarFrase, esParticipio } = ctx;
const D = ctx.DATA;
const T = {}; D.trials.forEach(t => { T[t.key] = t; });

console.log("\n== 3. la estructura de la hoja ==");
const tipos = D.trials.map(t => t.type);
const esperado = ["cloze", "choice", "write", "write", "freewrite"];
if(JSON.stringify(tipos) === JSON.stringify(esperado)) ok("cinco ejercicios, en el orden de la hoja: " + tipos.join(", "));
else bad("los tipos son " + tipos.join(", ") + " y deberian ser " + esperado.join(", "));
[[ "m1", 5 ], [ "m2", 5 ], [ "m3", 5 ], [ "m4", 5 ]].forEach(([k, n]) => {
  if(T[k].items.length === n) ok("ejercicio " + k + ": " + n + " items, como la hoja");
  else bad("ejercicio " + k + ": tiene " + T[k].items.length + " items y la hoja tiene " + n);
});
const bl = T.m5.blocks;
if(bl.length === 2 && bl[0].lines === 5 && bl[1].lines === 5) ok("ejercicio 5: dos bloques de cinco renglones, como la hoja");
else bad("el ejercicio 5 no tiene dos bloques de cinco renglones");

console.log("\n== 4. FIDELIDAD: cada texto coincide con la hoja ==");
/* LA HOJA, transcripta otra vez, aparte de los datos */
const HOJA = {
  consigna1: "Complete the text with the present perfect form of the verbs in brackets:",
  nota1: "Have/has + past participle",
  texto1: "Ecotourism .................... (become) popular in the last few years. People .................... (build) eco-hotels all over the world. They are good for the environment. They .................... (receive) a lot of publicity and the public reaction .................... (be) very positive. The hotels use 100% organic cotton towels and solar energy. In general, water and electricity consumption in the hotels .................... (fall).",
  consigna2: "Tick the correct words:",
  burbuja: "Have you ever ridden an elephant?",
  oraciones2: [
    "We haven't / hasn't had meat for lunch today.",
    "My school haven't / hasn't stopped using paper.",
    "The tiger haven't / hasn't escaped.",
    "I haven't / hasn't tried organic chocolate.",
    "My friends haven't / hasn't left school."
  ],
  consigna3: "Order the words to make questions.",
  palabras3: [
    "had/ your family / a pet rabbit / has/?",
    "a dangerous snake/ have / your friends/ seen/ ?",
    "you / swum with fish / have / in a river / ?",
    "touched / a bear / you / have / ?",
    "your mum / taken photos / has / in a zoo / ?"
  ],
  consigna4: "Answer The Questions in exercise 3 with a short answer:",
  ejemplo4: "Ex: yes, I have / No, I haven't / Yes, she has .... etc",
  titulo5a: "Write five things you have done in your life (USE DIFFERENT VERBS)",
  ejemplo5a: "Example: I have been to New York",
  titulo5b: "Write five things you have never done in your life",
  ejemplo5b: "Example: I have never eaten octopus/ I haven't seen a dolphin in my life..."
};
const ig = (a, b) => String(a).replace(/\s+/g, " ").trim() === String(b).replace(/\s+/g, " ").trim();
function comparar(que, dato, hoja){
  if(ig(dato, hoja)) ok(que);
  else bad(que + " NO coincide con la hoja:\n         datos: " + JSON.stringify(dato) + "\n         hoja:  " + JSON.stringify(hoja));
}
/* sub: la consigna literal va al principio; lo que agrego yo (una frase de ayuda) va despues */
const empieza = (que, sub, hoja) => { if(String(sub).indexOf(hoja) === 0) ok(que + " (la consigna es literal)"); else bad(que + ": la consigna no empieza con el texto de la hoja: " + JSON.stringify(sub)); };
empieza("ejercicio 1: consigna", T.m1.sub, HOJA.consigna1);
comparar("ejercicio 1: la nota", T.m1.note.lines[0], HOJA.nota1);
comparar("ejercicio 1: el texto, con los huecos como en la hoja", T.m1.text.replace(/\{\d\}/g, "...................."), HOJA.texto1);
empieza("ejercicio 2: consigna", T.m2.sub, HOJA.consigna2);
comparar("ejercicio 2: la burbuja", T.m2.bubble, HOJA.burbuja);
T.m2.lines.forEach((l, i) => comparar("ejercicio 2, oracion " + (i + 1), l.text.replace(/\{\d\}/, "haven't / hasn't"), HOJA.oraciones2[i]));
empieza("ejercicio 3: consigna", T.m3.sub, HOJA.consigna3);
T.m3.items.forEach((d, i) => comparar("ejercicio 3" + d.n + ": las palabras, con sus barras", d.prompt, HOJA.palabras3[i]));
comparar("ejercicio 4: consigna", T.m4.sub, HOJA.consigna4);
comparar("ejercicio 4: el ejemplo", T.m4.note.lines[0], HOJA.ejemplo4);
comparar("ejercicio 5: titulo del bloque 1", bl[0].title, HOJA.titulo5a);
comparar("ejercicio 5: ejemplo del bloque 1", bl[0].example, HOJA.ejemplo5a);
comparar("ejercicio 5: titulo del bloque 2", bl[1].title, HOJA.titulo5b);
comparar("ejercicio 5: ejemplo del bloque 2", bl[1].example, HOJA.ejemplo5b);
if(T.m3.items.map(d => d.n).join("") === "abcde" && T.m4.items.map(d => d.n).join("") === "abcde") ok("los ejercicios 3 y 4 se numeran a-e, como la hoja");
else bad("los ejercicios 3 y 4 no se numeran a-e");
/* los verbos entre parentesis del texto, en el orden de la hoja */
const verbosHoja = ["become", "build", "receive", "be", "fall"];
const verbosDatos = [...T.m1.text.matchAll(/\(([a-z]+)\)/g)].map(m => m[1]);
if(verbosHoja.join() === verbosDatos.join()) ok("los cinco verbos entre parentesis: " + verbosDatos.join(", "));
else bad("los verbos del texto son " + verbosDatos.join(", ") + " y la hoja tiene " + verbosHoja.join(", "));
/* haven't / hasn't: la correcta de cada oracion (la hoja no trae clave: la da la gramatica) */
const clave2 = ["haven't", "hasn't", "hasn't", "haven't", "haven't"];
T.m2.items.forEach((d, i) => { if(d.options[d.correct] !== clave2[i]) bad("ejercicio 2, oracion " + (i + 1) + ": la correcta deberia ser " + clave2[i]); });
ok("la correcta de cada oracion del ejercicio 2 sigue a su sujeto (we, I, my friends: haven't; my school, the tiger: hasn't)");

console.log("\n== 5. autoconsistencia: la solucion que se muestra, se acepta ==");
let probadas = 0;
["m1", "m3", "m4"].forEach(k => T[k].items.forEach(d => {
  if(!matches(d.solution.split(" / ")[0].replace(/\.$/, ""), d.answers)) bad(k + " item " + d.n + ": la solucion \"" + d.solution + "\" NO la acepta su corrector");
  else probadas++;
  if(!d.why || !d.tip) bad(k + " item " + d.n + ": le falta why o tip");
}));
T.m2.items.forEach(d => {
  if(!(d.options && d.options[d.correct] !== undefined)) bad("m2 item " + d.n + ": el indice correcto no existe"); else probadas++;
  if(!d.why || !d.tip) bad("m2 item " + d.n + ": le falta why o tip");
});
ok(probadas + " respuestas comprobadas contra su propio corrector");
/* el ejercicio 4 es de respuesta propia: tiene que haber un si Y un no, en cada item */
T.m4.items.forEach(d => {
  const si = d.answers.some(a => /^yes /.test(a)), no = d.answers.some(a => /^no /.test(a));
  if(!(si && no)) bad("m4 item " + d.n + ": tiene que aceptar si y no (es sobre la vida del chico)");
});
ok("el ejercicio 4 acepta si y no en cada item");

console.log("\n== 6. errores tipicos que TIENEN que fallar ==");
let rech = 0, tot = 0;
["m1", "m3", "m4"].forEach(k => T[k].items.forEach(d => (d.mal || []).forEach(m => {
  tot++;
  if(matches(m, d.answers)) bad(k + " item " + d.n + ": el corrector ACEPTA un error: \"" + m + "\""); else rech++;
})));
ok(rech + " de " + tot + " errores tipicos rechazados correctamente");
["m1", "m3", "m4"].forEach(k => { if(T[k].items.some(d => !d.mal || d.mal.length < 2)) wrn(k + ": hay items con menos de dos errores tipicos para probar"); });

console.log("\n== 7. el corrector del ejercicio 5 (escritura libre) ==");
const BUENAS_DONE = ["I have been to New York.", "I have visited Paris", "I've climbed a mountain", "I have swum in the sea",
  "I have ridden a horse", "I have already seen that film", "I've just finished my homework", "I have written a book",
  "I have broken my arm", "I have flown in a plane", "I have met a famous singer", "I have lost my phone",
  "I have played the guitar", "I have tried sushi", "I have driven a tractor", "I have known her for years",
  "I have got a cat", "I have gotten lost", "I have led a team", "I have learned to swim", "I have learnt a song",
  "I have shown my work", "I have forgiven my brother", "I have studied French", "I have stopped using paper",
  "I have worked in a shop", "i have eaten a snail", "I’ve touched a bear", "Ive been to Chile", "I have fallen off a bike"];
const MALAS_DONE = ["I have went to Paris", "I have ate pizza", "I have eated pizza", "I have go to the zoo", "I have saw a bear",
  "I have taked a photo", "I have buyed a book", "I have swimmed in a lake", "She has been to Rome", "I been to Rome",
  "I have never been to Rome", "I haven't been to Rome", "I have", "", "I have visit Paris", "I have breaked a plate",
  "I have teached a class", "I have runned a race", "I have writed a letter", "I have flyed a kite", "I have knowed him",
  "I have did my homework", "I have drank milk", "I have swam in the sea"];
const BUENAS_NEVER = ["I have never eaten octopus", "I haven't seen a dolphin in my life", "I've never ridden a camel",
  "I have not touched a snake", "I haven't ever flown", "I have never been to Japan", "I've never swum with sharks",
  "I have never broken a bone", "I haven't been to Mars", "I havent tried frogs", "I have never driven a car"];
const MALAS_NEVER = ["I have eaten octopus", "I never have eaten octopus", "I have never ate octopus", "I haven't saw a dolphin",
  "I haven't see a dolphin", "I have not go to school", "I have never visit Paris", "I have never", "I haven't", "",
  "I never ate octopus", "She has never been to Japan", "I have never eated snails", "I haven't swam with sharks"];
let malB = 0;
BUENAS_DONE.forEach(f => { const r = validarFrase(f, "done", []); if(!r.ok){ bad("rechaza una oracion BUENA (hecho): \"" + f + "\" -> " + r.why); malB++; } });
BUENAS_NEVER.forEach(f => { const r = validarFrase(f, "never", []); if(!r.ok){ bad("rechaza una oracion BUENA (nunca): \"" + f + "\" -> " + r.why); malB++; } });
if(!malB) ok("acepta las " + (BUENAS_DONE.length + BUENAS_NEVER.length) + " oraciones buenas, con verbos regulares, irregulares y adverbios");
let malM = 0;
MALAS_DONE.forEach(f => { const r = validarFrase(f, "done", []); if(r.ok){ bad("ACEPTA una oracion MALA (hecho): \"" + f + "\""); malM++; } });
MALAS_NEVER.forEach(f => { const r = validarFrase(f, "never", []); if(r.ok){ bad("ACEPTA una oracion MALA (nunca): \"" + f + "\""); malM++; } });
if(!malM) ok("rechaza las " + (MALAS_DONE.length + MALAS_NEVER.length) + " oraciones malas, incluidos los irregulares tratados como regulares (eated, taked, buyed, swimmed)");
/* verbos distintos: la consigna del primer bloque lo exige */
const dup = validarFrase("I have been to Paris", "done", [{ part: "been", linea: 1 }]);
if(!dup.ok && /line 1/.test(dup.why)) ok("el mismo verbo dos veces en el bloque 1 se rechaza y dice en que linea ya se uso");
else bad("no detecta el verbo repetido del bloque 1");
if(validarFrase("I have seen a bear", "done", [{ part: "been", linea: 1 }]).ok) ok("un verbo distinto pasa");
else bad("rechaza un verbo distinto");
if(bl[0].different === true && bl[1].different === false) ok("solo el bloque 1 exige verbos distintos, como la consigna");
else bad("la regla de verbos distintos no coincide con la consigna");
/* cada rechazo explica y propone algo */
const r1 = validarFrase("I have eated pizza", "done", []);
if(/eaten/.test(r1.why) && r1.solution && /eaten/.test(r1.solution)) ok("eated se corrige diciendo cual es el participio: eaten");
else bad("el rechazo de eated no dice el participio correcto: " + JSON.stringify(r1));
/* el error mas comun, usar el pasado simple, se corrige diciendo el participio */
[["I have went to Paris", "gone"], ["I have saw a bear", "seen"], ["I have ate pizza", "eaten"], ["I have swam in the sea", "swum"],
 ["I have drank milk", "drunk"], ["I have did my homework", "done"], ["I haven't took a photo", "taken"]].forEach(([f, esp]) => {
  const r = validarFrase(f, /haven't/.test(f) ? "never" : "done", []);
  if(!r.ok && new RegExp("past simple").test(r.why) && r.why.indexOf(esp) >= 0 && r.solution && r.solution.indexOf(esp) >= 0) ok("\"" + f + "\" -> dice que es el pasado simple y que el participio es " + esp);
  else bad("\"" + f + "\" no se corrige con el participio " + esp + ": " + JSON.stringify(r));
});
/* y los participios que SI valen no se confunden con un pasado simple */
["I have sold my bike", "I have made a cake", "I have had a dog", "I have heard a lion", "I have read a book", "I have left home", "I have met her"].forEach(f => {
  if(!validarFrase(f, "done", []).ok) bad("rechaza un participio BUENO que coincide con el pasado simple: \"" + f + "\"");
});
ok("los participios que coinciden con el pasado simple (sold, made, had, heard, read, left, met) siguen valiendo");
/* y la lista de irregulares cubre los 83 verbos de la Quest */
let quest = {};
try {
  const dir = path.dirname(path.resolve(process.argv[1]));
  const out = cp.execSync('python -X utf8 -c "import sys,json;sys.path.insert(0,\'.\');from verbs import VERBS;print(json.dumps({k:v[:3] for k,v in VERBS.items()}))"', { cwd: dir, encoding: "utf8" });
  quest = JSON.parse(out);
} catch(e){ wrn("no pude leer verbs.py: " + e.message.split("\n")[0]); }
const sinCubrir = [];
Object.keys(quest).forEach(k => {
  const f = quest[k];
  const regular = (f[1] === f[2]) && /ed$/.test(f[2]);
  const part = String(f[2]).split("/")[0].trim();
  if(!esParticipio(part).ok) sinCubrir.push(k + ":" + part);
});
if(Object.keys(quest).length){
  if(!sinCubrir.length) ok("el corrector reconoce el participio de los " + Object.keys(quest).length + " verbos de la Quest");
  else bad("no reconoce el participio de: " + sinCubrir.join(", "));
}

console.log("\n== 8. la correcta del ejercicio 2 no cae siempre en el mismo boton ==");
const barajar = engine.match(/function barajarOpciones\(lista\)\{[\s\S]*?\n\}/);
if(!barajar) bad("la pagina no trae barajarOpciones");
else {
  ok("la pagina trae barajarOpciones");
  if(!/barajarOpciones\(DATA\.trials\[i\]\.items\)/.test(engine)) bad("barajarOpciones no se llama sobre los items del ejercicio de elegir");
  const SES = 3000, cuenta = [0, 0]; let total = 0, distintas = 0, primera = null, malPalabra = 0;
  for(let s = 0; s < SES; s++){
    const c2 = vm.createContext({});
    new vm.Script(data + "\n" + barajar[0] + "\nbarajarOpciones(DATA.trials[1].items);\nthis.L = DATA.trials[1].items;").runInContext(c2);
    const L = c2.L;
    L.forEach(d => { cuenta[d.correct]++; total++; });
    const f = L.map(d => d.correct).join(""); if(primera === null) primera = f; else if(f !== primera) distintas++;
    if(s === 0){
      const c3 = vm.createContext({}); new vm.Script(data + "\nthis.L = DATA.trials[1].items;").runInContext(c3);
      c3.L.forEach((o, i) => { if(o.options[o.correct] !== L[i].options[L[i].correct]) malPalabra++; });
    }
  }
  const p0 = 100 * cuenta[0] / total;
  if(Math.abs(p0 - 50) < 1.5) ok("la correcta cae " + p0.toFixed(1) + "% a la izquierda y " + (100 - p0).toFixed(1) + "% a la derecha");
  else bad("se corre " + p0.toFixed(1) + "% a la izquierda");
  if(malPalabra === 0) ok("despues de barajar, la correcta sigue siendo la misma palabra"); else bad(malPalabra + " respuestas quedaron apuntando a otra palabra");
  if(distintas > SES * 0.9) ok("cada sesion arma un orden distinto"); else bad("las sesiones repiten el orden");
}

console.log("\n== 9. NINGUN verbo en pasado o participio fuera de la Quest y de la hoja ==");
const permitidas = new Set();
Object.values(quest).forEach(f => f.forEach(x => String(x).split("/").forEach(p => permitidas.add(p.trim().toLowerCase()))));
/* los de la hoja, que no estan en la Quest: son del material del profesor */
["escaped", "received", "touched", "stopped", "tried", "used", "left", "stopped"].forEach(x => permitidas.add(x));
/* y los regulares que ya aparecen en otras paradas */
["arrived","enjoyed","repaired","travelled","walked","camped","climbed","cooked","explored","finished","kayaked","learned","looked",
 "picked","played","visited","liked","lived","needed","studied","wanted","worked","collected","decided","invited","opened"].forEach(x => permitidas.add(x));
const noVerbo = new Set(["need","needs","bed","red","hundred","speed","feed","seed","indeed","tired"]);
const textos = [];
(function juntar(o, clave){
  if(clave === "grammar") return;                    /* la tabla de gramatica no es texto del alumno */
  if(typeof o === "string") textos.push(o);
  else if(Array.isArray(o)) o.forEach(x => juntar(x));
  else if(o && typeof o === "object") Object.keys(o).forEach(k => { if(k !== "mal") juntar(o[k], k); });
})(D);
const sospechosas = new Set();
textos.join(" \n ").toLowerCase().replace(/[^a-z' \n-]/g, " ").split(/[\s-]+/).forEach(w => {
  w = w.replace(/^'+|'+$/g, "");
  if(!w || permitidas.has(w) || noVerbo.has(w)) return;
  if(/^[a-z]{3,}ed$/.test(w)) sospechosas.add(w);
});
if(!sospechosas.size) ok("ningun verbo en pasado o participio se sale de los de la Quest y de la hoja");
else wrn("revisar a mano estas formas: " + [...sospechosas].sort().join(", "));

console.log("\n== 10. idioma, firma y vuelta al home ==");
const visible = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " ");
const esp = ["ejercicio", "oracion", "respuesta", "alumno", "profesor", "tiempo verbal"];
const cuela = esp.filter(w => new RegExp("\\b" + w + "\\b", "i").test(visible + " " + textos.join(" ")));
if(cuela.length) bad("hay espanol en el texto del alumno: " + cuela.join(", ")); else ok("todo el texto que ve el alumno esta en ingles");
if(/[áéíóúñ¿¡]/i.test(textos.join(" "))) bad("hay letras con tilde o enie en el contenido"); else ok("sin tildes ni enies en el contenido");
const firma = '<footer class="site"><a href="https://mecidan-design.github.io/" target="_blank" rel="noopener">Created by Prof. Dan Mecikovsky</a></footer>';
const pie = html.lastIndexOf("<footer");
if(pie > 0 && html.slice(pie, pie + firma.length) === firma) ok("la firma al pie es la de la regla actual: Created by Prof. Dan Mecikovsky, con su enlace");
else bad("falta la firma al pie, o no es la de la regla actual");
if(/footer\.site a\{color:inherit;text-decoration:none\}/.test(html)) ok("el enlace de la firma hereda el color del pie (no sale azul subrayado)");
else bad("el enlace de la firma no hereda el color del pie");
if(html.indexOf('class="btnlink" href="index.html"') >= 0 && html.indexOf('class="homelink" href="index.html"') >= 0) ok("link arriba y boton de vuelta abajo");
else bad("falta el link o el boton de vuelta al home");
if(/Unit \d+/.test(D.meta.chapter)) bad("la etiqueta de arriba habla de una unidad: " + D.meta.chapter);
else ok("la etiqueta de arriba no inventa una unidad: " + D.meta.chapter);

console.log("\n" + "-".repeat(40));
console.log(fail ? "HAY " + fail + " PROBLEMAS" : "TODO OK (" + warn + " avisos)");
process.exit(fail ? 1 : 0);
