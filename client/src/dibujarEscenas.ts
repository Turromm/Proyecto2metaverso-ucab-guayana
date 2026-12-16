import {
  escenaCasaEstudiante,
  escenaComunicacionSocial,
  type EscenaSala,
  type ZonaEscena,
} from "../../shared/src/dimensionesSalas.js";

// Colores planos de cada rincón. El dibujo sigue siendo Canvas 2D, sin motor.
const colorZona: Record<ZonaEscena["id"], string> = {
  redaccion: "#d9e7f2",
  cabina: "#f3e6c8",
  estudio: "#dfe8dc",
  areaNo: "#e7c6ef",
  banos: "#d5e6f5",
  planta: "#e5efe6",
  recinto: "#e5efe6",
  rampa: "#efe6d4",
  plataforma: "#c9ddf6",
  escaleras: "#f4cfcf",
  cantina: "#f0d7b8",
  banesco: "#d7ebdd",
  entrada1: "#f6f0e4",
  entrada2: "#f6f0e4",
  entrada3: "#f6f0e4",
  entrada4: "#f6f0e4",
};

// Tres peldaños. El rojo sube hasta la plataforma azul; el azul es esa plataforma.
function dibujarPeldaños(
  contexto: CanvasRenderingContext2D,
  zona: ZonaEscena,
  color: string,
): void {
  contexto.fillStyle = color;
  const altoPeldano = 6;
  const inicio = zona.y + 40;
  for (let peldaño = 0; peldaño < 3; peldaño += 1) {
    contexto.fillRect(
      zona.x + 18,
      inicio + peldaño * 14,
      zona.ancho - 36,
      altoPeldano,
    );
  }
}

// Dibuja escritorios o el detalle de cada rincón de la Casa del Estudiante.
function dibujarDetalle(
  contexto: CanvasRenderingContext2D,
  zona: ZonaEscena,
): void {
  contexto.fillStyle = "#8aa0b4";
  if (zona.id === "redaccion") {
    const margen = 28;
    const anchoPieza = zona.ancho - margen * 2;
    for (let fila = 0; fila < 3; fila += 1) {
      contexto.fillRect(zona.x + margen, zona.y + 70 + fila * 90, anchoPieza, 36);
    }
    return;
  }
  if (zona.id === "cabina" || zona.id === "estudio") {
    contexto.fillRect(zona.x + 24, zona.y + 64, zona.ancho - 48, zona.alto - 96);
    return;
  }
  if (zona.id === "areaNo") {
    contexto.fillStyle = "#9a4ea6";
    for (let linea = 0; linea < 6; linea += 1) {
      contexto.fillRect(zona.x + 28 + linea * 34, zona.y + 52, 4, zona.alto - 72);
    }
    return;
  }
  if (zona.id === "banos") {
    const anchoPuesto = (zona.ancho - 48) / 2;
    contexto.fillStyle = "#8fb4d4";
    contexto.fillRect(zona.x + 16, zona.y + 46, anchoPuesto, zona.alto - 62);
    contexto.fillRect(zona.x + 32 + anchoPuesto, zona.y + 46, anchoPuesto, zona.alto - 62);
    contexto.fillStyle = "#172c3d";
    contexto.fillText("B", zona.x + 16 + anchoPuesto / 2, zona.y + 46 + (zona.alto - 62) / 2);
    contexto.fillText("B", zona.x + 32 + anchoPuesto + anchoPuesto / 2, zona.y + 46 + (zona.alto - 62) / 2);
    return;
  }
  if (zona.id === "rampa") {
    contexto.fillStyle = "#8a7560";
    for (let linea = 0; linea < 6; linea += 1) {
      contexto.fillRect(zona.x + 8, zona.y + 36 + linea * 20, zona.ancho - 16, 3);
    }
    return;
  }
  if (zona.id === "plataforma") {
    dibujarPeldaños(contexto, zona, "#3d6fbf");
    return;
  }
  if (zona.id === "escaleras") {
    dibujarPeldaños(contexto, zona, "#c44949");
    return;
  }
  if (zona.id === "cantina") {
    contexto.fillStyle = "#b9834a";
    contexto.fillRect(zona.x + 16, zona.y + 40, zona.ancho - 32, 10);
    contexto.fillStyle = "#172c3d";
    contexto.fillText("CD", zona.x + zona.ancho / 2, zona.y + 64);
    return;
  }
  if (zona.id === "banesco") {
    contexto.fillStyle = "#6e9a78";
    contexto.fillRect(zona.x + 16, zona.y + 46, zona.ancho - 32, 18);
    return;
  }
  if (
    zona.id === "entrada1" ||
    zona.id === "entrada2" ||
    zona.id === "entrada3" ||
    zona.id === "entrada4"
  ) {
    contexto.fillStyle = "#30465a";
    contexto.fillRect(zona.x + zona.ancho / 2 - 14, zona.y + zona.alto - 14, 28, 10);
    return;
  }
}

// Pinta una sala asignada: título, rincones y el nombre de cada uno.
export function dibujarEscena(
  contexto: CanvasRenderingContext2D,
  escena: EscenaSala,
): void {
  contexto.save();
  try {
    contexto.fillStyle = "#e6edf2";
    contexto.fillRect(0, 0, escena.ancho, escena.alto);
    contexto.fillStyle = "#172c3d";
    contexto.font = "16px sans-serif";
    contexto.textAlign = "center";
    contexto.textBaseline = "middle";
    contexto.fillText(escena.nombre, escena.ancho / 2, 24);

    contexto.strokeStyle = "#30465a";
    contexto.lineWidth = 2;
    contexto.font = "14px sans-serif";
    for (const zona of escena.zonas) {
      contexto.fillStyle = colorZona[zona.id];
      contexto.fillRect(zona.x, zona.y, zona.ancho, zona.alto);
      contexto.strokeRect(zona.x, zona.y, zona.ancho, zona.alto);
      dibujarDetalle(contexto, zona);
      contexto.fillStyle = "#172c3d";
      contexto.fillText(zona.nombre, zona.x + zona.ancho / 2, zona.y + 28);
    }
  } finally {
    contexto.restore();
  }
}

// Muestra la redacción, la cabina y el estudio de Comunicación Social.
export function dibujarComunicacionSocial(
  contexto: CanvasRenderingContext2D,
): void {
  dibujarEscena(contexto, escenaComunicacionSocial);
}

// Muestra la planta de la Casa del Estudiante: entradas, escaleras, rampa y baños.
export function dibujarCasaEstudiante(
  contexto: CanvasRenderingContext2D,
): void {
  dibujarEscena(contexto, escenaCasaEstudiante);
}
