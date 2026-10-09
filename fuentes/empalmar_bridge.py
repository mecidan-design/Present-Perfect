# -*- coding: utf-8 -*-
"""Cambia UN ejercicio de bridge-data.part por un bloque nuevo.

Uso:  python empalmar_bridge.py <marca-de-inicio> <marca-de-fin> <archivo-con-el-bloque>

Las marcas son el texto que sigue a la raya del comentario de cada ejercicio
(por ejemplo "   II - elegir el tiempo"). El bloque nuevo reemplaza todo lo que
hay entre la marca de inicio y la marca de fin, sin incluir esta ultima.
Es una herramienta de edicion, no parte del build.
"""
import io, sys

SEP = "/* ============================================================\n"
inicio, fin, archivo = sys.argv[1], sys.argv[2], sys.argv[3]
p = "bridge-data.part"
s = io.open(p, encoding="utf-8").read()
nuevo = io.open(archivo, encoding="utf-8").read()
a = s.index(SEP + inicio)
b = s.index(SEP + fin) if not fin.startswith("],") else s.index(fin)
s = s[:a] + nuevo + s[b:]
io.open(p, "w", encoding="utf-8").write(s)
print("empalmado: %s -> %s" % (inicio.strip(), fin.strip()))
