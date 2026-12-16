import { buscarSalaPorId, type IdSala } from "../../shared/src/catalogoSalas.js";
import { planoCampus, type CapaCampus, type ElementoCampus, type PuntoPlano } from "./planoCampus.js";
import { altoMapa, altoPlano, anchoMapa, radioHito, zonasSinUbicacion } from "./zonasMapa.js";

// Orden de dibujo que sitúa los edificios sobre caminos y los hitos sobre sus huellas.
const capasPlano: readonly CapaCampus[] = [
  "recinto", "pista", "cancha", "laguna", "estacionamiento", "avenida", "via", "sendero", "edificio", "hito",
];

// Colores distintos por uso para que el plano se pueda leer sin rótulos.
const colorPorCapa: Record<CapaCampus, string> = {
  recinto: "#f2edcf",
  pista: "#b79573",
  cancha: "#77ab7b",
  laguna: "#80bfd0",
  estacionamiento: "#c1c6c0",
  avenida: "#fff0b9",
  via: "#fffaf0",
  sendero: "#b2896b",
  edificio: "#d0ae91",
  hito: "#84624f",
};

// Posiciones interiores y ángulos ajustados a las huellas estrechas del extracto.
const rotulos: readonly [nombre: string, posicion: PuntoPlano, angulo?: number, ancho?: number][] = [
  ["Vía Colombia", [140, 510], -1.31],
  ["Colegio Loyola", [610, 130]],
  ["Canchas", [311, 349]],
  ["Canchas", [649, 422]],
  ["Canchas", [805, 364], 1.43, 32],
  ["Ing. Industrial", [287, 747], 1.21, 120],
  ["Comunicación Social", [347, 898], 1.2, 106],
  ["Casa del\nEstudiante", [432, 825], 0, 58],
  ["Biblioteca", [550, 803], -.65, 70],
  ["Módulo 1", [780, 806], -.72, 65],
  ["Módulo A2", [666, 864], -.72, 65],
  ["Módulo AR", [609, 938], -.72, 62],
  ["Módulo A4", [532, 994], -.72, 74],
  ["CV", [567, 767], 0, 19],
  ["A", [465, 901], 0, 15],
  ["↑ N", [901, 67]],
];

// Todas las zonas seleccionables usan el mismo relleno, borde y brillo.
const tinteZona = { base: "#8dc9bc", borde: "#2b645e", brillo: "#e9ffab", bordeBrillo: "#426619" };

// Los contornos y sus áreas clicables comparten los mismos vértices proyectados.
function trazar(contexto: CanvasRenderingContext2D, puntos: readonly PuntoPlano[]): void {
  contexto.beginPath();
  for (const [indice, [x, y]] of puntos.entries()) {
    if (indice === 0) contexto.moveTo(x, y);
    else contexto.lineTo(x, y);
  }
}

// Pinta una huella o una ruta con un tratamiento acorde a su uso.
function dibujarElemento(contexto: CanvasRenderingContext2D, [capa, puntos, id]: ElementoCampus, enfocada?: IdSala): void {
  contexto.setLineDash([]);
  if (capa === "hito") {
    const punto = puntos[0];
    if (punto === undefined) return;
    contexto.beginPath();
    contexto.arc(...punto, radioHito, 0, Math.PI * 2);
    pintarZona(contexto, id !== undefined && id === enfocada);
    return;
  }

  trazar(contexto, puntos);
  if (capa === "avenida" || capa === "via" || capa === "sendero") {
    const ancho = capa === "avenida" ? 13 : capa === "via" ? 8 : 2;
    if (capa === "sendero") contexto.setLineDash([5, 5]);
    else {
      contexto.lineWidth = ancho + 3;
      contexto.strokeStyle = "#aaa994";
      contexto.stroke();
    }
    contexto.lineWidth = ancho;
    contexto.strokeStyle = colorPorCapa[capa];
    contexto.stroke();
    return;
  }

  contexto.closePath();
  if (id !== undefined) {
    pintarZona(contexto, id === enfocada);
    return;
  }
  contexto.fillStyle = colorPorCapa[capa];
  contexto.fill();
  contexto.lineWidth = 1.5;
  contexto.strokeStyle = "#746956";
  contexto.stroke();
}

// El refuerzo del borde hace visible la zona enfocada incluso sobre la trama urbana.
function pintarZona(contexto: CanvasRenderingContext2D, resaltada: boolean): void {
  contexto.save();
  if (resaltada) {
    contexto.shadowColor = tinteZona.brillo;
    contexto.shadowBlur = 18;
  }
  contexto.fillStyle = resaltada ? tinteZona.brillo : tinteZona.base;
  contexto.strokeStyle = resaltada ? tinteZona.bordeBrillo : tinteZona.borde;
  contexto.lineWidth = resaltada ? 3 : 2;
  contexto.fill();
  contexto.stroke();
  contexto.restore();
}

// El ancho máximo mantiene cada línea dentro de su huella o ficha.
function escribirRotulo(contexto: CanvasRenderingContext2D, nombre: string, posicion: PuntoPlano, angulo = 0, ancho = 165): void {
  contexto.save();
  contexto.translate(...posicion);
  contexto.rotate(angulo);
  contexto.textAlign = "center";
  contexto.textBaseline = "middle";
  contexto.font = "bold 14px system-ui";
  contexto.fillStyle = "#173e38";
  const lineas = nombre.split("\n");
  lineas.forEach((linea, indice) => contexto.fillText(linea, 0, (indice - (lineas.length - 1) / 2) * 16, ancho));
  contexto.restore();
}

// Los destinos sin coordenadas válidas tienen un espacio propio al pie del mismo visor.
function dibujarFichas(contexto: CanvasRenderingContext2D, enfocada?: IdSala): void {
  contexto.fillStyle = "#e7efdb";
  contexto.fillRect(0, altoPlano, anchoMapa, altoMapa - altoPlano);
  escribirRotulo(contexto, "Destinos sin ubicación confirmada", [480, 1168], 0, 340);
  for (const { id, contorno } of zonasSinUbicacion) {
    const inicio = contorno[0];
    if (inicio === undefined) continue;
    trazar(contexto, contorno);
    contexto.closePath();
    pintarZona(contexto, id === enfocada);
    const nombre = buscarSalaPorId(id)?.nombre ?? id;
    const separador = nombre.length > 22 ? nombre.lastIndexOf(" ", Math.ceil(nombre.length / 2)) : -1;
    const rotulo = separador > 0 ? nombre.slice(0, separador) + "\n" + nombre.slice(separador + 1) : nombre;
    escribirRotulo(contexto, rotulo, [inicio[0] + 88, inicio[1] + 37]);
  }
}

// Compone los cuatro sectores a la misma escala y sin costuras entre ellos.
export function dibujarMapa(contexto: CanvasRenderingContext2D, enfocada?: IdSala): void {
  contexto.save();
  try {
    contexto.fillStyle = "#b8ceb0";
    contexto.fillRect(0, 0, anchoMapa, altoMapa);
    contexto.lineJoin = "round";
    contexto.lineCap = "round";
    for (const capa of capasPlano) {
      for (const elemento of planoCampus) {
        if (elemento[0] === capa) dibujarElemento(contexto, elemento, enfocada);
      }
    }
    for (const rotulo of rotulos) escribirRotulo(contexto, ...rotulo);
    dibujarFichas(contexto, enfocada);
  } finally {
    contexto.restore();
  }
}
