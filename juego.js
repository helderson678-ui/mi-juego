/* Culebrita BEAST - version estatica (GitHub Pages) */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var K_USERS = "bst_usuarios";
  var K_SCORES = "bst_puntajes";
  var nombre = sessionStorage.getItem("bst_nombre") || "";

  function leer(clave, porDefecto) {
    try {
      var v = JSON.parse(localStorage.getItem(clave));
      return (v === null || v === undefined) ? porDefecto : v;
    } catch (e) { return porDefecto; }
  }
  function escribir(clave, valor) { localStorage.setItem(clave, JSON.stringify(valor)); }

  function fnv(txt) {
    var h = 0x811c9dc5;
    for (var i = 0; i < txt.length; i++) {
      h ^= txt.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ("00000000" + h.toString(16)).slice(-8);
  }
  async function hash(txt) {
    if (window.crypto && crypto.subtle && crypto.subtle.digest) {
      try {
        var buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt));
        return Array.from(new Uint8Array(buf)).map(function (b) {
          return b.toString(16).padStart(2, "0");
        }).join("");
      } catch (e) {}
    }
    return "fnv:" + fnv(txt);
  }

  function usuarios() { return leer(K_USERS, {}); }
  function puntajes() { return leer(K_SCORES, {}); }

  function top3() {
    return Object.entries(puntajes())
      .sort(function (a, b) {
        return (b[1] - a[1]) || a[0].localeCompare(b[0], "es", { sensitivity: "base" });
      })
      .slice(0, 3)
      .map(function (par) { return { nombre: par[0], puntos: par[1] }; });
  }

  function pintarTop(lista) {
    var slots = document.querySelectorAll(".slot");
    Array.prototype.forEach.call(slots, function (slot, i) {
      var it = lista[i];
      slot.querySelector(".tnombre").textContent = it ? it.nombre : "---";
      slot.querySelector(".tpuntos").textContent = it ? it.puntos : 0;
    });
  }
  function cargarTop() { pintarTop(top3()); }

  function irLobby() {
    $("auth").classList.add("oculto");
    $("juego").classList.add("oculto");
    $("lobby").classList.remove("oculto");
    $("quien").textContent = nombre;
    $("msgLobby").textContent = "";
    cargarTop();
  }

  function salir() {
    vivo = false;
    clearTimeout(timer);
    sessionStorage.removeItem("bst_nombre");
    nombre = "";
    $("lobby").classList.add("oculto");
    $("juego").classList.add("oculto");
    $("auth").classList.remove("oculto");
    $("inClave").value = "";
    $("msgAuth").textContent = "";
  }

  async function entrar(crear) {
    var n = $("inNombre").value.trim();
    var c = $("inClave").value;
    $("msgAuth").textContent = "";
    if (!n || !c) { $("msgAuth").textContent = "Escribe nombre y contrasena."; return; }

    if (crear) {
      if (n.length < 3 || n.length > 12 || !/^[A-Za-z0-9]+$/.test(n)) {
        $("msgAuth").textContent = "El nombre debe tener 3-12 letras o numeros."; return;
      }
      if (c.length < 4) { $("msgAuth").textContent = "La contrasena debe tener 4+ caracteres."; return; }
      var u = usuarios();
      if (Object.keys(u).some(function (k) { return k.toLowerCase() === n.toLowerCase(); })) {
        $("msgAuth").textContent = "Ese nombre ya existe."; return;
      }
      u[n] = await hash(c);
      escribir(K_USERS, u);
      var p0 = puntajes();
      if (!(n in p0)) { p0[n] = 0; escribir(K_SCORES, p0); }
    } else {
      var uu = usuarios();
      var real = Object.keys(uu).find(function (k) { return k.toLowerCase() === n.toLowerCase(); });
      if (!real || uu[real] !== await hash(c)) {
        $("msgAuth").textContent = "Nombre o contrasena incorrectos."; return;
      }
      n = real;
    }

    nombre = n;
    sessionStorage.setItem("bst_nombre", nombre);
    $("inClave").value = "";
    irLobby();
  }

  var cv = $("cv");
  var ctx = cv.getContext("2d");
  var CELL = 16, COLS = 20, ROWS = 20;
  var cuerpo, dir, sig, comida, puntos, vivo = false, timer, ritmo;

  function ponerComida() {
    do {
      comida = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
    } while (cuerpo.some(function (s) { return s.x === comida.x && s.y === comida.y; }));
  }

  function dibujar() {
    ctx.fillStyle = "#9bbc0f";
    ctx.fillRect(0, 0, 320, 320);
    ctx.fillStyle = "#8aa80d";
    for (var y = 0; y < ROWS; y++) {
      for (var x = 0; x < COLS; x++) {
        if ((x + y) % 2 === 0) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }
    ctx.fillStyle = "#a01f1f";
    ctx.fillRect(comida.x * CELL + 3, comida.y * CELL + 3, CELL - 6, CELL - 6);
    cuerpo.forEach(function (s, i) {
      ctx.fillStyle = i === 0 ? "#0f380f" : "#1d5c1d";
      ctx.fillRect(s.x * CELL + 1, s.y * CELL + 1, CELL - 2, CELL - 2);
    });
  }

  function nuevoJuego() {
    $("lobby").classList.add("oculto");
    $("juego").classList.remove("oculto");
    $("estado").textContent = "";
    $("puntos").textContent = "0";
    $("total").textContent = "";
    cuerpo = [{ x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }];
    dir = { x: 1, y: 0 };
    sig = { x: 1, y: 0 };
    puntos = 0;
    vivo = true;
    ritmo = 150;
    ponerComida();
    dibujar();
    clearTimeout(timer);
    bucle();
  }

  function bucle() {
    timer = setTimeout(function () {
      if (!vivo) return;
      paso();
      bucle();
    }, ritmo);
  }

  function paso() {
    dir = sig;
    var cabeza = { x: cuerpo[0].x + dir.x, y: cuerpo[0].y + dir.y };

    if (cabeza.x < 0 || cabeza.x >= COLS || cabeza.y < 0 || cabeza.y >= ROWS ||
        cuerpo.some(function (s) { return s.x === cabeza.x && s.y === cabeza.y; })) {
      fin();
      return;
    }

    cuerpo.unshift(cabeza);
    if (cabeza.x === comida.x && cabeza.y === comida.y) {
      puntos += 5;
      $("puntos").textContent = puntos;
      if (ritmo > 70) ritmo -= 6;
      ponerComida();
    } else {
      cuerpo.pop();
    }
    dibujar();
  }

  function fin() {
    vivo = false;
    clearTimeout(timer);
    dibujar();
    $("estado").textContent = "Perdiste. Puntos de esta partida: " + puntos;
    var p = puntajes();
    p[nombre] = (p[nombre] || 0) + puntos;
    escribir(K_SCORES, p);
    $("total").textContent = p[nombre];
    cargarTop();
    setTimeout(function () {
      $("juego").classList.add("oculto");
      irLobby();
    }, 1700);
  }

  function girar(d) {
    var mapa = {
      arriba: { x: 0, y: -1 },
      abajo: { x: 0, y: 1 },
      izq: { x: -1, y: 0 },
      der: { x: 1, y: 0 }
    };
    var n = mapa[d];
    if (!n || !vivo) return;
    if (n.x === -dir.x && n.y === -dir.y) return;
    sig = n;
  }

  $("btnEntrar").addEventListener("click", function () { entrar(false); });
  $("btnCrear").addEventListener("click", function () { entrar(true); });
  $("btnPlay").addEventListener("click", nuevoJuego);
  $("btnSalir").addEventListener("click", function (e) { e.preventDefault(); salir(); });
  $("inClave").addEventListener("keydown", function (e) {
    if (e.key === "Enter") entrar(false);
  });

  Array.prototype.forEach.call(document.querySelectorAll(".flecha"), function (b) {
    b.addEventListener("click", function (e) {
      e.preventDefault();
      girar(b.dataset.dir);
    });
  });

  window.addEventListener("keydown", function (e) {
    var k = {
      ArrowUp: "arriba", ArrowDown: "abajo", ArrowLeft: "izq", ArrowRight: "der",
      w: "arriba", s: "abajo", a: "izq", d: "der"
    }[e.key];
    if (k) { e.preventDefault(); girar(k); }
  });

  if (nombre && Object.keys(usuarios()).some(function (k) {
    return k.toLowerCase() === nombre.toLowerCase();
  })) {
    irLobby();
  } else {
    nombre = "";
    sessionStorage.removeItem("bst_nombre");
  }
})();