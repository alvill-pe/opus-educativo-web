/* ==========================================================================
   OPUS EDUCATIVO — Comportamiento principal
   Reglas de la skill web-premium-netlify:
   · Script clásico + IIFE (sin import/export, sin type="module"): funciona en file://, Netlify y cualquier hosting.
   · Cada módulo va envuelto en seguro(): si uno falla, el resto sigue.
   · El contenido está en el HTML; este archivo solo lo mejora.
   · Nada de innerHTML con datos de la persona (anti-XSS): se usa textContent.
   · Solo se limita por "reducir movimiento" lo intrusivo; las microinteracciones siguen.
   ========================================================================== */
(function () {
  "use strict";

  var raiz = document.documentElement;
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  function seguro(fn, nombre) {
    try { fn(); } catch (e) { if (window.console) console.warn("[" + nombre + "]", e); }
  }
  function sinPuntero() { return window.matchMedia && window.matchMedia("(hover: none)").matches; }
  function movimientoPausado() { return raiz.getAttribute("data-movimiento") === "pausado"; }
  function guardar(clave, valor) { try { localStorage.setItem(clave, valor); } catch (e) { /* sin almacenamiento */ } }
  function limitar(n, min, max) { return Math.min(max, Math.max(min, n)); }

  /* ---------- Navegación: fondo sólido al bajar + menú móvil + enlace activo ---------- */
  function iniciarNavegacion() {
    var nav = $(".nav");
    var boton = $("[data-menu-boton]");
    var menu = $("[data-menu]");
    if (nav) {
      var marcado = false;
      var actualizar = function () {
        marcado = false;
        nav.classList.toggle("es-solida", window.scrollY > 12);
      };
      window.addEventListener("scroll", function () {
        if (!marcado) { marcado = true; requestAnimationFrame(actualizar); }
      }, { passive: true });
      actualizar();
    }
    if (boton && menu) {
      var estaAbierto = function () { return menu.classList.contains("esta-abierto"); };
      var cerrar = function () {
        menu.classList.remove("esta-abierto");
        raiz.classList.remove("menu-abierto");              // vuelve a desplazarse la página
        boton.setAttribute("aria-expanded", "false");
        boton.setAttribute("aria-label", "Abrir menú");
      };
      boton.addEventListener("click", function () {
        var abierto = menu.classList.toggle("esta-abierto");
        raiz.classList.toggle("menu-abierto", abierto);     // bloquea el desplazamiento del fondo
        boton.setAttribute("aria-expanded", abierto ? "true" : "false");
        boton.setAttribute("aria-label", abierto ? "Cerrar menú" : "Abrir menú");
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && estaAbierto()) { cerrar(); boton.focus(); }   // el foco vuelve al botón
      });
      document.addEventListener("click", function (e) {      // tocar fuera del menú lo cierra
        if (estaAbierto() && !menu.contains(e.target) && !boton.contains(e.target)) cerrar();
      });
      $$("a", menu).forEach(function (a) { a.addEventListener("click", cerrar); });
    }
    /* Enlace activo según la sección visible */
    var enlaces = $$(".nav-enlaces a[href^='#'], .menu-movil a[href^='#']");
    if (enlaces.length && "IntersectionObserver" in window) {
      var mapa = {};
      enlaces.forEach(function (a) {
        var id = a.getAttribute("href").slice(1);
        (mapa[id] = mapa[id] || []).push(a);
      });
      var obs = new IntersectionObserver(function (entradas) {
        entradas.forEach(function (en) {
          if (en.isIntersecting && mapa[en.target.id]) {
            enlaces.forEach(function (a) { a.removeAttribute("aria-current"); });
            mapa[en.target.id].forEach(function (a) { a.setAttribute("aria-current", "true"); });
          }
        });
      }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
      Object.keys(mapa).forEach(function (id) { var s = document.getElementById(id); if (s) obs.observe(s); });
    }
  }

  /* ---------- Barra de progreso de lectura ---------- */
  function iniciarProgreso() {
    if (!$(".progreso")) return;
    var marcado = false;
    var calcular = function () {
      marcado = false;
      var max = raiz.scrollHeight - window.innerHeight;
      raiz.style.setProperty("--progreso", max > 0 ? limitar(window.scrollY / max, 0, 1).toFixed(4) : "0");
    };
    window.addEventListener("scroll", function () {
      if (!marcado) { marcado = true; requestAnimationFrame(calcular); }
    }, { passive: true });
    calcular();
  }

  /* ---------- Revelado al hacer scroll (umbral bajo + red de seguridad a los 6 s) ---------- */
  function iniciarRevelado() {
    var items = $$(".revelar");
    if (!items.length) return;
    var revelar = function (el) { el.classList.add("es-visible"); };
    if (!("IntersectionObserver" in window)) { items.forEach(revelar); return; }
    var obs = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (en.isIntersecting) { revelar(en.target); obs.unobserve(en.target); }
      });
    }, { threshold: 0.01, rootMargin: "0px 0px -2% 0px" });
    items.forEach(function (el, i) {
      if (!el.style.getPropertyValue("--retraso") && el.hasAttribute("data-escalonar")) {
        el.style.setProperty("--retraso", (i % 6) * 0.07 + "s");
      }
      obs.observe(el);
    });
    setTimeout(function () {
      items.forEach(function (el) {
        if (!el.classList.contains("es-visible") && el.getBoundingClientRect().top < window.innerHeight) revelar(el);
      });
    }, 6000);
  }

  /* ---------- Foco de luz que sigue al cursor dentro de la tarjeta ---------- */
  function iniciarFocoTarjetas() {
    $$(".tarjeta").forEach(function (t) {
      if (t.dataset.enlazadoFoco) return;          // idempotente
      t.dataset.enlazadoFoco = "1";
      t.addEventListener("pointermove", function (e) {
        var r = t.getBoundingClientRect();
        t.style.setProperty("--mx", (e.clientX - r.left) + "px");
        t.style.setProperty("--my", (e.clientY - r.top) + "px");
      }, { passive: true });
    });
  }

  /* ---------- Inclinación 3D sutil (máx. 6°). Solo con puntero fino ---------- */
  function iniciarInclinar() {
    if (sinPuntero()) return;
    $$("[data-inclinar]").forEach(function (el) {
      if (el.dataset.enlazadoInclinar) return;
      el.dataset.enlazadoInclinar = "1";
      var max = parseFloat(el.getAttribute("data-inclinar")) || 6;
      el.addEventListener("pointermove", function (e) {
        if (movimientoPausado()) return;
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5;
        var y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = "perspective(900px) rotateX(" + (-y * max).toFixed(2) + "deg) rotateY(" + (x * max).toFixed(2) + "deg) translateZ(0)";
      });
      el.addEventListener("pointerleave", function () { el.style.transform = ""; });
    });
  }

  /* ---------- Botón magnético (solo CTA principales; nunca en el envío del formulario) ---------- */
  function iniciarMagnetico() {
    if (sinPuntero()) return;
    $$("[data-magnetico]").forEach(function (el) {
      if (el.dataset.enlazadoMagnetico) return;
      el.dataset.enlazadoMagnetico = "1";
      var fuerza = parseFloat(el.getAttribute("data-magnetico")) || 0.25;
      el.addEventListener("pointermove", function (e) {
        if (movimientoPausado() || el.classList.contains("esta-enviando")) return;
        var r = el.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) * fuerza;
        var dy = (e.clientY - (r.top + r.height / 2)) * fuerza;
        el.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px)";
      });
      el.addEventListener("pointerleave", function () { el.style.transform = ""; });
    });
  }

  /* ---------- Contadores: el HTML ya trae el número final; aquí solo se anima ---------- */
  function iniciarContadores() {
    var items = $$("[data-contador]");
    if (!items.length || !("IntersectionObserver" in window)) return;
    var formato = function (n, dec) { return n.toLocaleString("es-PE", { minimumFractionDigits: dec, maximumFractionDigits: dec }); };
    var obs = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (!en.isIntersecting) return;
        obs.unobserve(en.target);
        var el = en.target;
        var meta = parseFloat(el.getAttribute("data-contador"));
        var dec = parseInt(el.getAttribute("data-decimales") || "0", 10);
        if (isNaN(meta) || movimientoPausado()) return;       // se queda el valor final del HTML
        var dur = 1400, ini = null;
        var paso = function (t) {
          if (ini === null) ini = t;
          var p = limitar((t - ini) / dur, 0, 1);
          var suave = 1 - Math.pow(1 - p, 3);
          el.textContent = formato(meta * suave, dec);
          if (p < 1) requestAnimationFrame(paso); else el.textContent = formato(meta, dec);
        };
        requestAnimationFrame(paso);
      });
    }, { threshold: 0.05, rootMargin: "0px 0px -8% 0px" });
    items.forEach(function (el) { obs.observe(el); });
  }

  /* ---------- Botón visible para pausar animaciones (accesibilidad WCAG 2.2.2) ---------- */
  function iniciarMovimiento() {
    var boton = $("[data-alternar-movimiento]");
    if (!boton) return;
    var pintar = function () {
      var pausado = movimientoPausado();
      boton.setAttribute("aria-pressed", pausado ? "true" : "false");
      boton.setAttribute("aria-label", pausado ? "Reanudar animaciones" : "Pausar animaciones");
    };
    boton.addEventListener("click", function () {
      if (movimientoPausado()) { raiz.removeAttribute("data-movimiento"); guardar("movimiento", "activo"); }
      else { raiz.setAttribute("data-movimiento", "pausado"); guardar("movimiento", "pausado"); }
      pintar();
      window.dispatchEvent(new CustomEvent("movimiento-cambiado"));
    });
    pintar();
  }

  /* ---------- Formulario que arma el mensaje y abre WhatsApp (sin servidor) ----------
     El botón es un enlace <a href="https://wa.me/…">: su href se actualiza con lo escrito
     (codificado con encodeURIComponent) y el clic del propio enlace abre WhatsApp.
     Sin JS, el enlace abre el chat con un mensaje genérico. Nada se guarda en la web. */
  function iniciarFormularioWhatsapp() {
    var form = $("#form-whatsapp");
    if (!form || form.dataset.enlazadoForm) return;
    form.dataset.enlazadoForm = "1";
    var enlace = $("#enviar-whatsapp", form);
    var estado = $("[data-estado]", form);
    var nombre = form.elements["nombre"], nivel = form.elements["nivel"], mensaje = form.elements["mensaje"], evaluacion = form.elements["evaluacion"];
    var numero = form.getAttribute("data-whatsapp") || "51968680665";
    if (!enlace || !nombre || !nivel || !mensaje) return;
    var textosNivel = { inicial: "inicial", primaria: "primaria", otro: "otro nivel (aún no estoy seguro/a)" };
    var limpiar = function (t, max) { return String(t || "").replace(/\s+/g, " ").trim().slice(0, max); };
    var decir = function (txt, tipo) {
      if (!estado) return;
      estado.textContent = txt;                          // textContent: nunca innerHTML
      estado.className = "estado-formulario" + (tipo ? " es-" + tipo : "");
    };
    var armar = function () {
      var n = limpiar(nombre.value, 80).replace(/[.!?,;:\s]+$/, ""), nv = textosNivel[nivel.value] || "", m = limpiar(mensaje.value, 600);
      var partes = ["Hola OPUS EDUCATIVO" + (n ? ", soy " + n : "") + "."];
      if (nv) partes.push("Mi hijo/a está en " + nv + ".");
      if (evaluacion && evaluacion.checked) partes.push("Quisiera agendar la evaluación diagnóstica gratuita.");
      if (m) partes.push(m);
      return partes.join(" ");
    };
    var actualizar = function () {
      enlace.setAttribute("href", "https://wa.me/" + numero + "?text=" + encodeURIComponent(armar()));
    };
    var marcar = function (campo, malo, texto) {
      var error = document.getElementById("error-" + campo.id);
      if (malo) campo.setAttribute("aria-invalid", "true"); else campo.removeAttribute("aria-invalid");
      if (error) error.textContent = malo ? (texto || "") : "";   // textContent: nunca innerHTML
    };
    var enfocar = function (campo) {                     // sin quedar tapado por la cabecera fija
      try { campo.focus({ preventScroll: true }); } catch (e) { campo.focus(); }
      if (campo.scrollIntoView) campo.scrollIntoView({ block: "center", behavior: "auto" });
    };
    var validar = function () {
      var faltaNombre = limpiar(nombre.value, 80).length < 2, faltaNivel = !nivel.value;
      marcar(nombre, faltaNombre, "Escribe tu nombre (al menos 2 letras).");
      marcar(nivel, faltaNivel, "Elige el nivel del niño o niña.");
      if (faltaNombre || faltaNivel) {
        decir("Revisa los campos: " + [faltaNombre ? "tu nombre" : "", faltaNivel ? "el nivel del niño o niña" : ""].filter(Boolean).join(" y ") + ".", "error");
        enfocar(faltaNombre ? nombre : nivel);
        return false;
      }
      return true;
    };
    ["input", "change"].forEach(function (ev) {
      form.addEventListener(ev, function (e) {
        actualizar();
        if (e.target && e.target.getAttribute && e.target.getAttribute("aria-invalid") === "true") marcar(e.target, false);
        if (!form.querySelector("[aria-invalid='true']")) decir("", "");   // borra avisos viejos
      });
    });
    var ultimoClic = 0;
    enlace.addEventListener("click", function (e) {
      if (Date.now() - ultimoClic < 1500) { e.preventDefault(); return; }   // evita abrir 2 pestañas con doble clic
      actualizar();
      if (!validar()) { e.preventDefault(); return; }
      ultimoClic = Date.now();
      decir("Abriendo WhatsApp con tu mensaje… Solo falta que lo envíes.", "ok");
    });
    form.addEventListener("submit", function (e) {       // Enter dentro del formulario
      e.preventDefault();
      actualizar();
      if (validar()) enlace.click();
    });
    actualizar();
  }

  /* ---------- Botón flotante de WhatsApp: aparece al pasar la portada ---------- */
  function iniciarFlotante() {
    var boton = $(".wa-flotante"), heroe = $(".heroe");
    if (!boton || !heroe || !("IntersectionObserver" in window)) { if (boton) boton.classList.add("es-visible"); return; }
    var contacto = $("#contacto");
    var enHeroe = true, enContacto = false;
    var pintar = function () { boton.classList.toggle("es-visible", !enHeroe && !enContacto); };
    new IntersectionObserver(function (en) { enHeroe = en[0].isIntersecting; pintar(); }, { threshold: 0.05 }).observe(heroe);
    if (contacto) new IntersectionObserver(function (en) { enContacto = en[0].isIntersecting; pintar(); }, { threshold: 0.05 }).observe(contacto);
  }

  function arrancar() {
    seguro(iniciarNavegacion, "navegacion");
    seguro(iniciarProgreso, "progreso");
    seguro(iniciarRevelado, "revelado");
    seguro(iniciarFocoTarjetas, "foco-tarjetas");
    seguro(iniciarInclinar, "inclinar");
    seguro(iniciarMagnetico, "magnetico");
    seguro(iniciarContadores, "contadores");
    seguro(iniciarMovimiento, "movimiento");
    seguro(iniciarFormularioWhatsapp, "formulario-whatsapp");
    seguro(iniciarFlotante, "whatsapp-flotante");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrancar);
  else arrancar();
})();
