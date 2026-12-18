(function (root) {
  "use strict";

  // ── UTILIDADES (mismo nivel, accesibles por todas las funciones) ──

  const nomLocal = (n) => n.localName || String(n.nodeName).replace(/^.*:/, "");

  const hijos = (element) =>
    Array.from(element.childNodes).filter((n) => n.nodeType === 1);

  const atribOff = (element) => {
    const obj = {};
    for (const atr of Array.from(element.attributes)) obj[atr.name] = atr.value;
    return obj;
  };

  const mismosAtrib = (a, b) => {
    const keyA = Object.keys(a);
    const keyB = Object.keys(b);
    return (
      keyA.length === keyB.length && keyA.every((key) => a[key] === b[key])
    );
  };

  function parseXML(texto) {
    const doc = new DOMParser().parseFromString(texto, "application/xml");
    if (doc.getElementsByTagName("parsererror").length)
      throw new Error("XML no valido");
    return doc;
  }

  const declaracionXML =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

  function parseString(doc) {
    const textoPalno = new XMLSerializer().serializeToString(doc);
    return textoPalno.indexOf("<?xml") === 0
      ? textoPalno
      : declaracionXML + textoPalno;
  }

  // Saca los 6 numeros de transformacion de un elemento XML.
  // Si no tiene, devuelve [1,0,0,1,0,0] = "sin mover ni girar".
  const matOf = (element) => {
    const posNodo = (element.getAttribute("ItemTransform") || "1 0 0 1 0 0")
      .split(/\s+/)
      .map(Number);
    return posNodo.length === 6 ? posNodo : [1, 0, 0, 1, 0, 0];
  };

  // Aplica una transformacion a un punto (x, y), devuelve [nuevaX, nuevaY].
  const aplicarMovimiento = (posActual, x, y) => [
    posActual[0] * x + posActual[2] * y + posActual[4],
    posActual[1] * x + posActual[3] * y + posActual[5],
  ];

  // ── FUNCIONES DE LECTURA ──

  async function leerXML(zip, path) {
    const objZip = zip.file(path);
    if (!objZip) throw new Error("Falta " + path);
    return parseXML(await objZip.async("string"));
  }

  function analizarPliego(doc, indicePliego) {
    const pliego = hijos(doc.documentElement)
      .find((e) => nomLocal(e) === "Spread");
    const paginas = [], marcos = [];

    for (const pagina of hijos(pliego).filter((e) => nomLocal(e) === "Page")) {
      const [y1, x1, y2, x2] = pagina
        .getAttribute("GeometricBounds")
        .split(/\s+/)
        .map(Number);
      const m = matOf(pagina);
      const [posX, posY] = aplicarMovimiento(m, x1, y1);
      paginas.push({
        self: pagina.getAttribute("Self"),
        name: pagina.getAttribute("Name"),
        pliego: indicePliego,
        x: posX, y: posY,
        w: x2 - x1, h: y2 - y1,
      });
    }

    for (const marcoTexto of hijos(pliego).filter((e) => nomLocal(e) === "TextFrame")) {
      const m = matOf(marcoTexto);
      const anclas = Array.from(marcoTexto.getElementsByTagName("PathPointType"))
        .map((p) => p.getAttribute("Anchor").split(/\s+/).map(Number))
        .map(([x, y]) => aplicarMovimiento(m, x, y));
      if (!anclas.length) continue;
      const xs = anclas.map((a) => a[0]);
      const ys = anclas.map((a) => a[1]);
      const caja = {
        x1: Math.min(...xs), y1: Math.min(...ys),
        x2: Math.max(...xs), y2: Math.max(...ys),
      };
      const cajaX = (caja.x1 + caja.x2) / 2;
      const cajaY = (caja.y1 + caja.y2) / 2;
      const pagina = paginas.find(
        (p) =>
          cajaX >= p.x && cajaX <= p.x + p.w &&
          cajaY >= p.y && cajaY <= p.y + p.h
      ) || paginas[0];
      marcos.push({
        self: marcoTexto.getAttribute("Self"),
        story: marcoTexto.getAttribute("ParentStory"),
        prev: marcoTexto.getAttribute("PreviousTextFrame"),
        next: marcoTexto.getAttribute("NextTextFrame"),
        pliego: indicePliego,
        pageSelf: pagina && pagina.self,
        ...caja,
        el: marcoTexto,
      });
    }

    return { paginas, frames: marcos };
  }

  //FUNCION PRINCIPAL

  async function abrirIDML(JSZip, buf) {
    const zip = await JSZip.loadAsync(buf);

    if (!zip.file("designmap.xml"))
      throw new Error("No es un IDML (falta el designmap.xml)");

    // 1. Crear sesion
    const sesion = {
      zip,
      deleted: new Set(),
    };  // CERRADO aqui

    // 2. Leer designmap y sacar rutas
    const parseoADOM = await leerXML(zip, "designmap.xml");
    sesion.designmap = { path: "designmap.xml", doc: parseoADOM, dirty: false };

    const nodoRaiz = parseoADOM.documentElement;
    const referencia = (etiqueta) =>
      hijos(nodoRaiz)
        .filter((e) => nomLocal(e) === etiqueta)
        .map((e) => e.getAttribute("src"));
    sesion.spreadPaths = referencia("Spread");
    sesion.storyPaths = referencia("Story");

    // 3. Tamaño de página
    const preferenciasDocumento = hijos(nodoRaiz).find(
      (e) => nomLocal(e) === "DocumentPreference",
    );
    sesion.pageSize = preferenciasDocumento
      ? {
          w: +preferenciasDocumento.getAttribute("PageWidth"),
          h: +preferenciasDocumento.getAttribute("PageHeight"),
        }
      : { w: 595, h: 842 };

    // 4. Cargar pliegos y extraer páginas y marcos
    sesion.pliegos = [];
    sesion.paginas = [];
    sesion.frames = [];

    for (let i = 0; i < sesion.spreadPaths.length; i++) {
      const path = sesion.spreadPaths[i];
      const doc = await leerXML(zip, path);
      sesion.pliegos.push({ path, doc, dirty: false });
      const r = analizarPliego(doc, i);
      sesion.paginas.push(...r.paginas);
      sesion.frames.push(...r.frames);
    }

    return sesion;  // ← ÚLTIMO: devuelve todo montado
  }

  root.IDML = {
    abrirIDML,
  };
})(typeof window !== "undefined" ? window : globalThis);