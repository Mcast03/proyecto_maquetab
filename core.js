(function (root) {
  "use strict";
  async function abrirIDML(JSZip, buf) {
    //recibe la libreria y idml
    const zip = await JSZip.loadAsync(buf); //pasa los datos para que los descomprima
    const sess = {
      zip,
      archivo: Object.keys(zip.files).filter((n) => !zip.files[n].dir),
      //saca todos los archivos de la carpeta zip y se queda con los que no son .dir
    };
    return sess;
  }
  root.IDML = {
    abrirIDML,
  };
})(typeof window !== "undefined" ? window : globalThis);
