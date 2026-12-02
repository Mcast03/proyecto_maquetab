(function () {
  "use strict";
  const I = window.IDML; //atajo al motor
  function aplicarTema(tema, mantiene) {
    document.documentElement.dataset.tema = tema;
    if (mantiene) localStorage.setItem("tema_idml", tema);
    const meta = document.querySelector("meta[name= color-tema]");
    if (meta) meta.content = tema === "claro" ? "#e9e9ee" : "#111114";
  }
  function cambiarTema() {
    const alternar =
      document.documentElement.dataset.tema === "claro" ? "oscuro" : "claro";
    aplicarTema(alternar, true);
  }

  document.getElementById("botonTema").addEventListener("click", cambiarTema);
})();
