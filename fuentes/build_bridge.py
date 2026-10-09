# -*- coding: utf-8 -*-
"""Arma la parada VI: The Bridge of Then and Now (past simple vs present perfect).

Reusa el motor de siempre (engine.part: gap / write / choice / cloze + medallas
+ codex) y le agrega dos cosas:
  - un calentamiento con reloj, "The River Rush" (bridge-engine.part)
  - el sorteo de las opciones del ejercicio II y III

Cambios al motor, y por que:
  - renderChoice ponia siempre "Nombre:" delante de cada linea. El ejercicio II
    son oraciones sueltas, sin hablante: el rotulo solo se pone si hay hablante.

OJO: como los demas build, esto genera la pagina SIN la tarjeta de entrega.
Despues hay que correr patch_informe.py.
"""
import io, os, sys

B = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(B, "gen")
if not os.path.isdir(OUT):
    os.makedirs(OUT)


def leer(f):
    return io.open(os.path.join(B, f), encoding="utf-8").read()


def swap(s, old, new, que):
    # exactamente una vez: si el motor cambia y el texto aparece dos veces, o
    # ninguna, mejor que el build se detenga a que parchee el lugar equivocado
    assert s.count(old) == 1, "%s: aparece %d veces en el motor" % (que, s.count(old))
    return s.replace(old, new, 1)


# ---------- cabecera y estilos ----------
head = leer("head.part")
PRE, rest = head.split("<style>", 1)
CSS, _ = rest.split("</style>", 1)
PRE = swap(PRE,
           u"<title>Unit 13 Grammar: Plus &middot; Ever and Never</title>",
           u"<title>The Bridge of Then and Now &middot; Present Perfect Quest</title>",
           "el title")
CSS = CSS + leer("games-extra.css") + leer("bridge-extra.css")

# ---------- motor ----------
engine = leer("engine.part")

# el ejercicio II son oraciones sin hablante: el rotulo "Nombre:" solo si lo hay
engine = swap(engine,
    'row.appendChild(el("span", "who", ln.who + ":"));',
    'if(ln.who) row.appendChild(el("span", "who", ln.who + ":"));',
    "el rotulo del hablante en renderChoice")

# el tipo nuevo "tensewrite" (identificar el tiempo + escribir la oracion):
# se despacha igual que los demas...
engine = swap(engine,
    '  if(t.type === "cloze")  renderCloze(st, t);',
    '  if(t.type === "cloze")  renderCloze(st, t);\n'
    '  if(t.type === "tensewrite") renderTenseWrite(st, t);',
    "el despachador de renderTrial")

# ...y el corrector lo trata como las dos cosas que es: un campo de texto
# (la oracion) MAS una eleccion (el tiempo). Cada una suma su punto, y hay
# un solo cartel de explicacion para el item.
engine = swap(engine,
    '    if(e.kind === "input" || e.kind === "match"){',
    '    if(e.kind === "input" || e.kind === "match" || e.kind === "tw"){',
    "la correccion de los campos de texto")
engine = swap(engine,
    '    if(e.kind === "pick"){\n      var sel',
    '    if(e.kind === "pick" || e.kind === "tw"){\n      var sel',
    "la correccion de la eleccion")
engine = swap(engine,
    '    if(e.kind === "pick")  answer = e.data.options[e.data.correct];',
    '    if(e.kind === "pick")  answer = e.data.options[e.data.correct];\n'
    '    if(e.kind === "tw")    answer = e.data.options[e.data.correct] + "  \\u00b7  " + e.data.solution;',
    "la linea de la respuesta")

# el calentamiento y el sorteo de opciones, justo antes del arranque
engine = swap(engine,
    '/* ============================================================\n   ARRANQUE',
    leer("bridge-engine.part") +
    '\n/* ============================================================\n   ARRANQUE',
    "el bloque de arranque")

# ---------- armado ----------
BODY = leer("bridge-body.part")
DATA = leer("bridge-data.part")
html = PRE + u"<style>" + CSS + u"</style>\n</head>\n" + BODY + u"\n" + DATA + u"\n" + engine

destino = os.path.join(OUT, "bridge-of-then-and-now.html")
io.open(destino, "w", encoding="utf-8").write(html)
print("  escrito bridge-of-then-and-now.html (%d bytes)" % len(html))
