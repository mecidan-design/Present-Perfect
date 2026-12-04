# -*- coding: utf-8 -*-
"""Arma la parada VII: The Menagerie Door (present perfect, hoja de All Clear 2 p.88).

Reusa el motor de siempre (engine.part: cloze / choice / write + medallas + codex)
y le agrega solo lo que esta hoja necesita:
  - la burbuja del elefante, arriba del ejercicio 2
  - el ejercicio 5, de escritura libre, que no se compara con una respuesta
    sino que se comprueba por estructura (menagerie-engine.part)
  - el sorteo de las opciones del ejercicio 2

Cambios al motor, y por que:
  - renderChoice ponia siempre "Nombre:" delante de cada linea. Las oraciones del
    ejercicio 2 no tienen hablante: el rotulo solo se pone si lo hay.
  - checkTrial conoce un tipo de entrada nuevo, "free": la entrada trae su propia
    funcion evaluar() porque no hay una solucion fija a la que comparar.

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
           u"<title>The Menagerie Door &middot; Present Perfect Quest</title>",
           "el title")
CSS = CSS + leer("menagerie-extra.css")

# ---------- motor ----------
engine = leer("engine.part")

engine = swap(engine,
    'row.appendChild(el("span", "who", ln.who + ":"));',
    'if(ln.who) row.appendChild(el("span", "who", ln.who + ":"));',
    "el rotulo del hablante en renderChoice")

# la burbuja (texto de la hoja) va arriba del cuerpo del ejercicio
engine = swap(engine,
    '  if(t.type === "gap")    renderGap(st, t);',
    '  if(t.bubble) st.body.appendChild(el("p", "bubble", t.bubble));\n'
    '  if(t.type === "gap")    renderGap(st, t);',
    "el despachador de renderTrial (burbuja)")
engine = swap(engine,
    '  if(t.type === "cloze")  renderCloze(st, t);',
    '  if(t.type === "cloze")  renderCloze(st, t);\n'
    '  if(t.type === "freewrite") renderFreeWrite(st, t);',
    "el despachador de renderTrial (freewrite)")

# la entrada "free": un punto por linea, con su propio cartel de explicacion
engine = swap(engine,
    'var e = st.entries[i], allOk = true;',
    'var e = st.entries[i], allOk = true;\n'
    '    if(e.kind === "free"){\n'
    '      var rf = e.evaluar();\n'
    '      markInput(e.inputs[0].el, rf.ok);\n'
    '      total++;\n'
    '      if(rf.ok) got++;\n'
    '      e.exp.appendChild(explainBox(rf.ok, rf.solution, rf.why, rf.tip));\n'
    '      continue;\n'
    '    }',
    "el corrector (entrada free)")

engine = swap(engine,
    '/* ============================================================\n   ARRANQUE',
    leer("menagerie-engine.part") +
    '\n/* ============================================================\n   ARRANQUE',
    "el bloque de arranque")

# ---------- armado ----------
BODY = leer("menagerie-body.part")
DATA = leer("menagerie-data.part")
html = PRE + u"<style>" + CSS + u"</style>\n</head>\n" + BODY + u"\n" + DATA + u"\n" + engine

destino = os.path.join(OUT, "menagerie-door.html")
io.open(destino, "w", encoding="utf-8").write(html)
print("  escrito menagerie-door.html (%d bytes)" % len(html))
