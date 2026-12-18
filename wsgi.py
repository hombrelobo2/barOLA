# SPDX-License-Identifier: GPL-3.0-or-later
# barOLA · Code por Hombrelobo
"""Punto de entrada para gunicorn:  gunicorn wsgi:app"""
from barola import create_app

app = create_app()

if __name__ == "__main__":
    # Prueba local:  python wsgi.py  ->  http://127.0.0.1:8010
    app.run(host="0.0.0.0", port=8010, debug=True)
