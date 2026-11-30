/* Script mínimo y bloqueante en <head>: marca que hay JS y recupera la preferencia de
   «pausar animaciones». Es un archivo externo (no en línea) porque la CSP prohíbe scripts en línea.
   La web es solo de tema claro («Futurista luminoso»). */
(function () {
  "use strict";
  var raiz = document.documentElement;
  raiz.classList.add("js");
  try {
    if (localStorage.getItem("movimiento") === "pausado") raiz.setAttribute("data-movimiento", "pausado");
  } catch (e) { /* almacenamiento bloqueado: animaciones activas por defecto */ }
})();
