import type { IdSala } from "./catalogoSalas.js";
import type { Punto } from "./movimiento.js";

// Vértice bidimensional proyectado dentro del lienzo 960x540 de una sala.
export type VerticeSala = readonly [x: number, y: number];

// Identifica un rincón dibujado dentro de Comunicación Social o de la Casa del Estudiante.
export type IdZonaEscena =
  | "redaccion"
  | "cabina"
  | "estudio"
  | "areaNo"
  | "banos"
  | "planta"
  | "rampa"
  | "plataforma"
  | "escaleras"
  | "cantina"
  | "banesco"
  | "entrada1"
  | "entrada2"
  | "entrada3"
  | "entrada4";

// Rectángulo envolvente de un rincón, en píxeles, dentro del lienzo de la sala.
export interface ZonaEscena {
  id: IdZonaEscena;
  nombre: string;
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

// Lienzo de una sala jugable y los rincones que el estudiante puede recorrer.
export interface EscenaSala {
  salaId: IdSala;
  nombre: string;
  ancho: number;
  alto: number;
  zonas: readonly ZonaEscena[];
}

// Geometría poligonal fiel al croquis de la Casa del Estudiante y su perímetro jugable.
export interface PlantaCasaEstudiante {
  readonly contorno: readonly VerticeSala[];
  readonly areaNo: readonly VerticeSala[];
  readonly anexoSuperior: readonly VerticeSala[];
  readonly banesco: readonly VerticeSala[];
  readonly cantina: readonly VerticeSala[];
  readonly mostradorCantina: readonly [VerticeSala, VerticeSala];
  readonly entrada1: readonly VerticeSala[];
  readonly entrada2: readonly VerticeSala[];
  readonly entrada3: readonly VerticeSala[];
  readonly entrada4: readonly VerticeSala[];
  readonly escaleras: readonly VerticeSala[];
  readonly plataforma: readonly VerticeSala[];
  readonly bordeNivelSuelo: readonly [VerticeSala, VerticeSala];
  readonly rampaIzquierda: readonly VerticeSala[];
  readonly rampaDerecha: readonly VerticeSala[];
  readonly rampaContorno: readonly VerticeSala[];
  readonly banos: readonly VerticeSala[];
  readonly puertaBanos: readonly [VerticeSala, VerticeSala];
  readonly jambasBanos: readonly [
    readonly [VerticeSala, VerticeSala],
    readonly [VerticeSala, VerticeSala],
  ];
  readonly poligonoTransitable: readonly VerticeSala[];
}

// Ancho común de las dos salas, para que el mapa interior y el movimiento coincidan.
export const anchoSala = 960;

// Alto común de las dos salas. La franja superior queda libre para el título.
export const altoSala = 540;

const rampaIzquierda: readonly VerticeSala[] = [
  [382, 436],
  [418, 395],
  [498, 343],
  [523, 310],
  [530, 274],
  [521, 242],
];

const rampaDerecha: readonly VerticeSala[] = [
  [436, 465],
  [480, 418],
  [521, 374],
  [556, 335],
  [569, 291],
  [557, 238],
];

// Polígonos exactos según el croquis: NO a la izquierda, Banesco y CDE junto a puerta 1,
// puerta 2 y baños abajo a la derecha, puertas 3 y 4 con escaleras rojas, plataforma azul y rampa.
export const plantaCasaEstudiante: PlantaCasaEstudiante = {
  contorno: [
    [108, 293],
    [341, 46],
    [463, 80],
    [532, 102],
    [635, 134],
    [662, 147],
    [685, 167],
    [719, 212],
    [734, 267],
    [740, 338],
    [730, 369],
    [664, 423],
    [616, 483],
    [596, 522],
    [436, 465],
    [382, 436],
    [274, 382],
    [240, 365],
  ],
  areaNo: [
    [108, 293],
    [341, 46],
    [409, 123],
    [314, 267],
    [240, 365],
  ],
  anexoSuperior: [
    [341, 46],
    [463, 80],
    [459, 139],
    [409, 123],
  ],
  banesco: [
    [463, 80],
    [532, 102],
    [541, 162],
    [459, 139],
  ],
  cantina: [
    [532, 102],
    [635, 134],
    [662, 147],
    [685, 167],
    [637, 185],
    [541, 162],
  ],
  mostradorCantina: [
    [544, 163],
    [634, 184],
  ],
  entrada1: [
    [685, 167],
    [719, 212],
    [696, 221],
    [662, 176],
  ],
  entrada2: [
    [730, 369],
    [664, 423],
    [644, 412],
    [710, 358],
  ],
  entrada3: [
    [274, 382],
    [322, 406],
    [334, 394],
    [286, 369],
  ],
  entrada4: [
    [322, 406],
    [370, 431],
    [382, 418],
    [334, 394],
  ],
  escaleras: [
    [240, 365],
    [270, 325],
    [418, 395],
    [382, 436],
  ],
  plataforma: [
    [270, 325],
    [314, 267],
    [498, 343],
    [418, 395],
  ],
  bordeNivelSuelo: [
    [314, 267],
    [498, 343],
  ],
  rampaIzquierda,
  rampaDerecha,
  rampaContorno: [...rampaIzquierda, ...[...rampaDerecha].reverse()],
  banos: [
    [436, 465],
    [521, 374],
    [664, 423],
    [616, 483],
    [596, 522],
  ],
  puertaBanos: [
    [578, 393],
    [598, 400],
  ],
  jambasBanos: [
    [
      [578, 393],
      [572, 403],
    ],
    [
      [598, 400],
      [592, 410],
    ],
  ],
  // Recinto convexo interior que excluye el exterior y la franja morada NO.
  poligonoTransitable: [
    [424, 134],
    [466, 96],
    [530, 114],
    [630, 146],
    [669, 170],
    [703, 212],
    [719, 269],
    [722, 336],
    [708, 366],
    [588, 504],
    [441, 452],
    [258, 358],
  ],
};

// Escuela de Comunicación Social: redacción, cabina de grabación y estudio.
export const escenaComunicacionSocial: EscenaSala = {
  salaId: "comunicacionSocial",
  nombre: "Escuela de Comunicación Social",
  ancho: anchoSala,
  alto: altoSala,
  zonas: [
    { id: "redaccion", nombre: "Redacción", x: 16, y: 48, ancho: 440, alto: 476 },
    { id: "cabina", nombre: "Cabina", x: 472, y: 48, ancho: 220, alto: 220 },
    { id: "estudio", nombre: "Estudio", x: 472, y: 284, ancho: 472, alto: 240 },
  ],
};

// Casa del Estudiante con cajas alineadas a cada sección real del croquis.
export const escenaCasaEstudiante: EscenaSala = {
  salaId: "casaEstudiante",
  nombre: "Casa del Estudiante",
  ancho: anchoSala,
  alto: altoSala,
  zonas: [
    { id: "areaNo", nombre: "NO", x: 108, y: 46, ancho: 301, alto: 319 },
    { id: "banesco", nombre: "Banesco", x: 459, y: 80, ancho: 82, alto: 82 },
    { id: "cantina", nombre: "Cantina (CDE)", x: 532, y: 102, ancho: 153, alto: 83 },
    { id: "entrada1", nombre: "Entrada 1", x: 662, y: 167, ancho: 57, alto: 54 },
    { id: "planta", nombre: "Planta baja", x: 314, y: 123, ancho: 426, alto: 290 },
    { id: "rampa", nombre: "Rampa", x: 382, y: 238, ancho: 187, alto: 227 },
    { id: "plataforma", nombre: "Plataforma", x: 270, y: 267, ancho: 228, alto: 128 },
    { id: "escaleras", nombre: "Escaleras", x: 240, y: 325, ancho: 178, alto: 111 },
    { id: "entrada3", nombre: "Entrada 3", x: 274, y: 369, ancho: 60, alto: 37 },
    { id: "entrada4", nombre: "Entrada 4", x: 322, y: 394, ancho: 60, alto: 37 },
    { id: "entrada2", nombre: "Entrada 2", x: 644, y: 358, ancho: 86, alto: 65 },
    { id: "banos", nombre: "Baños", x: 436, y: 374, ancho: 228, alto: 148 },
  ],
};

// Las dos salas que el equipo abre. El resto del campus sigue en construcción.
export const escenasAsignadas: readonly EscenaSala[] = [
  escenaComunicacionSocial,
  escenaCasaEstudiante,
];

// Evalúa con regla par-impar si un punto cae dentro de un polígono cerrado.
export function puntoEnPoligonoSala(
  poligono: readonly VerticeSala[],
  punto: Punto,
): boolean {
  let dentro = false;
  for (let indice = 0; indice < poligono.length; indice += 1) {
    const actual = poligono[indice];
    const siguiente = poligono[(indice + 1) % poligono.length];
    if (actual === undefined || siguiente === undefined) continue;
    const [x1, y1] = actual;
    const [x2, y2] = siguiente;
    const cruzaY = (y1 > punto.y) !== (y2 > punto.y);
    if (cruzaY && punto.x < x1 + ((punto.y - y1) * (x2 - x1)) / (y2 - y1)) {
      dentro = !dentro;
    }
  }
  return dentro;
}

// Proyecta un punto sobre el segmento más cercano cuando el clic cae fuera del área jugable.
function proyectarEnSegmento(
  punto: Punto,
  desde: VerticeSala,
  hasta: VerticeSala,
): Punto {
  const dx = hasta[0] - desde[0];
  const dy = hasta[1] - desde[1];
  const longitudCuadrada = dx * dx + dy * dy;
  if (longitudCuadrada === 0) {
    return { x: desde[0], y: desde[1] };
  }
  const avance = Math.max(
    0,
    Math.min(1, ((punto.x - desde[0]) * dx + (punto.y - desde[1]) * dy) / longitudCuadrada),
  );
  return {
    x: desde[0] + dx * avance,
    y: desde[1] + dy * avance,
  };
}

// Indica si una coordenada pertenece al espacio transitable de Casa del Estudiante (sin el área NO).
export function esPuntoTransitableCasaEstudiante(punto: Punto): boolean {
  return puntoEnPoligonoSala(plantaCasaEstudiante.poligonoTransitable, punto);
}

// Ajusta cualquier clic al interior transitable para impedir atravesar muros o entrar al área NO.
export function ajustarDestinoCasaEstudiante(destino: Punto): Punto {
  if (esPuntoTransitableCasaEstudiante(destino)) {
    return { x: destino.x, y: destino.y };
  }
  const poligono = plantaCasaEstudiante.poligonoTransitable;
  let mejor: Punto = { x: anchoSala / 2, y: altoSala / 2 };
  let menorDistancia = Number.POSITIVE_INFINITY;
  for (let indice = 0; indice < poligono.length; indice += 1) {
    const desde = poligono[indice];
    const hasta = poligono[(indice + 1) % poligono.length];
    if (desde === undefined || hasta === undefined) continue;
    const candidato = proyectarEnSegmento(destino, desde, hasta);
    const distancia = Math.hypot(candidato.x - destino.x, candidato.y - destino.y);
    if (distancia < menorDistancia) {
      menorDistancia = distancia;
      mejor = candidato;
    }
  }
  return mejor;
}

// Identifica la sección arquitectónica de la Casa del Estudiante en una coordenada dada.
export function seccionCasaEstudianteEnPunto(punto: Punto): string {
  if (puntoEnPoligonoSala(plantaCasaEstudiante.areaNo, punto)) return "Área NO (restringida)";
  if (puntoEnPoligonoSala(plantaCasaEstudiante.entrada1, punto)) return "Entrada 1";
  if (puntoEnPoligonoSala(plantaCasaEstudiante.entrada2, punto)) return "Entrada 2";
  if (puntoEnPoligonoSala(plantaCasaEstudiante.entrada3, punto)) return "Entrada 3";
  if (puntoEnPoligonoSala(plantaCasaEstudiante.entrada4, punto)) return "Entrada 4";
  if (puntoEnPoligonoSala(plantaCasaEstudiante.cantina, punto)) return "Cantina (CDE)";
  if (puntoEnPoligonoSala(plantaCasaEstudiante.banesco, punto)) return "Banesco";
  if (puntoEnPoligonoSala(plantaCasaEstudiante.banos, punto)) return "Baños (B)";
  if (puntoEnPoligonoSala(plantaCasaEstudiante.rampaContorno, punto)) return "Rampa";
  if (puntoEnPoligonoSala(plantaCasaEstudiante.escaleras, punto)) return "Escaleras (+3 escalones)";
  if (puntoEnPoligonoSala(plantaCasaEstudiante.plataforma, punto)) return "Plataforma (+3 escalones)";
  if (puntoEnPoligonoSala(plantaCasaEstudiante.contorno, punto)) return "Planta baja (nivel de suelo)";
  return "Exterior";
}

// Comprueba que cada rincón cabe en el lienzo publicado de su sala.
export function escenaCabeEnLienzo(escena: EscenaSala): boolean {
  if (escena.ancho !== anchoSala || escena.alto !== altoSala) {
    return false;
  }
  for (const zona of escena.zonas) {
    if (zona.ancho <= 0 || zona.alto <= 0) {
      return false;
    }
    if (zona.x < 0 || zona.y < 0) {
      return false;
    }
    if (zona.x + zona.ancho > escena.ancho) {
      return false;
    }
    if (zona.y + zona.alto > escena.alto) {
      return false;
    }
  }
  return true;
}
