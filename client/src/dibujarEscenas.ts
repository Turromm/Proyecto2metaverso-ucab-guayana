import {
  escenaCasaEstudiante,
  escenaComunicacionSocial,
  type EscenaSala,
  type ZonaEscena,
} from "../../shared/src/dimensionesSalas.js";

type Vertice = readonly [number, number];

// Colores de Comunicación Social. La Casa del Estudiante se traza con el croquis, no con estas cajas.
const colorZona: Record<"redaccion" | "cabina" | "estudio", string> = {
  redaccion: "#d9e7f2",
  cabina: "#f3e6c8",
  estudio: "#dfe8dc",
};

function trazar(
  contexto: CanvasRenderingContext2D,
  vertices: readonly Vertice[],
): void {
  const primero = vertices[0];
  if (primero === undefined) return;
  contexto.beginPath();
  contexto.moveTo(primero[0], primero[1]);
  for (let indice = 1; indice < vertices.length; indice += 1) {
    const vertice = vertices[indice];
    if (vertice === undefined) continue;
    contexto.lineTo(vertice[0], vertice[1]);
  }
  contexto.closePath();
}

function pintarFigura(
  contexto: CanvasRenderingContext2D,
  vertices: readonly Vertice[],
  relleno: string,
): void {
  trazar(contexto, vertices);
  contexto.fillStyle = relleno;
  contexto.fill();
  contexto.strokeStyle = "#1b3346";
  contexto.lineWidth = 3;
  contexto.stroke();
}

function segmento(
  contexto: CanvasRenderingContext2D,
  desde: Vertice,
  hasta: Vertice,
): void {
  contexto.beginPath();
  contexto.moveTo(desde[0], desde[1]);
  contexto.lineTo(hasta[0], hasta[1]);
  contexto.stroke();
}

function corteVertical(
  poligono: readonly Vertice[],
  x: number,
): readonly [Vertice, Vertice] | null {
  const cortes: number[] = [];
  for (let indice = 0; indice < poligono.length; indice += 1) {
    const desde = poligono[indice];
    const hasta = poligono[(indice + 1) % poligono.length];
    if (desde === undefined || hasta === undefined || desde[0] === hasta[0]) continue;
    const cruza = (desde[0] <= x && hasta[0] >= x) || (hasta[0] <= x && desde[0] >= x);
    if (!cruza) continue;
    const avance = (x - desde[0]) / (hasta[0] - desde[0]);
    cortes.push(desde[1] + avance * (hasta[1] - desde[1]));
  }
  if (cortes.length < 2) return null;
  cortes.sort((primero, segundo) => primero - segundo);
  const arriba = cortes[0];
  const abajo = cortes[cortes.length - 1];
  if (arriba === undefined || abajo === undefined || abajo - arriba < 8) return null;
  return [[x, arriba + 4], [x, abajo - 4]];
}

function entre(desde: Vertice, hasta: Vertice, avance: number): Vertice {
  return [
    desde[0] + (hasta[0] - desde[0]) * avance,
    desde[1] + (hasta[1] - desde[1]) * avance,
  ];
}

// Planta del croquis: contorno irregular, no la cuadrícula de barra, mesas y fila.
function dibujarPlantaCasaEstudiante(
  contexto: CanvasRenderingContext2D,
  escena: EscenaSala,
): void {
  const contorno: readonly Vertice[] = [
    [70, 328],
    [248, 70],
    [610, 54],
    [742, 92],
    [888, 176],
    [916, 300],
    [878, 328],
    [904, 372],
    [840, 514],
    [492, 522],
    [430, 404],
    [118, 444],
  ];
  const zonaNo: readonly Vertice[] = [
    [70, 328],
    [248, 70],
    [220, 230],
    [176, 330],
  ];
  const plataforma: readonly Vertice[] = [
    [188, 336],
    [228, 228],
    [552, 210],
    [520, 322],
  ];
  const escaleras: readonly Vertice[] = [
    [150, 400],
    [188, 336],
    [520, 322],
    [486, 390],
  ];
  const banos: readonly Vertice[] = [
    [596, 82],
    [768, 124],
    [736, 198],
    [572, 164],
  ];
  const frenteOrigen: Vertice = [122, 442];
  const frenteDestino: Vertice = [426, 406];
  const haciaDentro: Vertice = [-6, -22];
  const frentes: readonly {
    desde: number;
    hasta: number;
    relleno: string;
    nombre: string;
    extra?: string;
  }[] = [
    { desde: 0.02, hasta: 0.1, relleno: "#f6f0e4", nombre: "1" },
    { desde: 0.1, hasta: 0.3, relleno: "#f0d7b8", nombre: "Cantina", extra: "CD" },
    { desde: 0.3, hasta: 0.56, relleno: "#d7ebdd", nombre: "Banesco" },
    { desde: 0.56, hasta: 0.7, relleno: "#f6f0e4", nombre: "2" },
    { desde: 0.7, hasta: 0.84, relleno: "#f6f0e4", nombre: "3" },
    { desde: 0.84, hasta: 0.98, relleno: "#f6f0e4", nombre: "4" },
  ];

  contexto.save();
  try {
    contexto.fillStyle = "#e6edf2";
    contexto.fillRect(0, 0, escena.ancho, escena.alto);
    contexto.fillStyle = "#172c3d";
    contexto.font = "16px sans-serif";
    contexto.textAlign = "center";
    contexto.textBaseline = "middle";
    contexto.fillText(escena.nombre, escena.ancho / 2, 24);

    pintarFigura(contexto, contorno, "#e7f0e4");
    pintarFigura(contexto, zonaNo, "#e4c4ee");
    pintarFigura(contexto, plataforma, "#c5ddf8");
    pintarFigura(contexto, escaleras, "#f6d0d0");
    pintarFigura(contexto, banos, "#d3e6f6");

    contexto.strokeStyle = "#9a4aa8";
    contexto.lineWidth = 3;
    for (let linea = 0; linea < 5; linea += 1) {
      const corte = corteVertical(zonaNo, 96 + linea * 22);
      if (corte === null) continue;
      segmento(contexto, corte[0], corte[1]);
    }

    contexto.strokeStyle = "#2f62b0";
    contexto.lineWidth = 4;
    for (let peldaño = 0; peldaño < 3; peldaño += 1) {
      const avance = 0.22 + peldaño * 0.22;
      segmento(
        contexto,
        entre([188, 336], [228, 228], avance),
        entre([520, 322], [552, 210], avance),
      );
    }
    contexto.strokeStyle = "#c44747";
    for (let peldaño = 0; peldaño < 3; peldaño += 1) {
      const avance = 0.22 + peldaño * 0.22;
      segmento(
        contexto,
        entre([150, 400], [188, 336], avance),
        entre([486, 390], [520, 322], avance),
      );
    }

    contexto.strokeStyle = "#1b3346";
    contexto.lineWidth = 3;
    segmento(contexto, [536, 216], [452, 408]);

    contexto.strokeStyle = "#8a7358";
    contexto.lineWidth = 3;
    for (let marca = 0; marca < 7; marca += 1) {
      const centro = entre([520, 210], [470, 96], 0.12 + marca * 0.12);
      segmento(contexto, [centro[0] - 16, centro[1]], [centro[0] + 16, centro[1]]);
    }

    contexto.font = "12px sans-serif";
    contexto.textAlign = "center";
    contexto.textBaseline = "middle";
    for (const frente of frentes) {
      const a = entre(frenteOrigen, frenteDestino, frente.desde);
      const b = entre(frenteOrigen, frenteDestino, frente.hasta);
      const c: Vertice = [b[0] + haciaDentro[0], b[1] + haciaDentro[1]];
      const d: Vertice = [a[0] + haciaDentro[0], a[1] + haciaDentro[1]];
      pintarFigura(contexto, [a, b, c, d], frente.relleno);
      const centro = entre(entre(a, b, 0.5), entre(d, c, 0.5), 0.45);
      contexto.fillStyle = "#172c3d";
      contexto.fillText(frente.nombre, centro[0], centro[1]);
      if (frente.extra !== undefined) {
        contexto.fillText(frente.extra, centro[0], centro[1] + 14);
      }
    }

    contexto.fillStyle = "#172c3d";
    contexto.font = "15px sans-serif";
    contexto.fillText("NO", 150, 210);
    contexto.fillText("Planta baja", 390, 148);
    contexto.fillText("Rampa", 500, 148);
    contexto.fillText("Baños", 670, 132);
    contexto.fillText("B", 640, 168);
    contexto.fillText("B", 712, 176);
    contexto.fillText("Plataforma", 370, 278);
    contexto.fillText("Escaleras", 340, 362);
    contexto.fillText("Planta baja", 690, 390);
  } finally {
    contexto.restore();
  }
}

// Dibuja los escritorios de Comunicación Social.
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
  }
}

// Pinta una sala asignada: título, rincones y el nombre de cada uno.
export function dibujarEscena(
  contexto: CanvasRenderingContext2D,
  escena: EscenaSala,
): void {
  if (escena.salaId === "casaEstudiante") {
    dibujarPlantaCasaEstudiante(contexto, escena);
    return;
  }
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
      contexto.fillStyle = colorZona[zona.id as "redaccion" | "cabina" | "estudio"];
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
