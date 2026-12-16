import { esSalaJugable, type IdSala } from "../../shared/src/catalogoSalas.js";
import { planoCampus, type CapaCampus, type ElementoCampus, type PuntoPlano } from "./planoCampus.js";
import { altoMapa, anchoMapa, radioHito } from "./zonasMapa.js";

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

// Los desplazamientos de los rótulos evitan tapar edificios pequeños en la vista móvil.
const rotulos: readonly [nombre: string, posicion: PuntoPlano, ancla?: PuntoPlano, sala?: IdSala][] = [
  ["Vía Colombia", [141, 553]],
  ["Colegio Loyola", [585, 123]],
  ["Canchas", [311, 349]],
  ["Ing. Industrial", [161, 737], [297, 748]],
  ["Comunicación Social", [158, 909], [344, 877], "comunicacionSocial"],
  ["Casa del Estudiante", [444, 695], [435, 828], "casaEstudiante"],
  ["Biblioteca", [690, 755], [558, 799]],
  ["Módulo 1", [808, 810]],
  ["Módulo A2", [749, 913], [660, 880]],
  ["Módulo AR", [704, 980], [608, 937]],
  ["Módulo A4", [540, 1039], [527, 998]],
];

// Los contornos y sus áreas clicables comparten los mismos vértices proyectados.
function trazar(contexto: CanvasRenderingContext2D, puntos: readonly PuntoPlano[]): void {
  contexto.beginPath();
  for (const [indice, [x, y]] of puntos.entries()) {
    if (indice === 0) contexto.moveTo(x, y);
    else contexto.lineTo(x, y);
  }
}

// Pinta una huella o una ruta con un tratamiento acorde a su uso.
function dibujarElemento(contexto: CanvasRenderingContext2D, [capa, puntos, id]: ElementoCampus): void {
  const activa = id !== undefined && esSalaJugable(id);
  contexto.setLineDash([]);
  if (capa === "hito") {
    const punto = puntos[0];
    if (punto === undefined) return;
    contexto.beginPath();
    contexto.arc(...punto, radioHito, 0, Math.PI * 2);
    contexto.fillStyle = colorPorCapa.hito;
    contexto.fill();
    contexto.strokeStyle = "#fff8e8";
    contexto.lineWidth = 3;
    contexto.stroke();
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
  contexto.fillStyle = activa ? "#72c6c0" : colorPorCapa[capa];
  contexto.fill();
  contexto.lineWidth = activa ? 4 : 1.5;
  contexto.strokeStyle = activa ? "#176968" : "#746956";
  contexto.stroke();
}

// Etiquetas con halo para que sigan siendo legibles al pasar por encima de un camino.
function dibujarRotulos(contexto: CanvasRenderingContext2D): void {
  contexto.setLineDash([]);
  contexto.textAlign = "center";
  contexto.textBaseline = "middle";
  for (const [nombre, posicion, ancla, sala] of rotulos) {
    if (ancla !== undefined) {
      trazar(contexto, [posicion, ancla]);
      contexto.lineWidth = 2;
      contexto.strokeStyle = "#485c51";
      contexto.stroke();
    }
    contexto.font = sala === undefined ? "bold 22px system-ui" : "bold 25px system-ui";
    contexto.lineWidth = 6;
    contexto.strokeStyle = "#fff9e9";
    contexto.fillStyle = sala === undefined ? "#344e44" : "#105b59";
    contexto.strokeText(nombre, ...posicion);
    contexto.fillText(nombre, ...posicion);
  }
  contexto.font = "bold 23px system-ui";
  contexto.fillText("↑ N", 902, 68);
}

// Compone los cuatro sectores a la misma escala y sin costuras entre ellos.
export function dibujarMapa(contexto: CanvasRenderingContext2D): void {
  contexto.save();
  try {
    contexto.fillStyle = "#b8ceb0";
    contexto.fillRect(0, 0, anchoMapa, altoMapa);
    contexto.lineJoin = "round";
    contexto.lineCap = "round";
    for (const capa of capasPlano) {
      for (const elemento of planoCampus) {
        if (elemento[0] === capa) dibujarElemento(contexto, elemento);
      }
    }
    dibujarRotulos(contexto);
  } finally {
    contexto.restore();
  }
}
