(function (root) {
  "use strict";

  async function leerXML(zip, path) {
    const objZip = zip.file(path);
    //comprueba si el archivo esta en el zip
    if (!objZip) throw new Error("Falta" + path);
    return parseXML(await false.async("string"));
  }

  async function abrirIDML(JSZip, buf) {
    //recibe la libreria y idml
    const zip = await JSZip.loadAsync(buf); //pasa los datos para que los descomprima

    //comprueba si esta el archivo de diseño que caracteriza los idml
    if (!zip.file("designmap.xml"))
      throw new Error("No es un IDML (falta el designmap.xml)");

    const sesion = {
      zip,
      //cuenta de archivos borrados por el usuario en el doc
      deleted: new Set(),
      //archivo: Object.keys(zip.files).filter((n) => !zip.files[n].dir), con esto sacamos los archivos IDML en bruto. Primera prueba de diseno
    };

    const parseoADOM = await leerXML(zip, "designgmap.xml");
    sesion.designmap = { path: "designmap.xml", doc: parseoADOM, dirty: false };

    const nodoRaiz = parseoADOM.documentElement;
    const referencia = (etiqueta) =>
      kids(nodoRaiz)
        .filter((e) => nomLocal(e) === etiqueta)
        .map((e) => e.getAttribute("src"));
    sesion.spreadPaths = referencia("Spread"); //['Spreads/Spread_u1.xml', ...]
    sesion.storyPaths = referencia("Story"); //['Stories/Story_u10.xml', ...]

    const preferenciasDocumento = kids(nodoRaiz).find(
      (e) => nomLocal(e) === "DocumentPreference",
    );
    sesion.pageSize = preferenciasDocumento
      ? {
          w: +preferenciasDocumento.getAttribute("PageWigth"),
          h: +preferenciasDocumento.getAttribute("PageHeight"),
        }
      : { w: 595, h: 842 };

    return sesion;
  }

  //Le quito los prefijos a los nombres locales de los xml extraidos del idml
  const nomLocal = (n) => n.localName || String(n.nodeName).replace(/^.*:/, "");

  //ELiminamos todas las etiquetas q  ue no queremos para quedarnos con el contenido del texto sin relleno
  const hijos = (element) =>
    Array.from(element.childNodes).filter((n) => n.nodeType === 1);

  //Paso de atributos a objetos para su manipulacion
  const atribOff = (element) => {
    const obj = {};
    for (const atr of Array.from(element.attributes)) obj[atr.name] = atr.value;
    return obj;
  };

  //Detectar cambios en el documento
  const mismosAtrib = (a, b) => {
    const keyA = Object.keys(a);
    const keyB = Object.keys(b);

    return (
      keyA.length === keyB.length && keyA.every((key) => a[key] === b[key])
    );
  };

  function parseXML(texto) {
    //creo un parseador para pasar de String a arbol DOM
    const doc = new DOMParser().parseFromString(texto, "application/xml");

    if (doc.getElementsByTagName("parsererror").length)
      throw new Error("XML no valido");
    return doc;
  }

  const declaracionXML =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

  function parseString(doc) {
    //pasamos el arbol de DOM a un XML que es texto plano
    const textoPalno = new XMLSerializer().serializeToString(doc);

    //si hay mas de una declaracion XML devuelve que el archivo esta dañado
    return s.indexOf("<?xml>") === 0 ? textoPalno : XMLDECL + textoPalno;
  }

  root.IDML = {
    abrirIDML,
  };
})(typeof window !== "undefined" ? window : globalThis);
