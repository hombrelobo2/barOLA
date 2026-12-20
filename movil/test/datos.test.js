// SPDX-License-Identifier: GPL-3.0-or-later
// Mismas pruebas que la versión de servidor (tests/test_app.py), sobre los datos del teléfono
const test = require("node:test");
const assert = require("node:assert/strict");
const { crear, YaExiste, Invalido } = require("../www/datos.js");

function memoria() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}
const nuevo = () => crear(memoria());

test("tragos de serie y nombres vacíos", () => {
  const est = nuevo().estado();
  assert.equal(est.tragos.length, 9);
  assert.deepEqual(est.nombres, []);
});

test("pedido suma y agrupa", () => {
  const d = nuevo();
  d.anadir({ trago: "Caña", cantidad: 2, nombre: "Ana" });
  d.anadir({ trago: "caña", cantidad: 1, nombre: "ana" });   // misma línea
  const est = d.anadir({ trago: "Caña", cantidad: 1, nombre: "Luis" });
  assert.equal(est.pedido.length, 2);
  assert.equal(est.total, 4);
  assert.deepEqual(est.barman, [{ trago: "Caña", cantidad: 4, nombres: ["Ana ×3", "Luis"] }]);
  assert.deepEqual(est.nombres.map(n => n.nombre), ["Ana", "Luis"]);
});

test("trago nuevo entra en la lista", () => {
  const est = nuevo().anadir({ trago: "  Pacharán  ", cantidad: 1, nombre: "" });
  assert.ok(est.tragos.some(t => t.nombre === "Pacharán"));
  assert.equal(est.pedido[0].nombre, "");
});

test("cantidad, quitar y reset", () => {
  const d = nuevo();
  const lid = d.anadir({ trago: "Vermut", cantidad: 1, nombre: "" }).pedido[0].id;
  assert.equal(d.cambiarCantidad(lid, 2).total, 3);
  assert.deepEqual(d.cambiarCantidad(lid, -3).pedido, []);
  d.anadir({ trago: "Vermut", cantidad: 1, nombre: "" });
  const est = d.reset();
  assert.deepEqual(est.pedido, []);
  assert.equal(est.total, 0);
  assert.ok(est.tragos.length);   // el reset no toca las listas
});

test("listas", () => {
  const d = nuevo();
  const pid = d.listaAnadir("nombres", "Pepe").nombres[0].id;
  assert.equal(d.listaRenombrar("nombres", pid, "Pepa").nombres[0].nombre, "Pepa");
  const luis = d.listaAnadir("nombres", "Luis").nombres.find(n => n.nombre === "Luis");
  assert.throws(() => d.listaRenombrar("nombres", luis.id, "pepa"), YaExiste);
  assert.deepEqual(d.listaBorrar("nombres", pid).nombres.map(n => n.nombre), ["Luis"]);
  assert.throws(() => d.listaAnadir("otra", "x"), Invalido);
});

test("validación", () => {
  const d = nuevo();
  assert.throws(() => d.anadir({ trago: "", cantidad: 1 }), Invalido);
  assert.throws(() => d.anadir({ trago: "Caña", cantidad: 0 }), Invalido);
  assert.throws(() => d.anadir({ trago: "Caña", cantidad: "x" }), Invalido);
  assert.deepEqual(d.estado().pedido, []);
});

test("editar línea", () => {
  const d = nuevo();
  const lid = d.anadir({ trago: "Moscato", cantidad: 1, nombre: "Rebecca" }).pedido[0].id;
  let est = d.editar(lid, { trago: "Crianza", cantidad: 2, nombre: "Argia" });
  assert.deepEqual(est.pedido, [{ id: lid, trago: "Crianza", nombre: "Argia", cantidad: 2 }]);
  assert.ok(est.nombres.some(n => n.nombre === "Argia"));
  est = d.anadir({ trago: "Moscato", cantidad: 1, nombre: "Monica" });
  const otra = est.pedido.find(p => p.nombre === "Monica").id;
  est = d.editar(otra, { trago: "crianza", cantidad: 1, nombre: "argia" });
  assert.deepEqual(est.pedido, [{ id: lid, trago: "Crianza", nombre: "Argia", cantidad: 3 }]);
  assert.throws(() => d.editar(999, { trago: "x", cantidad: 1, nombre: "" }), Invalido);
  assert.throws(() => d.editar(lid, { trago: "x", cantidad: 0, nombre: "" }), Invalido);
});

test("los datos se guardan en el teléfono", () => {
  const alm = memoria();
  crear(alm).anadir({ trago: "Caña", cantidad: 2, nombre: "Ana" });
  const est = crear(alm).estado();   // como al volver a abrir la app
  assert.equal(est.total, 2);
  assert.ok(est.nombres.some(n => n.nombre === "Ana"));
});
