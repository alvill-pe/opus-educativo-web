/* ==========================================================================
   OPUS EDUCATIVO — Gesto distintivo: «constelación-triángulo».
   Puntos de luz con los colores del logo llegan desde todo el lienzo y se ordenan
   formando el triángulo de OPUS con su estrella; luego respiran suavemente y se
   apartan al paso del cursor (o del dedo).
   Canvas 2D, sin librerías (escalón 2 de la escalera de rendimiento). Reglas:
   · Script clásico + IIFE; todo dentro de try/catch (seguro).
   · Un solo bucle requestAnimationFrame con parada: pestaña oculta, fuera de pantalla,
     botón «Pausar animaciones» o «reducir movimiento» → un único fotograma estático.
   · DPR limitado a 1,5; menos puntos en equipos modestos.
   ========================================================================== */
(function () {
  "use strict";
  try {
    var canvas = document.getElementById("constelacion");
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;
    if (canvas.dataset.enlazado) return;                 // montaje idempotente
    canvas.dataset.enlazado = "1";

    var raiz = document.documentElement;
    var modesto = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || (navigator.deviceMemory && navigator.deviceMemory <= 4);
    var ancho = 0, alto = 0, dpr = 1, puntos = [], aristas = [], polvo = [];
    var inicio = 0, introHecha = false, corriendo = false, visible = true;
    var puntero = { x: -9999, y: -9999, activo: false };

    /* Colores del logo, por tramo (de un extremo al otro de cada lado) */
    var TRAMOS = [
      [[255, 79, 109], [255, 139, 61]],   // brazo izquierdo: coral → naranja (hacia la cima)
      [[255, 166, 40], [245, 190, 20]],   // brazo derecho: naranja → amarillo (hacia abajo)
      [[0, 188, 212], [0, 102, 204]]      // base (el libro): turquesa → azul
    ];
    var ESTRELLA = [245, 180, 0];

    function estatico() {
      var reducido = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      return reducido || raiz.getAttribute("data-movimiento") === "pausado";
    }
    function mezcla(a, b, t) { return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)]; }
    function suave(t) { return 1 - Math.pow(1 - t, 3); }

    function construir() {
      var r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      ancho = Math.max(1, Math.round(r.width));
      alto = Math.max(1, Math.round(r.height));
      canvas.width = Math.round(ancho * dpr);
      canvas.height = Math.round(alto * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var m = Math.min(ancho, alto);
      var R = m * 0.46, cx = ancho / 2, cy = alto / 2 + m * 0.1;
      var cima = [cx, cy - R], izq = [cx - R * 0.9, cy + R * 0.6], der = [cx + R * 0.9, cy + R * 0.6];
      var porLado = m < 300 ? 12 : (modesto ? 15 : 21);
      var lados = [[izq, cima], [cima, der], [der, izq]];
      puntos = []; aristas = [];
      lados.forEach(function (lado, li) {
        var a = lado[0], b = lado[1];
        for (var i = 0; i < porLado; i++) {
          var t = i / porLado;
          // pequeño hueco en la cima, como los dos brazos separados del logo
          if (li === 0 && t > 0.93) continue;
          if (li === 1 && t < 0.07) continue;
          var col = li === 2 ? mezcla(TRAMOS[2][1], TRAMOS[2][0], Math.abs(t - 0.5) * 2) : mezcla(TRAMOS[li][0], TRAMOS[li][1], t);
          puntos.push(nuevoPunto(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, col, 1.6 + Math.random() * 1.3, li));
          if (i > 0 && puntos.length > 1 && puntos[puntos.length - 2].lado === li) aristas.push([puntos.length - 2, puntos.length - 1]);
        }
      });
      // Estrella de cinco puntas bajo la cima (la estrella del logo)
      var er = R * 0.1, ex = cx, ey = cy - R - er * 0.2, primero = puntos.length;
      for (var k = 0; k < 10; k++) {
        var ang = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? er * 0.45 : er;
        puntos.push(nuevoPunto(ex + Math.cos(ang) * rr, ey + Math.sin(ang) * rr, ESTRELLA, k % 2 ? 1.4 : 2.4, 3));
        if (k > 0) aristas.push([puntos.length - 2, puntos.length - 1]);
      }
      aristas.push([puntos.length - 1, primero]);
      // Polvo de estrellas alrededor (decorativo, muy tenue)
      polvo = [];
      var nPolvo = m < 300 ? 14 : (modesto ? 18 : 30);
      for (var p = 0; p < nPolvo; p++) {
        var tr = TRAMOS[p % 3][p % 2];
        polvo.push({ x: Math.random() * ancho, y: Math.random() * alto, r: 0.8 + Math.random() * 1.4, col: tr, fase: Math.random() * 6.28, vel: 0.0006 + Math.random() * 0.0012 });
      }
    }

    function nuevoPunto(tx, ty, col, r, lado) {
      return {
        tx: tx, ty: ty, x: tx, y: ty,
        sx: Math.random() * ancho, sy: Math.random() * alto,   // de dónde llega
        ox: 0, oy: 0, col: "rgb(" + col.join(",") + ")", glow: "rgba(" + col.join(",") + ",0.18)",
        linea: col.join(","), r: r, lado: lado,
        fase: Math.random() * 6.2832, retraso: Math.random() * 0.45
      };
    }

    function dibujar(ahora, animar) {
      ctx.clearRect(0, 0, ancho, alto);
      var t = animar ? (ahora - inicio) / 2600 : 1;           // progreso de la llegada
      if (t >= 1) introHecha = true;
      var i, p;
      // polvo
      for (i = 0; i < polvo.length; i++) {
        var d = polvo[i], tw = animar ? 0.35 + 0.35 * Math.sin(ahora * d.vel + d.fase) : 0.45;
        ctx.fillStyle = "rgba(" + d.col.join(",") + "," + tw.toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.2832); ctx.fill();
      }
      // posiciones
      for (i = 0; i < puntos.length; i++) {
        p = puntos[i];
        var ti = Math.min(1, Math.max(0, (t - p.retraso) / (1 - p.retraso)));
        var e = suave(ti);
        var bx = p.sx + (p.tx - p.sx) * e, by = p.sy + (p.ty - p.sy) * e;
        if (animar) {
          bx += Math.sin(ahora * 0.0009 + p.fase) * 2.2 * e;
          by += Math.cos(ahora * 0.0011 + p.fase) * 2.2 * e;
          // el cursor aparta los puntos con suavidad (muelle)
          var qx = 0, qy = 0;
          if (puntero.activo) {
            var dx = bx - puntero.x, dy = by - puntero.y, d2 = dx * dx + dy * dy, radio = 90;
            if (d2 < radio * radio && d2 > 0.01) {
              var dist = Math.sqrt(d2), f = (1 - dist / radio) * 26;
              qx = dx / dist * f; qy = dy / dist * f;
            }
          }
          p.ox += (qx - p.ox) * 0.12; p.oy += (qy - p.oy) * 0.12;
        } else { p.ox = 0; p.oy = 0; }
        p.x = bx + p.ox; p.y = by + p.oy;
        p.alfa = animar ? Math.min(1, ti * 1.4) : 1;
      }
      // líneas del contorno (triángulo y estrella)
      ctx.lineWidth = 1.4;
      for (i = 0; i < aristas.length; i++) {
        var a = puntos[aristas[i][0]], b = puntos[aristas[i][1]];
        var al = Math.min(a.alfa, b.alfa) * 0.55;
        if (al <= 0.01) continue;
        ctx.strokeStyle = "rgba(" + a.linea + "," + al.toFixed(3) + ")";
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      // hilos de constelación entre puntos cercanos
      var lim = Math.min(70, ancho * 0.16), lim2 = lim * lim;
      ctx.lineWidth = 0.8;
      for (i = 0; i < puntos.length; i++) {
        var u = puntos[i];
        for (var j = i + 2; j < puntos.length; j++) {
          var v = puntos[j], ddx = u.x - v.x, ddy = u.y - v.y, dd = ddx * ddx + ddy * ddy;
          if (dd < lim2) {
            var aa = (1 - dd / lim2) * 0.22 * Math.min(u.alfa, v.alfa);
            if (aa < 0.02) continue;
            ctx.strokeStyle = "rgba(" + u.linea + "," + aa.toFixed(3) + ")";
            ctx.beginPath(); ctx.moveTo(u.x, u.y); ctx.lineTo(v.x, v.y); ctx.stroke();
          }
        }
      }
      // puntos con halo
      for (i = 0; i < puntos.length; i++) {
        p = puntos[i];
        if (p.alfa <= 0.01) continue;
        var brillo = animar ? 1 + 0.25 * Math.sin(ahora * 0.002 + p.fase) : 1;
        ctx.globalAlpha = p.alfa;
        ctx.fillStyle = p.glow;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.6 * brillo, 0, 6.2832); ctx.fill();
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * brillo, 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function bucle(ahora) {
      if (!corriendo) return;
      dibujar(ahora, true);
      requestAnimationFrame(bucle);
    }
    function actualizarEstado() {
      var debe = !estatico() && visible && !document.hidden;
      if (debe && !corriendo) {
        corriendo = true;
        if (!introHecha) inicio = performance.now();
        requestAnimationFrame(bucle);
      } else if (!debe) {
        corriendo = false;
        introHecha = true;
        dibujar(0, false);                                  // un fotograma fijo, ya formado
      }
    }

    var espera;
    function alRedimensionar() {
      clearTimeout(espera);
      espera = setTimeout(function () { construir(); if (!corriendo) dibujar(0, false); }, 150);
    }
    if ("ResizeObserver" in window) new ResizeObserver(alRedimensionar).observe(canvas);
    else window.addEventListener("resize", alRedimensionar);

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; actualizarEstado(); }, { threshold: 0 }).observe(canvas);
    }
    document.addEventListener("visibilitychange", actualizarEstado);
    window.addEventListener("movimiento-cambiado", actualizarEstado);
    var mq = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq && mq.addEventListener) mq.addEventListener("change", actualizarEstado);

    var zona = canvas.closest(".heroe") || canvas;
    zona.addEventListener("pointermove", function (e) {
      var r = canvas.getBoundingClientRect();
      puntero.x = e.clientX - r.left; puntero.y = e.clientY - r.top; puntero.activo = true;
    }, { passive: true });
    zona.addEventListener("pointerleave", function () { puntero.activo = false; });

    construir();
    if (estatico()) { introHecha = true; dibujar(0, false); }
    actualizarEstado();
  } catch (e) {
    if (window.console) console.warn("[constelacion]", e);
  }
})();
