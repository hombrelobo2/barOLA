// SPDX-License-Identifier: GPL-3.0-or-later · barOLA móvil · Code por Hombrelobo
(function () {
  "use strict";
  const VERSION = "1.0.0";
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const NUEVO = "__nuevo__";
  const MAX_CANTIDAD = 20;   // del desplegable; con + en una línea se puede llegar a 50
  const datos = BarolaDatos.crear(localStorage);
  let vista = "pedir";

  function toast(texto) {
    const t = $("#toast");
    t.textContent = texto;
    t.classList.add("visible");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove("visible"), 1800);
  }

  // Ejecuta una operación sobre los datos del teléfono y repinta
  function hacer(operacion, ...args) {
    try {
      const est = datos[operacion](...args);
      pintar(est);
      return est;
    } catch (e) {
      toast(e instanceof BarolaDatos.YaExiste ? "Ya existe" : "No se ha podido");
      return null;
    }
  }

  function el(tag, attrs, ...hijos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (v !== undefined && v !== null) e.setAttribute(k, v);
    }
    for (const h of hijos) e.append(h);
    return e;
  }

  // ---------- Pedir ----------
  function rellenarSelect(sel, items, vacio) {
    const actual = sel.value || localStorage.getItem("barola-" + sel.id) || "";
    sel.replaceChildren();
    if (vacio) sel.append(el("option", { value: "" }, vacio));
    for (const it of items) sel.append(el("option", { value: it.nombre }, it.nombre));
    sel.append(el("option", { value: NUEVO }, "➕ " + sel.dataset.nuevo + "…"));
    if ([...sel.options].some(o => o.value === actual)) sel.value = actual;
  }

  let editando = null;
  function pintarPedir(est) {
    if (!editando) {
      rellenarSelect($("#sel-trago"), est.tragos, null);
      rellenarSelect($("#sel-nombre"), est.nombres, "— Sin nombre —");
    }
    $("#total").textContent = est.total;
    $("#vacio").hidden = est.pedido.length > 0;
    $("#reset").disabled = est.pedido.length === 0;
    // Agrupado por bebida: «2 × Moscato (Rebecca y Monica)» y debajo cada persona, editable
    const grupos = [];
    const porTrago = {};
    for (const p of est.pedido) {
      const k = p.trago.toLowerCase();
      if (!porTrago[k]) grupos.push(porTrago[k] = { trago: p.trago, cantidad: 0, lineas: [] });
      porTrago[k].cantidad += p.cantidad;
      porTrago[k].lineas.push(p);
    }
    const quien = g => {
      const n = g.lineas.map(p => (p.nombre || "sin nombre") + (p.cantidad > 1 ? " ×" + p.cantidad : ""));
      return n.length > 1 ? n.slice(0, -1).join(", ") + " y " + n[n.length - 1] : n[0];
    };
    $("#lineas").replaceChildren(...grupos.map(g => el("li", { class: "grupo" },
      el("div", { class: "grupo-cab" },
        el("strong", {}, g.cantidad + " × " + g.trago),
        el("span", { class: "muted" }, " (" + quien(g) + ")")),
      el("ul", { class: "personas" }, ...g.lineas.map(p => el("li", { class: "linea" + (editando === p.id ? " en-edicion" : "") },
        el("div", { class: "linea-texto" },
          el("span", {}, (p.nombre || "sin nombre") + (p.cantidad > 1 ? " ×" + p.cantidad : ""))),
        el("div", { class: "linea-botones" },
          el("button", { type: "button", class: "btn redondo", "aria-label": "Una menos",
            onclick: () => hacer("cambiarCantidad", p.id, -1) }, "−"),
          el("button", { type: "button", class: "btn redondo", "aria-label": "Una más",
            onclick: () => hacer("cambiarCantidad", p.id, 1) }, "+"),
          el("button", { type: "button", class: "btn redondo editar", "aria-label": "Editar",
            onclick: () => editar(p) }, "✏️"))))))));
    // Si la línea que se editaba ya no existe (se ha quitado con −), se sale de la edición
    if (editando && !est.pedido.some(p => p.id === editando)) salirEdicion();
  }

  function ponerValor(sel, valor) {
    if (valor && ![...sel.options].some(o => o.value === valor)) sel.insertBefore(el("option", { value: valor }, valor), sel.lastChild);
    sel.value = valor;
  }
  function editar(p) {
    editando = p.id;
    ponerValor($("#sel-trago"), p.trago);
    ponerValor($("#sel-nombre"), p.nombre);
    $("#sel-cantidad").value = Math.min(p.cantidad, MAX_CANTIDAD);
    $("#anadir").textContent = "💾 Guardar cambios";
    $("#cancelar").hidden = false;
    $("#editando").hidden = false;
    $("#formulario").classList.add("modo-edicion");
    pintar(datos.estado());
    $("#formulario").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function salirEdicion() {
    editando = null;
    $("#anadir").textContent = "➕ Añadir al pedido";
    $("#cancelar").hidden = true;
    $("#editando").hidden = true;
    $("#formulario").classList.remove("modo-edicion");
    $("#sel-cantidad").value = 1;
    $("#sel-trago").value = localStorage.getItem("barola-sel-trago") || $("#sel-trago").value;
    $("#sel-nombre").value = localStorage.getItem("barola-sel-nombre") || "";
  }

  function iniciarPedir() {
    const cant = $("#sel-cantidad");
    for (let i = 1; i <= MAX_CANTIDAD; i++) cant.append(el("option", { value: i }, String(i)));
    const mover = d => { cant.value = Math.min(MAX_CANTIDAD, Math.max(1, +cant.value + d)); };
    $("#menos").addEventListener("click", () => mover(-1));
    $("#mas").addEventListener("click", () => mover(1));

    for (const sel of [$("#sel-trago"), $("#sel-nombre")]) {
      sel.addEventListener("change", () => {
        if (sel.value !== NUEVO) { if (!editando) localStorage.setItem("barola-" + sel.id, sel.value); return; }
        const texto = (prompt(sel.dataset.nuevo + ":") || "").trim();
        sel.value = "";
        if (!texto) { if (!editando) pintar(datos.estado()); else sel.selectedIndex = 0; return; }
        if (!editando) localStorage.setItem("barola-" + sel.id, texto);
        ponerValor(sel, texto);
        if (!editando) hacer("listaAnadir", sel.dataset.lista, texto);
      });
    }

    $("#anadir").addEventListener("click", () => {
      const trago = $("#sel-trago").value;
      if (!trago || trago === NUEVO) { toast("Elige un trago"); return; }
      const linea = { trago, cantidad: +cant.value, nombre: $("#sel-nombre").value };
      if (editando) {
        const id = editando;
        salirEdicion();
        if (hacer("editar", id, linea)) toast("Cambiado");
        return;
      }
      if (hacer("anadir", linea)) {
        toast("Añadido: " + cant.value + " × " + trago);
        cant.value = 1;
        if (navigator.vibrate) navigator.vibrate(30);
      }
    });

    $("#cancelar").addEventListener("click", () => { salirEdicion(); pintar(datos.estado()); });

    $("#reset").addEventListener("click", () => {
      if (confirm("¿Borrar todo el pedido?")) { salirEdicion(); hacer("reset"); }
    });
  }

  // ---------- Barman ----------
  function pintarBarman(est) {
    $("#total-barman").textContent = est.total;
    $("#vacio-barman").hidden = est.barman.length > 0;
    $("#barman").replaceChildren(...est.barman.map(g => el("li", {},
      el("span", { class: "num" }, String(g.cantidad)),
      el("span", { class: "que" }, g.trago,
        g.nombres.length ? el("small", {}, g.nombres.join(" · ")) : ""))));
  }

  // La pantalla del barman no se apaga: plugin nativo en la app, Wake Lock en el navegador
  let bloqueo = null;
  async function pantallaEncendida(si) {
    const nativo = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.KeepAwake;
    try {
      if (nativo) await (si ? nativo.keepAwake() : nativo.allowSleep());
      else if (si && "wakeLock" in navigator) bloqueo = await navigator.wakeLock.request("screen");
      else if (!si && bloqueo) { await bloqueo.release(); bloqueo = null; }
    } catch (e) { /* da igual */ }
  }

  // ---------- Listas ----------
  function pintarListas(est) {
    for (const lista of ["tragos", "nombres"]) {
      $(`[data-cuenta="${lista}"]`).textContent = est[lista].length;
      $(`ul[data-lista="${lista}"]`).replaceChildren(...est[lista].map(it => el("li", {},
        el("span", {}, it.nombre),
        el("button", { type: "button", class: "btn redondo", "aria-label": "Cambiar nombre",
          onclick: () => {
            const nuevo = (prompt("Nuevo nombre:", it.nombre) || "").trim();
            if (nuevo && nuevo !== it.nombre) hacer("listaRenombrar", lista, it.id, nuevo);
          } }, "✏️"),
        el("button", { type: "button", class: "btn redondo quitar", "aria-label": "Borrar",
          onclick: () => { if (confirm(`¿Borrar «${it.nombre}» de la lista?`)) hacer("listaBorrar", lista, it.id); } },
          "✕"))));
    }
  }

  function iniciarListas() {
    for (const f of $$("form.alta")) {
      f.addEventListener("submit", ev => {
        ev.preventDefault();
        const inp = $("input", f);
        const texto = inp.value.trim();
        if (!texto) return;
        if (hacer("listaAnadir", f.dataset.lista, texto)) {
          inp.value = "";
          toast("Añadido: " + texto);
        }
      });
    }
  }

  // ---------- vistas (#pedir, #listas, #barman) ----------
  function pintar(est) {
    if (vista === "pedir") pintarPedir(est);
    else if (vista === "barman") pintarBarman(est);
    else pintarListas(est);
  }

  let historialPropio = false;   // se llegó a una vista desde la app (el botón «atrás» vuelve)
  function cambiarVista() {
    const v = location.hash.slice(1);
    vista = ["pedir", "listas", "barman"].includes(v) ? v : "pedir";
    document.body.className = "pagina-" + vista;
    $("#app-normal").hidden = vista === "barman";
    for (const s of $$("[data-vista]")) s.hidden = s.dataset.vista !== vista;
    for (const a of $$("[data-pestana]")) a.classList.toggle("activo", a.dataset.pestana === vista);
    $('meta[name="theme-color"]').content = vista === "barman" ? "#140c0a" : "#7b1e2c";
    pantallaEncendida(vista === "barman");
    pintar(datos.estado());
    window.scrollTo(0, 0);
  }

  $("#version").textContent = VERSION;
  iniciarPedir();
  iniciarListas();
  $("#volver").addEventListener("click", () => {
    if (historialPropio) history.back(); else location.replace("#pedir");
  });
  window.addEventListener("hashchange", () => { historialPropio = true; cambiarVista(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && vista === "barman") pantallaEncendida(true); });
  cambiarVista();
})();
