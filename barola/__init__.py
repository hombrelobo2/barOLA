# SPDX-License-Identifier: GPL-3.0-or-later
# barOLA · Code por Hombrelobo
"""barOLA: pedir tragos en el bar desde el móvil.

Un pedido compartido (la ronda) al que todos los móviles añaden líneas
trago × cantidad × nombre, listas de tragos y nombres que crecen sobre la
marcha, reset del pedido y pantalla grande para enseñarla al barman.
"""
import os
import sqlite3

from flask import Flask, abort, g, jsonify, render_template, request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAX_TEXTO = 40
MAX_CANTIDAD = 50

TRAGOS_INICIALES = [
    "Caña", "Kalimotxo", "Rueda", "Verdejo", "Crianza", "Moscato", "Radler",
    "Tinto de verano", "Sidra en copa sin escanciar",
]

ESQUEMA = """
CREATE TABLE IF NOT EXISTS tragos  (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL UNIQUE COLLATE NOCASE);
CREATE TABLE IF NOT EXISTS nombres (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL UNIQUE COLLATE NOCASE);
CREATE TABLE IF NOT EXISTS pedido  (
    id INTEGER PRIMARY KEY,
    trago TEXT NOT NULL,
    nombre TEXT NOT NULL DEFAULT '',
    cantidad INTEGER NOT NULL DEFAULT 1,
    creado TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
"""


def version():
    try:
        num = open(os.path.join(RAIZ, "VERSION")).read().strip()
    except OSError:
        num = "?"
    return num, os.environ.get("BAROLA_COMMIT", "")[:7]


def limpiar(texto):
    return " ".join(str(texto or "").split())[:MAX_TEXTO]


def bd():
    if "db" not in g:
        g.db = sqlite3.connect(os.path.join(g.datos, "barola.db"))
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA busy_timeout = 5000")
    return g.db


def init_db(datos):
    os.makedirs(datos, exist_ok=True)
    con = sqlite3.connect(os.path.join(datos, "barola.db"))
    con.execute("PRAGMA journal_mode = WAL")
    nueva = not con.execute("SELECT 1 FROM sqlite_master WHERE name='tragos'").fetchone()
    con.executescript(ESQUEMA)
    if nueva:
        con.executemany("INSERT INTO tragos (nombre) VALUES (?)", [(t,) for t in TRAGOS_INICIALES])
    con.commit()
    con.close()


def estado():
    c = bd()
    pedido = [dict(r) for r in c.execute(
        "SELECT id, trago, nombre, cantidad FROM pedido ORDER BY id")]
    # Para el barman: agrupado por trago, en el orden en que se pidió por primera vez
    grupos = {}
    for p in pedido:
        gr = grupos.setdefault(p["trago"].lower(), {"trago": p["trago"], "cantidad": 0, "nombres": []})
        gr["cantidad"] += p["cantidad"]
        if p["nombre"]:
            gr["nombres"].append(p["nombre"] + (f" ×{p['cantidad']}" if p["cantidad"] > 1 else ""))
    return {
        "tragos": [dict(r) for r in c.execute("SELECT id, nombre FROM tragos ORDER BY nombre COLLATE NOCASE")],
        "nombres": [dict(r) for r in c.execute("SELECT id, nombre FROM nombres ORDER BY nombre COLLATE NOCASE")],
        "pedido": pedido,
        "barman": list(grupos.values()),
        "total": sum(p["cantidad"] for p in pedido),
    }


def create_app(datos=None):
    app = Flask(__name__)
    datos = datos or os.environ.get("BAROLA_DATA") or os.path.join(RAIZ, "datos")
    init_db(datos)
    num, commit = version()

    @app.before_request
    def antes():
        g.datos = datos
        # Las escrituras solo por fetch con JSON: un formulario de otra web no puede mandarlo sin CORS
        if request.method != "GET" and not request.is_json:
            abort(415)

    @app.teardown_appcontext
    def cerrar(_):
        con = g.pop("db", None)
        if con is not None:
            con.close()

    @app.context_processor
    def comunes():
        return {"version": num, "commit": commit}

    @app.after_request
    def sin_cache(resp):
        if request.path.startswith("/api/"):
            resp.headers["Cache-Control"] = "no-store"
        return resp

    def json_campo(nombre):
        return (request.get_json(silent=True) or {}).get(nombre)

    # ---------- páginas ----------
    @app.get("/")
    def inicio():
        return render_template("inicio.html")

    @app.get("/barman")
    def barman():
        return render_template("barman.html")

    @app.get("/listas")
    def listas():
        return render_template("listas.html")

    # ---------- API ----------
    @app.get("/api/estado")
    def api_estado():
        return jsonify(estado())

    @app.post("/api/pedido")
    def api_anadir():
        trago = limpiar(json_campo("trago"))
        nombre = limpiar(json_campo("nombre"))
        try:
            cantidad = int(json_campo("cantidad"))
        except (TypeError, ValueError):
            abort(400)
        if not trago or not 1 <= cantidad <= MAX_CANTIDAD:
            abort(400)
        c = bd()
        # Lo nuevo entra en las listas (así van creciendo solas)
        c.execute("INSERT OR IGNORE INTO tragos (nombre) VALUES (?)", (trago,))
        if nombre:
            c.execute("INSERT OR IGNORE INTO nombres (nombre) VALUES (?)", (nombre,))
        # Mismo trago para la misma persona: se suma a la línea que ya había
        fila = c.execute("SELECT id FROM pedido WHERE trago = ? COLLATE NOCASE AND nombre = ? COLLATE NOCASE",
                         (trago, nombre)).fetchone()
        if fila:
            c.execute("UPDATE pedido SET cantidad = MIN(cantidad + ?, ?) WHERE id = ?",
                      (cantidad, MAX_CANTIDAD, fila["id"]))
        else:
            c.execute("INSERT INTO pedido (trago, nombre, cantidad) VALUES (?, ?, ?)", (trago, nombre, cantidad))
        c.commit()
        return jsonify(estado())

    @app.post("/api/pedido/<int:lid>/cantidad")
    def api_cantidad(lid):
        try:
            delta = int(json_campo("delta"))
        except (TypeError, ValueError):
            abort(400)
        c = bd()
        c.execute("UPDATE pedido SET cantidad = MIN(cantidad + ?, ?) WHERE id = ?", (delta, MAX_CANTIDAD, lid))
        c.execute("DELETE FROM pedido WHERE cantidad <= 0")
        c.commit()
        return jsonify(estado())

    @app.put("/api/pedido/<int:lid>")
    def api_editar(lid):
        trago = limpiar(json_campo("trago"))
        nombre = limpiar(json_campo("nombre"))
        try:
            cantidad = int(json_campo("cantidad"))
        except (TypeError, ValueError):
            abort(400)
        if not trago or not 1 <= cantidad <= MAX_CANTIDAD:
            abort(400)
        c = bd()
        if not c.execute("SELECT 1 FROM pedido WHERE id = ?", (lid,)).fetchone():
            abort(404)
        c.execute("INSERT OR IGNORE INTO tragos (nombre) VALUES (?)", (trago,))
        if nombre:
            c.execute("INSERT OR IGNORE INTO nombres (nombre) VALUES (?)", (nombre,))
        # Si ya hay otra línea con ese trago para esa persona, se juntan en una
        otra = c.execute("SELECT id FROM pedido WHERE id != ? AND trago = ? COLLATE NOCASE AND nombre = ? COLLATE NOCASE",
                         (lid, trago, nombre)).fetchone()
        if otra:
            c.execute("UPDATE pedido SET cantidad = MIN(cantidad + ?, ?) WHERE id = ?",
                      (cantidad, MAX_CANTIDAD, otra["id"]))
            c.execute("DELETE FROM pedido WHERE id = ?", (lid,))
        else:
            c.execute("UPDATE pedido SET trago = ?, nombre = ?, cantidad = ? WHERE id = ?",
                      (trago, nombre, cantidad, lid))
        c.commit()
        return jsonify(estado())

    @app.delete("/api/pedido/<int:lid>")
    def api_quitar(lid):
        c = bd()
        c.execute("DELETE FROM pedido WHERE id = ?", (lid,))
        c.commit()
        return jsonify(estado())

    @app.post("/api/pedido/reset")
    def api_reset():
        c = bd()
        c.execute("DELETE FROM pedido")
        c.commit()
        return jsonify(estado())

    # Listas: /api/lista/tragos y /api/lista/nombres
    def tabla(lista):
        if lista not in ("tragos", "nombres"):
            abort(404)
        return lista

    @app.post("/api/lista/<lista>")
    def api_lista_anadir(lista):
        t = tabla(lista)
        nombre = limpiar(json_campo("nombre"))
        if not nombre:
            abort(400)
        c = bd()
        c.execute(f"INSERT OR IGNORE INTO {t} (nombre) VALUES (?)", (nombre,))
        c.commit()
        return jsonify(estado())

    @app.put("/api/lista/<lista>/<int:iid>")
    def api_lista_renombrar(lista, iid):
        t = tabla(lista)
        nombre = limpiar(json_campo("nombre"))
        if not nombre:
            abort(400)
        c = bd()
        try:
            c.execute(f"UPDATE {t} SET nombre = ? WHERE id = ?", (nombre, iid))
        except sqlite3.IntegrityError:
            return jsonify(error="Ya existe"), 409
        c.commit()
        return jsonify(estado())

    @app.delete("/api/lista/<lista>/<int:iid>")
    def api_lista_borrar(lista, iid):
        t = tabla(lista)
        c = bd()
        c.execute(f"DELETE FROM {t} WHERE id = ?", (iid,))
        c.commit()
        return jsonify(estado())

    return app
