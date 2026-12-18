// SPDX-License-Identifier: GPL-3.0-or-later · barOLA · Code por Hombrelobo
(function () {
  "use strict";
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const NUEVO = "__nuevo__";
  const MAX_CANTIDAD = 20;
  let ultimo = null;          // último estado recibido (JSON en texto, para no repintar si no cambia)

  function toast(texto) {
    const t = $("#toast");
    t.textContent = texto;
    t.classList.add("visible");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove("visible"), 1800);
  }

  async function api(metodo, ruta, datos) {
    const r = await fetch(ruta, {
      method: metodo,
      headers: { "Content-Type": "application/json" },
      body: metodo === "GET" ? undefined : JSON.stringify(datos || {}),
      cache: "no-store",
    });
    if (r.status === 409) { toast("Ya existe"); return null; }
    if (!r.ok) { toast("No se ha podido, prueba otra vez"); return null; }
    const est = await r.json();
    pintar(est);
    return est;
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

  let listasPintadas = null;
  function pintarPedir(est) {
    // Los desplegables solo se rehacen si cambian las listas (no cerrar uno abierto al refrescar)
    const listas = JSON.stringify([est.tragos, est.nombres]);
    if (listas !== listasPintadas) {
      listasPintadas = listas;
      rellenarSelect($("#sel-trago"), est.tragos, null);
      rellenarSelect($("#sel-nombre"), est.nombres, "— Sin nombre —");
    }
    $("#total").textContent = est.total;
    $("#vacio").hidden = est.pedido.length > 0;
    $("#reset").disabled = est.pedido.length === 0;
    $("#lineas").replaceChildren(...est.pedido.map(p => el("li", { class: "linea" },
      el("div", { class: "linea-texto" },
        el("strong", {}, p.cantidad + " × " + p.trago),
        el("span", { class: "muted" }, p.nombre || "sin nombre")),
      el("div", { class: "linea-botones" },
        el("button", { type: "button", class: "btn redondo", "aria-label": "Una menos",
          onclick: () => api("POST", `/api/pedido/${p.id}/cantidad`, { delta: -1 }) }, "−"),
        el("button", { type: "button", class: "btn redondo", "aria-label": "Una más",
          onclick: () => api("POST", `/api/pedido/${p.id}/cantidad`, { delta: 1 }) }, "+"),
        el("button", { type: "button", class: "btn redondo quitar", "aria-label": "Quitar",
          onclick: () => api("DELETE", `/api/pedido/${p.id}`) }, "✕")))));
  }

  function iniciarPedir() {
    const cant = $("#sel-cantidad");
    for (let i = 1; i <= MAX_CANTIDAD; i++) cant.append(el("option", { value: i }, String(i)));
    const mover = d => { cant.value = Math.min(MAX_CANTIDAD, Math.max(1, +cant.value + d)); };
    $("#menos").addEventListener("click", () => mover(-1));
    $("#mas").addEventListener("click", () => mover(1));

    for (const sel of [$("#sel-trago"), $("#sel-nombre")]) {
      sel.addEventListener("change", async () => {
        if (sel.value !== NUEVO) { localStorage.setItem("barola-" + sel.id, sel.value); return; }
        const texto = (prompt(sel.dataset.nuevo + ":") || "").trim();
        sel.value = "";
        if (!texto) { listasPintadas = null; pintarPedir(JSON.parse(ultimo)); return; }
        localStorage.setItem("barola-" + sel.id, texto);
        sel.append(el("option", { value: texto }, texto));
        sel.value = texto;
        await api("POST", "/api/lista/" + sel.dataset.lista, { nombre: texto });
      });
    }

    $("#anadir").addEventListener("click", async () => {
      const trago = $("#sel-trago").value;
      if (!trago || trago === NUEVO) { toast("Elige un trago"); return; }
      const est = await api("POST", "/api/pedido", {
        trago, cantidad: +cant.value, nombre: $("#sel-nombre").value,
      });
      if (est) {
        toast("Añadido: " + cant.value + " × " + trago);
        cant.value = 1;
        if (navigator.vibrate) navigator.vibrate(30);
      }
    });

    $("#reset").addEventListener("click", () => {
      if (confirm("¿Borrar todo el pedido? Se borra para todos.")) api("POST", "/api/pedido/reset");
    });
  }

  // ---------- Barman ----------
  function pintarBarman(est) {
    $("#total").textContent = est.total;
    $("#vacio").hidden = est.barman.length > 0;
    $("#barman").replaceChildren(...est.barman.map(g => el("li", {},
      el("span", { class: "num" }, String(g.cantidad)),
      el("span", { class: "que" }, g.trago,
        g.nombres.length ? el("small", {}, g.nombres.join(" · ")) : ""))));
  }

  async function mantenerPantalla() {
    try { if ("wakeLock" in navigator) await navigator.wakeLock.request("screen"); } catch (e) { /* da igual */ }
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
            if (nuevo && nuevo !== it.nombre) api("PUT", `/api/lista/${lista}/${it.id}`, { nombre: nuevo });
          } }, "✏️"),
        el("button", { type: "button", class: "btn redondo quitar", "aria-label": "Borrar",
          onclick: () => { if (confirm(`¿Borrar «${it.nombre}» de la lista?`)) api("DELETE", `/api/lista/${lista}/${it.id}`); } },
          "✕"))));
    }
  }

  function iniciarListas() {
    for (const f of $$("form.alta")) {
      f.addEventListener("submit", async ev => {
        ev.preventDefault();
        const inp = $("input", f);
        const texto = inp.value.trim();
        if (!texto) return;
        if (await api("POST", "/api/lista/" + f.dataset.lista, { nombre: texto })) {
          inp.value = "";
          toast("Añadido: " + texto);
        }
      });
    }
  }

  // ---------- común ----------
  const cls = document.body.classList;
  function pintar(est) {
    if (!est) return;
    const txt = JSON.stringify(est);
    if (txt === ultimo) return;
    ultimo = txt;
    if (cls.contains("pagina-pedir")) pintarPedir(est);
    else if (cls.contains("pagina-barman")) pintarBarman(est);
    else if (cls.contains("pagina-listas")) pintarListas(est);
  }

  async function refrescar() {
    if (document.hidden) return;
    // No repintar mientras alguien escribe
    const foco = document.activeElement;
    if (foco && foco.tagName === "INPUT") return;
    try { await api("GET", "/api/estado"); } catch (e) { /* sin red: siguiente vuelta */ }
  }

  if (cls.contains("pagina-pedir")) iniciarPedir();
  if (cls.contains("pagina-listas")) iniciarListas();
  if (cls.contains("pagina-barman")) {
    mantenerPantalla();
    document.addEventListener("visibilitychange", () => { if (!document.hidden) mantenerPantalla(); });
  }
  api("GET", "/api/estado");
  // Varios móviles piden a la vez: cada 3 s se trae lo que han añadido los demás
  setInterval(refrescar, 3000);
  document.addEventListener("visibilitychange", refrescar);
})();
