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
  // Recinto interior caminable: llega hasta el pie de Banesco/CDE, cubre las 4 entradas y excluye el área NO.
  poligonoTransitable: [
    [412, 130],
    [459, 143],
    [541, 166],
    [637, 189],
    [685, 170],
    [716, 212],
    [731, 268],
    [736, 338],
    [726, 368],
    [662, 421],
    [594, 516],
    [438, 463],
    [382, 434],
    [274, 381],
    [244, 364],
    [316, 268],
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

// El croquis cabe en 960×540. El factor 5 amplía el recinto para las 16 mesas y exteriores sin agrandar el avatar.
export const factorMundoCasa = 5;

// Exteriores reales de las 4 puertas con solape interior de 5 unidades para cruzar cada umbral sin grietas.
export const anexosCroquisCasa = {
  terrazaEntrada1: [
    [678, 172],
    [855, 222],
    [875, 325],
    [725, 267],
    [710, 212],
  ],
  cespedEntrada1: [
    [855, 222],
    [1020, 275],
    [1030, 420],
    [875, 325],
  ],
  porcheEntrada2: [
    [720, 362],
    [960, 448],
    [910, 575],
    [654, 416],
  ],
  umbralEntrada3: [
    [248, 358],
    [170, 470],
    [285, 508],
    [328, 398],
    [280, 375],
  ],
  concretoEntrada4: [
    [322, 398],
    [285, 508],
    [404, 545],
    [388, 428],
  ],
  rampaExterior: [
    [380, 428],
    [442, 458],
    [530, 590],
    [398, 545],
  ],
  terrazaBaja: [
    [170, 470],
    [404, 545],
    [470, 700],
    [200, 730],
    [60, 590],
  ],
  cespedTerraza: [
    [60, 590],
    [200, 730],
    [470, 700],
    [540, 860],
    [10, 820],
  ],
} as const satisfies Record<string, readonly VerticeSala[]>;

function extremoCroquis(): { x: number; y: number } {
  let x = anchoSala;
  let y = altoSala;
  const poligonos = [plantaCasaEstudiante.contorno, ...Object.values(anexosCroquisCasa)];
  for (const poligono of poligonos) {
    for (const vertice of poligono) {
      if (vertice[0] > x) x = vertice[0];
      if (vertice[1] > y) y = vertice[1];
    }
  }
  return { x, y };
}

const extremoMundoCasa = extremoCroquis();

// Margen para que el porche y el césped quepan en el límite que revisa el servidor.
export const anchoMundoCasa = Math.ceil((extremoMundoCasa.x + 24) * factorMundoCasa);
export const altoMundoCasa = Math.ceil((extremoMundoCasa.y + 24) * factorMundoCasa);

export type ClaseObstaculoCasa = "mesa" | "columna" | "mostrador" | "mocheta" | "quiosco" | "basurero";

export interface ObstaculoCasa {
  readonly id: string;
  readonly clase: ClaseObstaculoCasa;
  readonly poligono: readonly VerticeSala[];
}

function cajaCroquis(cx: number, cy: number, hx: number, hy: number): readonly VerticeSala[] {
  return [
    [cx - hx, cy - hy],
    [cx + hx, cy - hy],
    [cx + hx, cy + hy],
    [cx - hx, cy + hy],
  ];
}

// Huellas en el croquis: 16 mesas de picnic UCAB, 5 columnas, mostrador CDE, vitrina, quiosco de listones, papelero y mochetas.
export const obstaculosCroquisCasa: readonly ObstaculoCasa[] = [
  { id: "mesa-banesco-1", clase: "mesa", poligono: cajaCroquis(452, 184, 11, 4.8) },
  { id: "mesa-banesco-2", clase: "mesa", poligono: cajaCroquis(496, 194, 11, 4.8) },
  { id: "mesa-oeste-1", clase: "mesa", poligono: cajaCroquis(440, 218, 11, 4.8) },
  { id: "mesa-norte", clase: "mesa", poligono: cajaCroquis(514, 224, 11.5, 5) },
  { id: "mesa-referencia", clase: "mesa", poligono: cajaCroquis(558, 220, 11.5, 5) },
  { id: "mesa-mostrador", clase: "mesa", poligono: cajaCroquis(614, 224, 11.5, 5) },
  { id: "mesa-centro-1", clase: "mesa", poligono: cajaCroquis(522, 260, 11.5, 5) },
  { id: "mesa-centro-2", clase: "mesa", poligono: cajaCroquis(576, 282, 11.5, 5) },
  { id: "mesa-rampa-1", clase: "mesa", poligono: cajaCroquis(582, 314, 11, 4.8) },
  { id: "mesa-rampa-2", clase: "mesa", poligono: cajaCroquis(482, 262, 11, 4.8) },
  { id: "mesa-plataforma", clase: "mesa", poligono: cajaCroquis(392, 336, 11, 4.8) },
  { id: "mesa-jardin-1", clase: "mesa", poligono: cajaCroquis(776, 232, 11.5, 5) },
  { id: "mesa-jardin-2", clase: "mesa", poligono: cajaCroquis(806, 272, 11.5, 5) },
  { id: "mesa-terraza-1", clase: "mesa", poligono: cajaCroquis(250, 625, 12, 5) },
  { id: "mesa-terraza-2", clase: "mesa", poligono: cajaCroquis(340, 655, 12, 5) },
  { id: "mesa-terraza-3", clase: "mesa", poligono: cajaCroquis(210, 685, 11.5, 4.8) },
  { id: "columna-banesco", clase: "columna", poligono: cajaCroquis(462, 162, 5.5, 5.5) },
  { id: "columna-central", clase: "columna", poligono: cajaCroquis(554, 184, 6, 6) },
  { id: "columna-tv-puerta2", clase: "columna", poligono: cajaCroquis(476, 234, 6, 6) },
  { id: "columna-tv-puerta1", clase: "columna", poligono: cajaCroquis(642, 256, 6, 6) },
  { id: "columna-escalera", clase: "columna", poligono: cajaCroquis(424, 344, 5.5, 5.5) },
  {
    id: "mostrador-cde",
    clase: "mostrador",
    poligono: [
      [556, 168],
      [652, 188],
      [646, 197],
      [550, 177],
    ],
  },
  {
    id: "quiosco",
    clase: "quiosco",
    poligono: [
      [560, 184],
      [582, 189],
      [579, 198],
      [557, 193],
    ],
  },
  {
    id: "quiosco-listones",
    clase: "quiosco",
    poligono: [
      [564, 368],
      [626, 390],
      [616, 408],
      [554, 386],
    ],
  },
  { id: "basurero", clase: "basurero", poligono: cajaCroquis(668, 224, 4.2, 4.2) },
  { id: "mocheta-norte", clase: "mocheta", poligono: cajaCroquis(862, 434, 13, 10) },
  { id: "mocheta-sur", clase: "mocheta", poligono: cajaCroquis(748, 488, 15, 10) },
];

function entreCroquis(desde: VerticeSala, hasta: VerticeSala, avance: number): VerticeSala {
  return [
    desde[0] + (hasta[0] - desde[0]) * avance,
    desde[1] + (hasta[1] - desde[1]) * avance,
  ];
}

// Franjas de la rampa vista desde la puerta 3: una banda continua y dos de guiones.
export const guiasPodotactilesCasa: readonly { solida: boolean; puntos: readonly VerticeSala[] }[] = [
  0.32, 0.55, 0.74,
].map((avance, indice) => ({
  solida: indice === 0,
  puntos: plantaCasaEstudiante.rampaIzquierda.map((punto, i) => {
    const otro = plantaCasaEstudiante.rampaDerecha[i];
    if (otro === undefined) return punto;
    return entreCroquis(punto, otro, avance);
  }),
}));

function escalarVertice(vertice: VerticeSala): VerticeSala {
  return [vertice[0] * factorMundoCasa, vertice[1] * factorMundoCasa];
}

function escalarPoligono(poligono: readonly VerticeSala[]): VerticeSala[] {
  return poligono.map(escalarVertice);
}

function escalarPlanta(planta: PlantaCasaEstudiante): PlantaCasaEstudiante {
  return {
    contorno: escalarPoligono(planta.contorno),
    areaNo: escalarPoligono(planta.areaNo),
    anexoSuperior: escalarPoligono(planta.anexoSuperior),
    banesco: escalarPoligono(planta.banesco),
    cantina: escalarPoligono(planta.cantina),
    mostradorCantina: [escalarVertice(planta.mostradorCantina[0]), escalarVertice(planta.mostradorCantina[1])],
    entrada1: escalarPoligono(planta.entrada1),
    entrada2: escalarPoligono(planta.entrada2),
    entrada3: escalarPoligono(planta.entrada3),
    entrada4: escalarPoligono(planta.entrada4),
    escaleras: escalarPoligono(planta.escaleras),
    plataforma: escalarPoligono(planta.plataforma),
    bordeNivelSuelo: [escalarVertice(planta.bordeNivelSuelo[0]), escalarVertice(planta.bordeNivelSuelo[1])],
    rampaIzquierda: escalarPoligono(planta.rampaIzquierda),
    rampaDerecha: escalarPoligono(planta.rampaDerecha),
    rampaContorno: escalarPoligono(planta.rampaContorno),
    banos: escalarPoligono(planta.banos),
    puertaBanos: [escalarVertice(planta.puertaBanos[0]), escalarVertice(planta.puertaBanos[1])],
    jambasBanos: [
      [escalarVertice(planta.jambasBanos[0][0]), escalarVertice(planta.jambasBanos[0][1])],
      [escalarVertice(planta.jambasBanos[1][0]), escalarVertice(planta.jambasBanos[1][1])],
    ],
    poligonoTransitable: escalarPoligono(planta.poligonoTransitable),
  };
}

export const plantaCasaAmpliada = escalarPlanta(plantaCasaEstudiante);

export const anexosCasaEstudiante = {
  terrazaEntrada1: escalarPoligono(anexosCroquisCasa.terrazaEntrada1),
  cespedEntrada1: escalarPoligono(anexosCroquisCasa.cespedEntrada1),
  porcheEntrada2: escalarPoligono(anexosCroquisCasa.porcheEntrada2),
  umbralEntrada3: escalarPoligono(anexosCroquisCasa.umbralEntrada3),
  concretoEntrada4: escalarPoligono(anexosCroquisCasa.concretoEntrada4),
  rampaExterior: escalarPoligono(anexosCroquisCasa.rampaExterior),
  terrazaBaja: escalarPoligono(anexosCroquisCasa.terrazaBaja),
  cespedTerraza: escalarPoligono(anexosCroquisCasa.cespedTerraza),
} as const;

function poligonosCaminablesCasa(): readonly (readonly VerticeSala[])[] {
  return [
    plantaCasaAmpliada.poligonoTransitable,
    anexosCasaEstudiante.terrazaEntrada1,
    anexosCasaEstudiante.porcheEntrada2,
    anexosCasaEstudiante.umbralEntrada3,
    anexosCasaEstudiante.concretoEntrada4,
    anexosCasaEstudiante.rampaExterior,
    anexosCasaEstudiante.terrazaBaja,
  ];
}

export function enRecintoCasaAmpliada(punto: Punto): boolean {
  return poligonosCaminablesCasa().some((poligono) => puntoEnPoligonoSala(poligono, punto));
}

export function centroObstaculoCasa(id: string): Punto | null {
  const obstaculo = obstaculosCroquisCasa.find((candidato) => candidato.id === id);
  if (obstaculo === undefined) return null;
  let sumaX = 0;
  let sumaY = 0;
  for (const [x, y] of obstaculo.poligono) {
    sumaX += x;
    sumaY += y;
  }
  return {
    x: (sumaX / obstaculo.poligono.length) * factorMundoCasa,
    y: (sumaY / obstaculo.poligono.length) * factorMundoCasa,
  };
}

function enCroquis(punto: Punto): Punto {
  return { x: punto.x / factorMundoCasa, y: punto.y / factorMundoCasa };
}

export function puntoEnObstaculoCasa(punto: Punto): boolean {
  const croquis = enCroquis(punto);
  return obstaculosCroquisCasa.some((obstaculo) => puntoEnPoligonoSala(obstaculo.poligono, croquis));
}

function bordeMasCercano(destino: Punto, poligonos: readonly (readonly VerticeSala[])[]): Punto {
  let mejor: Punto = {
    x: (anchoSala / 2) * factorMundoCasa,
    y: (altoSala / 2) * factorMundoCasa,
  };
  let menorDistancia = Number.POSITIVE_INFINITY;
  for (const poligono of poligonos) {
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
  }
  return mejor;
}

function salirDeObstaculo(destino: Punto): Punto | null {
  const croquis = enCroquis(destino);
  let mejor: Punto | null = null;
  let menorDistancia = Number.POSITIVE_INFINITY;
  for (const obstaculo of obstaculosCroquisCasa) {
    if (!puntoEnPoligonoSala(obstaculo.poligono, croquis)) continue;
    let sumaX = 0;
    let sumaY = 0;
    for (const [x, y] of obstaculo.poligono) {
      sumaX += x;
      sumaY += y;
    }
    const centro = {
      x: sumaX / obstaculo.poligono.length,
      y: sumaY / obstaculo.poligono.length,
    };
    for (let indice = 0; indice < obstaculo.poligono.length; indice += 1) {
      const desde = obstaculo.poligono[indice];
      const hasta = obstaculo.poligono[(indice + 1) % obstaculo.poligono.length];
      if (desde === undefined || hasta === undefined) continue;
      const borde = proyectarEnSegmento(croquis, desde, hasta);
      const dx = borde.x - centro.x;
      const dy = borde.y - centro.y;
      const largo = Math.hypot(dx, dy) || 1;
      const afuera = {
        x: (borde.x + (dx / largo) * 2.2) * factorMundoCasa,
        y: (borde.y + (dy / largo) * 2.2) * factorMundoCasa,
      };
      if (!enRecintoCasaAmpliada(afuera) || puntoEnObstaculoCasa(afuera)) continue;
      const distancia = Math.hypot(afuera.x - destino.x, afuera.y - destino.y);
      if (distancia < menorDistancia) {
        menorDistancia = distancia;
        mejor = afuera;
      }
    }
  }
  return mejor;
}

// El salón, los exteriores y la terraza se caminan. Mesas, columnas y mostrador no.
export function esPuntoTransitableCasaAmpliada(punto: Punto): boolean {
  return enRecintoCasaAmpliada(punto) && !puntoEnObstaculoCasa(punto);
}

export function ajustarDestinoCasaAmpliada(destino: Punto): Punto {
  if (esPuntoTransitableCasaAmpliada(destino)) return { x: destino.x, y: destino.y };
  if (enRecintoCasaAmpliada(destino)) {
    const salida = salirDeObstaculo(destino);
    if (salida !== null) return salida;
  }
  return bordeMasCercano(destino, poligonosCaminablesCasa());
}

// Un paso que cae en un mueble o roza una esquina cóncava entre anexos se desliza por el borde caminable.
export function contenerPasoCasa(paso: Punto): Punto {
  if (esPuntoTransitableCasaAmpliada(paso)) return paso;
  if (enRecintoCasaAmpliada(paso)) {
    return salirDeObstaculo(paso) ?? paso;
  }
  return bordeMasCercano(paso, poligonosCaminablesCasa());
}

// Cada anexo hereda la puerta de la foto que lo muestra. El interior usa el croquis reducido.
export function seccionCasaAmpliadaEnPunto(punto: Punto): string {
  if (puntoEnPoligonoSala(plantaCasaAmpliada.poligonoTransitable, punto)) {
    return seccionCasaEstudianteEnPunto({ x: punto.x / factorMundoCasa, y: punto.y / factorMundoCasa });
  }
  if (puntoEnPoligonoSala(anexosCasaEstudiante.terrazaEntrada1, punto)) return "Jardín Entrada 1";
  if (puntoEnPoligonoSala(anexosCasaEstudiante.porcheEntrada2, punto)) return "Entrada 2";
  if (puntoEnPoligonoSala(anexosCasaEstudiante.umbralEntrada3, punto)) return "Entrada 3";
  if (puntoEnPoligonoSala(anexosCasaEstudiante.concretoEntrada4, punto)) return "Entrada 4";
  if (puntoEnPoligonoSala(anexosCasaEstudiante.rampaExterior, punto)) return "Rampa";
  if (puntoEnPoligonoSala(anexosCasaEstudiante.terrazaBaja, punto)) return "Terraza baja";
  return "Exterior";
}
