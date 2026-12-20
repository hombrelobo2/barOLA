// SPDX-License-Identifier: GPL-3.0-or-later · barOLA móvil · Code por Hombrelobo
// Los datos viven en el propio teléfono (localStorage). Mismas reglas que la versión de servidor:
// las listas crecen solas, mismo trago para la misma persona se suma, reset solo vacía el pedido.
(function (raiz) {
  "use strict";
  const CLAVE = "barola-datos";
  const MAX_TEXTO = 40;
  const MAX_CANTIDAD = 50;
  const TRAGOS_INICIALES = [
    "Caña", "Kalimotxo", "Rueda", "Verdejo", "Crianza", "Moscato", "Radler",
    "Tinto de verano", "Sidra en copa sin escanciar",
  ];

  class YaExiste extends Error {}
  class Invalido extends Error {}

  const limpiar = t => String(t ?? "").split(/\s+/).filter(Boolean).join(" ").slice(0, MAX_TEXTO);
  const igual = (a, b) => a.toLocaleLowerCase("es") === b.toLocaleLowerCase("es");
  const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" });
  const entero = v => { const n = Number(v); if (!Number.isInteger(n)) throw new Invalido(); return n; };

  function crear(almacen) {
    let d;
    try { d = JSON.parse(almacen.getItem(CLAVE)); } catch (e) { d = null; }
    if (!d || !Array.isArray(d.pedido)) {
      d = { sig: 1, tragos: [], nombres: [], pedido: [] };
      for (const t of TRAGOS_INICIALES) d.tragos.push({ id: d.sig++, nombre: t });
    }
    const guardar = () => almacen.setItem(CLAVE, JSON.stringify(d));

    function meterEnLista(lista, nombre) {
      if (nombre && !d[lista].some(x => igual(x.nombre, nombre))) d[lista].push({ id: d.sig++, nombre });
    }
    function validarLinea(datos) {
      const trago = limpiar(datos.trago), nombre = limpiar(datos.nombre), cantidad = entero(datos.cantidad);
      if (!trago || cantidad < 1 || cantidad > MAX_CANTIDAD) throw new Invalido();
      return { trago, nombre, cantidad };
    }

    function estado() {
      const pedido = d.pedido.map(p => ({ ...p }));
      const grupos = new Map();   // para el barman: por trago, en el orden en que se pidió
      for (const p of pedido) {
        const k = p.trago.toLocaleLowerCase("es");
        if (!grupos.has(k)) grupos.set(k, { trago: p.trago, cantidad: 0, nombres: [] });
        const g = grupos.get(k);
        g.cantidad += p.cantidad;
        if (p.nombre) g.nombres.push(p.nombre + (p.cantidad > 1 ? " ×" + p.cantidad : ""));
      }
      return {
        tragos: d.tragos.map(x => ({ ...x })).sort(porNombre),
        nombres: d.nombres.map(x => ({ ...x })).sort(porNombre),
        pedido,
        barman: [...grupos.values()],
        total: pedido.reduce((s, p) => s + p.cantidad, 0),
      };
    }

    // Cada operación cambia los datos, los guarda y devuelve el estado nuevo
    const op = fn => (...args) => { fn(...args); guardar(); return estado(); };

    return {
      estado,
      anadir: op(datos => {
        const { trago, nombre, cantidad } = validarLinea(datos);
        meterEnLista("tragos", trago);
        meterEnLista("nombres", nombre);
        const fila = d.pedido.find(p => igual(p.trago, trago) && igual(p.nombre, nombre));
        if (fila) fila.cantidad = Math.min(fila.cantidad + cantidad, MAX_CANTIDAD);
        else d.pedido.push({ id: d.sig++, trago, nombre, cantidad });
      }),
      cambiarCantidad: op((id, delta) => {
        delta = entero(delta);
        const fila = d.pedido.find(p => p.id === id);
        if (fila) fila.cantidad = Math.min(fila.cantidad + delta, MAX_CANTIDAD);
        d.pedido = d.pedido.filter(p => p.cantidad > 0);
      }),
      editar: op((id, datos) => {
        const { trago, nombre, cantidad } = validarLinea(datos);
        const fila = d.pedido.find(p => p.id === id);
        if (!fila) throw new Invalido();
        meterEnLista("tragos", trago);
        meterEnLista("nombres", nombre);
        // Si ya hay otra línea con ese trago para esa persona, se juntan en una
        const otra = d.pedido.find(p => p.id !== id && igual(p.trago, trago) && igual(p.nombre, nombre));
        if (otra) {
          otra.cantidad = Math.min(otra.cantidad + cantidad, MAX_CANTIDAD);
          d.pedido = d.pedido.filter(p => p.id !== id);
        } else Object.assign(fila, { trago, nombre, cantidad });
      }),
      quitar: op(id => { d.pedido = d.pedido.filter(p => p.id !== id); }),
      reset: op(() => { d.pedido = []; }),
      listaAnadir: op((lista, nombre) => {
        nombre = limpiar(nombre);
        if (!nombre || !d[lista]) throw new Invalido();
        meterEnLista(lista, nombre);
      }),
      listaRenombrar: op((lista, id, nombre) => {
        nombre = limpiar(nombre);
        if (!nombre || !d[lista]) throw new Invalido();
        if (d[lista].some(x => x.id !== id && igual(x.nombre, nombre))) throw new YaExiste();
        const it = d[lista].find(x => x.id === id);
        if (it) it.nombre = nombre;
      }),
      listaBorrar: op((lista, id) => {
        if (!d[lista]) throw new Invalido();
        d[lista] = d[lista].filter(x => x.id !== id);
      }),
    };
  }

  const api = { crear, YaExiste, Invalido, MAX_CANTIDAD };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.BarolaDatos = api;
})(this);
