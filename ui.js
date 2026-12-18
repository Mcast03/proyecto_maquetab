(function () {
  "use strict";
  const I = window.IDML; //atajo al motor

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function h(tag, cls, text) {
    const el = document.createElement(tag); //crea el elemento en memoria
    if (cls) el.className = cls; //coloca las clases si tienen
    if (text != null) el.textContent = text;
    //uso textContent para evitar inyeccion de codigo ya que asi lo trata como texto plano
    return el;
  }

  let toastTimer;
  function toast(msg, ms = 2200) {
    const t = $("#toast"); //busca el id toast
    t.textContent = msg; //metemos el mensaje
    t.classList.add("on"); //anadimos el css
    clearTimeout(toastTimer); //limpiamos si habia un temporizador
    toastTimer = setTimeout(() => t.classList.remove("on"), ms); //activamos el otro temporizador
  }

  //creamos la variable que tendra tantos atributos como caracteristicas el doc y siempre miramos la misma
  const S = {
    sess: null, //sesion del documento abierto
    name: "", //nombre del archivo
    buf: null, //contenido original (ArrayBuffer)
    cur: null, //historia abierta en el editor
    sel: null, //seleccion actual
    dirty: false, //hay cambios sin guardar?
    view: "maquetacion", //maquetacion == editor / layout == maquetacion
    zoom: 1, //nivel de zoom
  };

  function aplicarTema(tema, mantiene) {
    document.documentElement.dataset.tema = tema;
    if (mantiene) localStorage.setItem("tema_idml", tema);
    const meta = document.querySelector('meta[name="color-tema"]');
    if (meta) meta.content = tema === "claro" ? "#e9e9ee" : "#111114";
  }

  function cambiarTema() {
    const alternar =
      document.documentElement.dataset.tema === "claro" ? "oscuro" : "claro";
    aplicarTema(alternar, true);
  }

  async function abrirBuffer(buf, name) {
    try {
      S.sess = await I.abrirIDML(JSZip, buf);
      S.name = name;
      S.buf = buf;
      $("#bienvenida").hidden = true; //establecemos los valores a las variables
      $("#app").hidden = false;
      renderFileList();
    } catch (err) {
      console.log(err);
      toast("No se pudo abrir el archivo: " + err.message);
    }
  }

  async function abrirArchivo(archivo) {
    if (!archivo) return;
    abrirBuffer(await archivo.arrayBuffer(), archivo.name);
  }

  $("#botonAbrir").addEventListener("click", () => $("#meterArchivo").click());
  $("#meterArchivo").addEventListener("change", (e) =>
    abrirArchivo(e.target.files[0]),
  ); //el target es sobre una propiedad del navegador

  //arrastrar y soltar sobre toda la ventana
  addEventListener("dragover", (e) => e.preventDefault()); //sin esto lo abre el navegar en vez de dentro de la app
  addEventListener("drop", (e) => {
    e.preventDefault();
    abrirArchivo(e.dataTransfer.files[0]);
  });

  function renderFileList() {
    const lista = $("#listaArchivos");
    lista.innerHTML = "";

    [...S.sess.spreadPaths, ...S.sess.storyPaths].forEach(path => {
      const li = h("li", null, path);
      lista.appendChild(li);
    });
  }

  document.getElementById("botonTema").addEventListener("click", cambiarTema);
})();
