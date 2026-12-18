# SPDX-License-Identifier: GPL-3.0-or-later
import pytest

from barola import create_app


@pytest.fixture
def cli(tmp_path):
    return create_app(str(tmp_path)).test_client()


def post(cli, ruta, **datos):
    r = cli.post(ruta, json=datos)
    assert r.status_code == 200, r.data
    return r.get_json()


def test_paginas(cli):
    for ruta in ("/", "/barman", "/listas"):
        assert cli.get(ruta).status_code == 200


def test_pedido_suma_y_agrupa(cli):
    post(cli, "/api/pedido", trago="Caña", cantidad=2, nombre="Ana")
    post(cli, "/api/pedido", trago="caña", cantidad=1, nombre="ana")   # misma línea
    est = post(cli, "/api/pedido", trago="Caña", cantidad=1, nombre="Luis")
    assert len(est["pedido"]) == 2
    assert est["total"] == 4
    assert est["barman"] == [{"trago": "Caña", "cantidad": 4, "nombres": ["Ana ×3", "Luis"]}]
    assert [n["nombre"] for n in est["nombres"]] == ["Ana", "Luis"]   # los nombres nuevos entran en la lista


def test_trago_nuevo_entra_en_lista(cli):
    est = post(cli, "/api/pedido", trago="  Pacharán  ", cantidad=1, nombre="")
    assert "Pacharán" in [t["nombre"] for t in est["tragos"]]
    assert est["pedido"][0]["nombre"] == ""


def test_cantidad_quitar_y_reset(cli):
    est = post(cli, "/api/pedido", trago="Vermut", cantidad=1, nombre="")
    lid = est["pedido"][0]["id"]
    assert post(cli, f"/api/pedido/{lid}/cantidad", delta=2)["total"] == 3
    assert post(cli, f"/api/pedido/{lid}/cantidad", delta=-3)["pedido"] == []
    post(cli, "/api/pedido", trago="Vermut", cantidad=1, nombre="")
    est = post(cli, "/api/pedido/reset")
    assert est["pedido"] == [] and est["total"] == 0
    assert est["tragos"]   # el reset no toca las listas


def test_listas(cli):
    est = post(cli, "/api/lista/nombres", nombre="Pepe")
    pid = est["nombres"][0]["id"]
    est = cli.put(f"/api/lista/nombres/{pid}", json={"nombre": "Pepa"}).get_json()
    assert est["nombres"][0]["nombre"] == "Pepa"
    post(cli, "/api/lista/nombres", nombre="Luis")
    luis = [n for n in cli.get("/api/estado").get_json()["nombres"] if n["nombre"] == "Luis"][0]
    assert cli.put(f"/api/lista/nombres/{luis['id']}", json={"nombre": "pepa"}).status_code == 409
    est = cli.delete(f"/api/lista/nombres/{pid}", json={}).get_json()
    assert [n["nombre"] for n in est["nombres"]] == ["Luis"]
    assert cli.post("/api/lista/otra", json={"nombre": "x"}).status_code == 404


def test_validacion(cli):
    assert cli.post("/api/pedido", json={"trago": "", "cantidad": 1}).status_code == 400
    assert cli.post("/api/pedido", json={"trago": "Caña", "cantidad": 0}).status_code == 400
    assert cli.post("/api/pedido", json={"trago": "Caña", "cantidad": "x"}).status_code == 400
    # sin JSON (formulario de otra web) no se acepta
    assert cli.post("/api/pedido/reset", data={"a": 1}).status_code == 415


def test_editar_linea(cli):
    est = post(cli, "/api/pedido", trago="Moscato", cantidad=1, nombre="Rebecca")
    lid = est["pedido"][0]["id"]
    est = cli.put(f"/api/pedido/{lid}", json={"trago": "Crianza", "cantidad": 2, "nombre": "Argia"}).get_json()
    assert est["pedido"] == [{"id": lid, "trago": "Crianza", "nombre": "Argia", "cantidad": 2}]
    assert "Argia" in [n["nombre"] for n in est["nombres"]]
    # editar hasta coincidir con otra línea las junta
    est = post(cli, "/api/pedido", trago="Moscato", cantidad=1, nombre="Monica")
    otra = [p for p in est["pedido"] if p["nombre"] == "Monica"][0]["id"]
    est = cli.put(f"/api/pedido/{otra}", json={"trago": "crianza", "cantidad": 1, "nombre": "argia"}).get_json()
    assert est["pedido"] == [{"id": lid, "trago": "Crianza", "nombre": "Argia", "cantidad": 3}]
    assert cli.put("/api/pedido/999", json={"trago": "x", "cantidad": 1, "nombre": ""}).status_code == 404
    assert cli.put(f"/api/pedido/{lid}", json={"trago": "x", "cantidad": 0, "nombre": ""}).status_code == 400
