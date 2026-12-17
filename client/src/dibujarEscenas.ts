import {
  anexosCroquisCasa,
  escenaCasaEstudiante,
  escenaComunicacionSocial,
  factorMundoCasa,
  guiasPodotactilesCasa,
  plantaCasaEstudiante,
  type EscenaSala,
  type VerticeSala,
  type ZonaEscena,
} from "../../shared/src/dimensionesSalas.js";
import { dibujarExteriorCasa } from "./escenaCasaDetalle.js";
import {
  dibujarTexturaSuelo,
  rellenarMaterial,
  recursosGraficosListos,
  type NombreMaterialCasa,
} from "./recursosGraficos.js";
import { proyectarPuntoSala } from "./movimiento.js";

// Colores de Comunicación Social. La Casa del Estudiante se traza con la geometría real del croquis.
const colorZona: Record<"redaccion" | "cabina" | "estudio", string> = {
  redaccion: "#efe4ca",
  cabina: "#e5d7ba",
  estudio: "#e8dfca",
};

function trazar(
  contexto: CanvasRenderingContext2D,
  vertices: readonly VerticeSala[],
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

function grosorVisible(contexto: CanvasRenderingContext2D, grosor: number): number {
  const conTransform = contexto as CanvasRenderingContext2D & { getTransform?: () => { readonly a: number } };
  const escala = typeof conTransform.getTransform === "function" ? Math.abs(conTransform.getTransform().a) : 1;
  return grosor / Math.max(1, escala);
}

function pintarFigura(
  contexto: CanvasRenderingContext2D,
  vertices: readonly VerticeSala[],
  relleno: string,
  borde = "#1b3346",
  grosor = 2.5,
): void {
  trazar(contexto, vertices);
  contexto.fillStyle = relleno;
  contexto.fill();
  contexto.strokeStyle = borde;
  contexto.lineWidth = grosorVisible(contexto, grosor);
  contexto.stroke();
}

// Levanta una pared desde el borde del plano: la base permanece en las coordenadas de movimiento.
function pintarPared(
  contexto: CanvasRenderingContext2D,
  desde: VerticeSala,
  hasta: VerticeSala,
  altura: number,
  color: string,
): void {
  pintarFigura(contexto, [desde, hasta, [hasta[0], hasta[1] - altura], [desde[0], desde[1] - altura]], color, "#796a58", 1.5);
  contexto.strokeStyle = "#fff4db";
  contexto.lineWidth = 3;
  segmento(contexto, [desde[0], desde[1] - altura], [hasta[0], hasta[1] - altura]);
}

function segmento(
  contexto: CanvasRenderingContext2D,
  desde: VerticeSala,
  hasta: VerticeSala,
): void {
  contexto.beginPath();
  contexto.moveTo(desde[0], desde[1]);
  contexto.lineTo(hasta[0], hasta[1]);
  contexto.stroke();
}

function entre(desde: VerticeSala, hasta: VerticeSala, avance: number): VerticeSala {
  return [
    desde[0] + (hasta[0] - desde[0]) * avance,
    desde[1] + (hasta[1] - desde[1]) * avance,
  ];
}

function centroPoligono(vertices: readonly VerticeSala[]): VerticeSala {
  let sumaX = 0;
  let sumaY = 0;
  for (const [x, y] of vertices) {
    sumaX += x;
    sumaY += y;
  }
  const total = Math.max(1, vertices.length);
  return [sumaX / total, sumaY / total];
}

// Traza una polilínea interlineada (guiones) compatible con cualquier lienzo 2D.
function polilineaInterlineada(
  contexto: CanvasRenderingContext2D,
  puntos: readonly VerticeSala[],
  largoGuion = 9,
  espacio = 7,
): void {
  for (let indice = 0; indice < puntos.length - 1; indice += 1) {
    const desde = puntos[indice];
    const hasta = puntos[indice + 1];
    if (desde === undefined || hasta === undefined) continue;
    const longitud = Math.hypot(hasta[0] - desde[0], hasta[1] - desde[1]);
    if (longitud === 0) continue;
    let posicion = 0;
    while (posicion < longitud) {
      const fin = Math.min(longitud, posicion + largoGuion);
      segmento(
        contexto,
        entre(desde, hasta, posicion / longitud),
        entre(desde, hasta, fin / longitud),
      );
      posicion += largoGuion + espacio;
    }
  }
}

// Recorta segmentos verticales dentro de un polígono convexo para las áreas restringidas y el piso.
function corteVertical(
  poligono: readonly VerticeSala[],
  x: number,
  margen = 5,
): readonly [VerticeSala, VerticeSala] | null {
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
  if (arriba === undefined || abajo === undefined || abajo - arriba < margen * 2 + 4) return null;
  return [
    [x, arriba + margen],
    [x, abajo - margen],
  ];
}

// Escribe una etiqueta legible con pastilla clara opcional para no perderse sobre escalones.
function etiquetaConFondo(
  contexto: CanvasRenderingContext2D,
  texto: string,
  x: number,
  y: number,
  anchoFondo: number,
  colorTexto = "#172c3d",
): void {
  contexto.fillStyle = "#ffffffd8";
  contexto.fillRect(x - anchoFondo / 2, y - 9, anchoFondo, 18);
  contexto.fillStyle = colorTexto;
  contexto.fillText(texto, x, y);
}

// Abanico de cintas de terrazo crema/beige y paños alternos grises tal como se ven desde la Entrada 1 (Fotos 1-A y 1-B).
function dibujarCintasTerrazoSalon(contexto: CanvasRenderingContext2D, ampliada: boolean): void {
  const foco: VerticeSala = [712, 198];
  const destinos: readonly VerticeSala[] = [
    [412, 146],
    [438, 192],
    [466, 246],
    [496, 304],
    [535, 368],
    [588, 434],
    [654, 462],
  ];
  for (let i = 0; i < destinos.length - 1; i += 1) {
    const d1 = destinos[i];
    const d2 = destinos[i + 1];
    if (d1 === undefined || d2 === undefined) continue;
    const pano: readonly VerticeSala[] = [
      entre(foco, d1, 0.04),
      d1,
      d2,
      entre(foco, d2, 0.04),
    ];
    if (i % 2 === 1) {
      contexto.save();
      trazar(contexto, pano);
      contexto.clip();
      if (!rellenarMaterial(contexto, "terrazoOscuro", 350, 120, 400, 380, "plano")) {
        contexto.fillStyle = "rgba(130, 124, 112, 0.16)";
        contexto.fill();
      }
      contexto.restore();
    }
    // Cinta de granito crema claro que separa los paños de terrazo (muy visible en las 3 fotos de Entrada 1).
    const cintaA1 = entre(d1, d2, -0.05);
    const cintaA2 = entre(d1, d2, 0.09);
    const cintaF1 = entre(foco, cintaA1, 0.06);
    const cintaF2 = entre(foco, cintaA2, 0.06);
    trazar(contexto, [cintaF1, cintaA1, cintaA2, cintaF2]);
    contexto.fillStyle = ampliada ? "rgba(245, 236, 214, 0.78)" : "rgba(255, 250, 240, 0.45)";
    contexto.fill();
    contexto.strokeStyle = "rgba(116, 108, 95, 0.4)";
    contexto.lineWidth = grosorVisible(contexto, 0.9);
    contexto.stroke();
  }

  if (ampliada) {
    // Juntas transversales finas de dilatación en el terrazo y haz cálido de sol entrando por Puerta 1.
    contexto.strokeStyle = "rgba(115, 109, 98, 0.25)";
    contexto.lineWidth = grosorVisible(contexto, 0.8);
    for (const avance of [0.22, 0.44, 0.66, 0.85]) {
      segmento(
        contexto,
        entre(foco, [420, 160], avance),
        entre(foco, [645, 450], avance),
      );
    }
    trazar(contexto, [
      [698, 184],
      [718, 214],
      [592, 242],
      [568, 206],
    ]);
    contexto.fillStyle = "rgba(255, 248, 220, 0.26)";
    contexto.fill();
  }
}

// Banda podotáctil ocre con doble hilera de guiones antideslizantes negros (Fotos 3 y 4).
function dibujarEscalonesPodotactiles(
  contexto: CanvasRenderingContext2D,
  izqInicio: VerticeSala,
  izqFin: VerticeSala,
  derInicio: VerticeSala,
  derFin: VerticeSala,
  ampliada: boolean,
): void {
  for (const avance of [0.34, 0.64, 0.9]) {
    const a = entre(izqInicio, izqFin, avance);
    const b = entre(derInicio, derFin, avance);
    const aInf = entre(izqInicio, izqFin, Math.max(0, avance - 0.09));
    const bInf = entre(derInicio, derFin, Math.max(0, avance - 0.09));

    // Contrahuella sombreada del escalón para lectura 3D clara.
    trazar(contexto, [aInf, bInf, b, a]);
    contexto.fillStyle = "rgba(92, 84, 72, 0.24)";
    contexto.fill();

    // Franja ocre podotáctil sobre el borde del peldaño.
    contexto.strokeStyle = "#cab082";
    contexto.lineWidth = grosorVisible(contexto, ampliada ? 4.2 : 2);
    segmento(contexto, a, b);

    if (ampliada) {
      contexto.strokeStyle = "#2d2a26";
      contexto.lineWidth = grosorVisible(contexto, 1.3);
      polilineaInterlineada(contexto, [a, b], 6, 4);
      const a2 = entre(izqInicio, izqFin, Math.min(1, avance + 0.03));
      const b2 = entre(derInicio, derFin, Math.min(1, avance + 0.03));
      polilineaInterlineada(contexto, [a2, b2], 6, 4);
    }
  }
}

// Franjas decorativas color vino/terracota sobre el terrazo de la plataforma alta (Fotos 3 y 4).
function dibujarCintasVinoPlataforma(contexto: CanvasRenderingContext2D): void {
  contexto.save();
  trazar(contexto, plantaCasaEstudiante.plataforma);
  contexto.clip();
  const cintas: readonly (readonly VerticeSala[])[] = [
    [
      [284, 314],
      [444, 374],
      [454, 367],
      [292, 305],
    ],
    [
      [302, 290],
      [476, 354],
      [485, 347],
      [310, 281],
    ],
  ];
  for (const cinta of cintas) {
    trazar(contexto, cinta);
    contexto.fillStyle = "#6f332b";
    contexto.fill();
  }
  contexto.restore();
}

// Banda marrón continua y guiones negros podotáctiles de la rampa (Fotos 3 y 4).
function dibujarFranjasRampa(contexto: CanvasRenderingContext2D): void {
  contexto.save();
  trazar(contexto, plantaCasaEstudiante.rampaContorno);
  contexto.clip();
  for (const guia of guiasPodotactilesCasa) {
    contexto.strokeStyle = guia.solida ? "#9d6b43" : "#2f2c28";
    contexto.lineWidth = grosorVisible(contexto, guia.solida ? 2.6 : 1.3);
    if (guia.solida) {
      const primero = guia.puntos[0];
      if (primero === undefined) continue;
      contexto.beginPath();
      contexto.moveTo(primero[0], primero[1]);
      for (let indice = 1; indice < guia.puntos.length; indice += 1) {
        const punto = guia.puntos[indice];
        if (punto === undefined) continue;
        contexto.lineTo(punto[0], punto[1]);
      }
      contexto.stroke();
    } else {
      polilineaInterlineada(contexto, guia.puntos, 8, 6);
    }
  }
  contexto.restore();
}

// Referencia lateral para el croquis plano no proyectado.
function dibujarLeyendaCasaEstudiante(contexto: CanvasRenderingContext2D): void {
  const x = 766;
  const y = 56;
  const ancho = 178;
  const alto = 166;
  contexto.fillStyle = "#f8fbfd";
  contexto.fillRect(x, y, ancho, alto);
  contexto.strokeStyle = "#b8cad8";
  contexto.lineWidth = 1.5;
  contexto.strokeRect(x, y, ancho, alto);

  contexto.textAlign = "left";
  contexto.textBaseline = "middle";
  contexto.font = "bold 12px sans-serif";
  contexto.fillStyle = "#172c3d";
  contexto.fillText("Espacios del recinto", x + 12, y + 18);

  contexto.font = "11px sans-serif";
  const filas: readonly [color: string, borde: string, rotulo: string][] = [
    ["#efe4ca", "#9a896d", "Nivel de suelo"],
    ["#ddd2b9", "#9c8c70", "Plataforma (+3 esc.)"],
    ["#d5c3a5", "#9c8c70", "Acceso (+3 esc.)"],
    ["#d8ddcb", "#96a58c", "Rampa"],
    ["#b8c9a7", "#718a69", "NO (restringido)"],
  ];
  filas.forEach(([relleno, borde, rotulo], indice) => {
    const filaY = y + 42 + indice * 26;
    contexto.fillStyle = relleno;
    contexto.fillRect(x + 12, filaY - 7, 16, 14);
    contexto.strokeStyle = borde;
    contexto.lineWidth = 1.5;
    contexto.strokeRect(x + 12, filaY - 7, 16, 14);
    contexto.fillStyle = "#243b4d";
    contexto.fillText(rotulo, x + 35, filaY);
  });
}

function cubrirConMaterial(
  contexto: CanvasRenderingContext2D,
  poligono: readonly VerticeSala[],
  material: NombreMaterialCasa,
): void {
  const xs = poligono.map((vertice) => vertice[0]);
  const ys = poligono.map((vertice) => vertice[1]);
  contexto.save();
  trazar(contexto, poligono);
  contexto.clip();
  rellenarMaterial(
    contexto,
    material,
    Math.min(...xs),
    Math.min(...ys),
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
    "plano",
  );
  contexto.restore();
}

function pintarAnexo(
  contexto: CanvasRenderingContext2D,
  poligono: readonly VerticeSala[],
  material: NombreMaterialCasa,
  respaldo: string,
  borde = "#9a896d",
): void {
  pintarFigura(contexto, poligono, respaldo, borde, 2);
  cubrirConMaterial(contexto, poligono, material);
}

// Dibuja el detalle específico del porche de la Entrada 2: cenefa blanca en L, losas de concreto y tapa de registro (Foto 2-Ext).
function dibujarDetallePorcheEntrada2(contexto: CanvasRenderingContext2D): void {
  const porche = anexosCroquisCasa.porcheEntrada2;
  pintarAnexo(contexto, porche, "concreto", "#c8c2b7", "#8e8679");

  // Zona interior de terrazo gris enmarcada por la cenefa blanca en forma de L (Foto 2-Exterior).
  const marcoBlanco: readonly VerticeSala[] = [
    [730, 369],
    [852, 411],
    [820, 492],
    [664, 423],
  ];
  const interiorTerrazo: readonly VerticeSala[] = [
    [728, 375],
    [836, 412],
    [811, 475],
    [676, 418],
  ];
  pintarFigura(contexto, marcoBlanco, "#f2eee3", "#aba394", 1.2);
  pintarAnexo(contexto, interiorTerrazo, "terrazoOscuro", "#b9b6ae", "#918c82");

  // Juntas de cuadrícula sobre el terrazo del porche y tapa circular de registro en el concreto exterior.
  contexto.strokeStyle = "rgba(95, 92, 86, 0.34)";
  contexto.lineWidth = grosorVisible(contexto, 0.9);
  segmento(contexto, [782, 393], [744, 446]);
  segmento(contexto, [704, 396], [824, 444]);
  segmento(contexto, [852, 411], [935, 512]);
  if (typeof contexto.arc === "function") {
    contexto.fillStyle = "#d9d4c9";
    contexto.beginPath();
    contexto.arc(888, 504, 6, 0, Math.PI * 2);
    contexto.fill();
    contexto.strokeStyle = "#8a8377";
    contexto.lineWidth = grosorVisible(contexto, 1);
    contexto.stroke();
  }
}

// Dibuja la planta completa de la Casa del Estudiante tanto en modo croquis como en modo 3/4 ampliado.
function dibujarPlantaCasaEstudiante(
  contexto: CanvasRenderingContext2D,
  escena: EscenaSala,
  ampliada = false,
): void {
  const p = plantaCasaEstudiante;

  contexto.save();
  try {
    if (ampliada) {
      contexto.scale(factorMundoCasa, factorMundoCasa);
      // Exteriores de las 4 entradas sobre manto continuo de césped 3D estilo Pokémon Switch.
      if (!rellenarMaterial(contexto, "cesped", -260, -180, 1600, 1300, "plano")) {
        contexto.fillStyle = "#69b05b";
        contexto.fillRect(-260, -180, 1600, 1300);
      }
      pintarAnexo(contexto, anexosCroquisCasa.cespedEntrada1, "cesped", "#6eb35f", "#5b984e");
      pintarAnexo(contexto, anexosCroquisCasa.terrazaEntrada1, "terrazo", "#e5dfd0", "#9e9482");
      pintarAnexo(contexto, anexosCroquisCasa.cespedTerraza, "cesped", "#6eb35f", "#5b984e");
      pintarAnexo(contexto, anexosCroquisCasa.terrazaBaja, "terrazo", "#e1dacb", "#9a8f7d");
      dibujarDetallePorcheEntrada2(contexto);
      pintarAnexo(contexto, anexosCroquisCasa.rampaExterior, "concreto", "#c5c2ba", "#8f8b82");
      pintarAnexo(contexto, anexosCroquisCasa.concretoEntrada4, "concreto", "#cbc7be", "#8f8b82");
      pintarAnexo(contexto, anexosCroquisCasa.umbralEntrada3, "terrazo", "#ded9ce", "#9a8f7d");
      dibujarExteriorCasa(contexto);
    } else {
      contexto.fillStyle = "#bdd7c0";
      contexto.fillRect(0, 0, escena.ancho, escena.alto);
      contexto.fillStyle = "#172c3d";
      contexto.font = "bold 16px sans-serif";
      contexto.textAlign = "center";
      contexto.textBaseline = "middle";
      contexto.fillText(escena.nombre, escena.ancho / 2, 22);
    }

    // Base general del edificio a nivel de suelo.
    pintarFigura(contexto, p.contorno, "#e9e2d2", "#8f826c", 2.5);

    // Suelo de terrazo pulido del salón con el abanico de cintas crema desde la Entrada 1.
    contexto.save();
    trazar(contexto, p.poligonoTransitable);
    contexto.clip();
    if (!rellenarMaterial(contexto, "terrazo", 200, 40, 560, 500, "plano")) dibujarTexturaSuelo(contexto);
    dibujarCintasTerrazoSalon(contexto, ampliada);
    contexto.restore();

    // En el croquis la retícula ayuda a leer el plano. En el recorrido 3/4 manda el terrazo pulido real.
    if (!ampliada) {
      contexto.strokeStyle = "#d6c9ae";
      contexto.lineWidth = 1;
      for (let x = 340; x <= 710; x += 36) {
        const corte = corteVertical(p.poligonoTransitable, x, 8);
        if (corte !== null) segmento(contexto, corte[0], corte[1]);
      }
      contexto.save();
      trazar(contexto, p.poligonoTransitable);
      contexto.clip();
      for (let y = 130; y < 510; y += 28) segmento(contexto, [250, y], [740, y]);
      contexto.restore();
    }

    // Franja izquierda "NO": en 3/4 aloja el basamento de la escalera en U y muros de ladrillo; en croquis muestra rayado.
    pintarFigura(contexto, p.areaNo, ampliada ? "#c9c3b8" : "#b8c9a7", ampliada ? "#8a7e6e" : "#718a69", 2.2);
    if (ampliada) {
      cubrirConMaterial(contexto, p.areaNo, "concreto");
    } else {
      contexto.strokeStyle = "#a5b99b";
      contexto.lineWidth = grosorVisible(contexto, 2.2);
      for (let x = 132; x <= 388; x += 28) {
        const corte = corteVertical(p.areaNo, x, 6);
        if (corte !== null) segmento(contexto, corte[0], corte[1]);
      }
    }

    // Bloque superior junto a la puerta 1: interiores tras fachadas de Anexo, Banesco y Cantina (CDE).
    pintarFigura(contexto, p.anexoSuperior, ampliada ? "#c9baa3" : "#cbd8bc", "#8a9a80", 2);
    pintarFigura(contexto, p.banesco, ampliada ? "#cfd9df" : "#d6e0c9", "#8a9a80", 2);
    pintarFigura(contexto, p.cantina, ampliada ? "#ccb08e" : "#e6d2aa", "#ac9878", 2);
    if (!ampliada) {
      pintarPared(contexto, [409, 123], [459, 139], 28, "#d7c6a7");
      pintarPared(contexto, [459, 139], [541, 162], 30, "#eee0c3");
      pintarPared(contexto, [541, 162], [637, 185], 32, "#efd3a2");
    }
    contexto.strokeStyle = "#4d3624";
    contexto.lineWidth = grosorVisible(contexto, 3);
    segmento(contexto, p.mostradorCantina[0], p.mostradorCantina[1]);

    // Plataforma alta con terrazo claro, cintas diagonales color vino y 3 escalones podotáctiles (Fotos 3 y 4).
    pintarFigura(contexto, p.plataforma, "#dfdbd2", "#9c8c70", 2);
    cubrirConMaterial(contexto, p.plataforma, "terrazo");
    dibujarCintasVinoPlataforma(contexto);
    dibujarEscalonesPodotactiles(contexto, [270, 325], [314, 267], [418, 395], [498, 343], ampliada);
    contexto.strokeStyle = "#8e8270";
    contexto.lineWidth = grosorVisible(contexto, 2);
    segmento(contexto, p.bordeNivelSuelo[0], p.bordeNivelSuelo[1]);

    // Tres escalones desde las entradas 3 y 4 hacia la plataforma con bandas podotáctiles.
    pintarFigura(contexto, p.escaleras, "#dad6cd", "#9c8c70", 2);
    cubrirConMaterial(contexto, p.escaleras, "terrazo");
    dibujarEscalonesPodotactiles(contexto, [240, 365], [270, 325], [382, 436], [418, 395], ampliada);

    // Rampa curva de concreto lavado con guías podotáctiles y bordillos laterales de ladrillo (Foto 4).
    trazar(contexto, p.rampaContorno);
    contexto.fillStyle = "#c8c5bd";
    contexto.fill();
    cubrirConMaterial(contexto, p.rampaContorno, "concreto");
    dibujarFranjasRampa(contexto);
    contexto.strokeStyle = ampliada ? "#b55d3b" : "#96a58c";
    contexto.lineWidth = grosorVisible(contexto, ampliada ? 2.4 : 1.4);
    if (ampliada) {
      for (const borde of [p.rampaIzquierda, p.rampaDerecha]) {
        const primero = borde[0];
        if (primero === undefined) continue;
        contexto.beginPath();
        contexto.moveTo(primero[0], primero[1]);
        for (let indice = 1; indice < borde.length; indice += 1) {
          const v = borde[indice];
          if (v !== undefined) contexto.lineTo(v[0], v[1]);
        }
        contexto.stroke();
      }
    } else {
      polilineaInterlineada(contexto, p.rampaIzquierda, 9, 7);
      polilineaInterlineada(contexto, p.rampaDerecha, 9, 7);
      contexto.strokeStyle = "#6b8a78";
      contexto.lineWidth = grosorVisible(contexto, 1.2);
      for (let paso = 1; paso <= 4; paso += 1) {
        const izq = p.rampaIzquierda[paso];
        const der = p.rampaDerecha[paso];
        const previoIzq = p.rampaIzquierda[paso - 1];
        const previoDer = p.rampaDerecha[paso - 1];
        if (izq === undefined || der === undefined || previoIzq === undefined || previoDer === undefined) continue;
        const medio = entre(izq, der, 0.5);
        const base = entre(previoIzq, previoDer, 0.5);
        const punta = entre(base, medio, 0.75);
        segmento(contexto, entre(izq, punta, 0.55), punta);
        segmento(contexto, entre(der, punta, 0.55), punta);
      }
    }

    // Baños (B) en la esquina inferior derecha con su pasillo de acceso abierto al salón.
    pintarFigura(contexto, p.banos, ampliada ? "#c9cec9" : "#d0d9d0", "#8c9a90", 2);
    if (ampliada) cubrirConMaterial(contexto, p.banos, "terrazoOscuro");
    contexto.strokeStyle = ampliada ? "#c9cec9" : "#d0d9d0";
    contexto.lineWidth = grosorVisible(contexto, 3.2);
    segmento(contexto, p.puertaBanos[0], p.puertaBanos[1]);
    contexto.strokeStyle = "#1b3346";
    contexto.lineWidth = grosorVisible(contexto, 1.8);
    segmento(contexto, p.jambasBanos[0][0], p.jambasBanos[0][1]);
    segmento(contexto, p.jambasBanos[1][0], p.jambasBanos[1][1]);

    // Las cuatro entradas numeradas en sus umbrales correspondientes.
    const entradas: readonly [poligono: readonly VerticeSala[], numero: string][] = [
      [p.entrada1, "1"],
      [p.entrada2, "2"],
      [p.entrada3, "3"],
      [p.entrada4, "4"],
    ];
    contexto.font = "bold 13px sans-serif";
    contexto.textAlign = "center";
    contexto.textBaseline = "middle";
    for (const [poligono, numero] of entradas) {
      pintarFigura(
        contexto,
        poligono,
        ampliada ? "rgba(255, 248, 228, 0.52)" : "#fcf6e8",
        ampliada ? "#9c7c46" : "#1b3346",
        ampliada ? 1.5 : 2.2,
      );
      if (ampliada) continue;
      const centro = centroPoligono(poligono);
      contexto.fillStyle = "#172c3d";
      contexto.fillText(numero, centro[0], centro[1]);
    }

    // Refuerzo del contorno exterior.
    trazar(contexto, p.contorno);
    contexto.strokeStyle = "#8d8069";
    contexto.lineWidth = grosorVisible(contexto, 1.4);
    contexto.stroke();

    if (ampliada) return;

    // Rótulos del modo croquis plano.
    contexto.textAlign = "center";
    contexto.textBaseline = "middle";

    contexto.font = "bold 20px sans-serif";
    contexto.fillStyle = "#526c4b";
    contexto.fillText("NO", 252, 224);

    contexto.font = "bold 12px sans-serif";
    contexto.fillStyle = "#172c3d";
    contexto.fillText("Banesco", 499, 122);
    contexto.fillText("CDE", 608, 138);
    contexto.font = "12px sans-serif";
    contexto.fillText("Cantina", 608, 154);

    contexto.font = "bold 12px sans-serif";
    etiquetaConFondo(contexto, "Plataforma", 364, 342, 74, "#153e75");
    etiquetaConFondo(contexto, "Escaleras", 336, 376, 68, "#8b2626");
    etiquetaConFondo(contexto, "Rampa", 494, 382, 54, "#284b3a");

    contexto.font = "bold 13px sans-serif";
    contexto.fillStyle = "#172c3d";
    contexto.fillText("Planta baja", 618, 250);
    contexto.font = "11px sans-serif";
    contexto.fillStyle = "#486358";
    contexto.fillText("Nivel de suelo", 618, 266);

    contexto.font = "bold 13px sans-serif";
    contexto.fillStyle = "#172c3d";
    contexto.fillText("Baños", 560, 444);
    contexto.font = "bold 18px sans-serif";
    contexto.fillStyle = "#1e4e79";
    contexto.fillText("B", 560, 470);

    dibujarLeyendaCasaEstudiante(contexto);
  } finally {
    contexto.restore();
  }
}

// Dibuja los escritorios de Comunicación Social.
function dibujarDetalle(
  contexto: CanvasRenderingContext2D,
  zona: ZonaEscena,
): void {
  if (zona.id === "redaccion") {
    for (let fila = 0; fila < 3; fila += 1) {
      const y = zona.y + 75 + fila * 90;
      contexto.fillStyle = "#aa7553";
      contexto.fillRect(zona.x + 28, y + 8, zona.ancho - 56, 40);
      contexto.fillStyle = "#e8bd83";
      contexto.fillRect(zona.x + 28, y, zona.ancho - 56, 38);
      contexto.strokeStyle = "#805944";
      contexto.lineWidth = 3;
      contexto.strokeRect(zona.x + 28, y, zona.ancho - 56, 38);
      for (let columna = 0; columna < 3; columna += 1) {
        const x = zona.x + 48 + columna * 116;
        contexto.fillStyle = "#385b6a";
        contexto.fillRect(x, y - 13, 48, 29);
        contexto.fillStyle = "#96d5d8";
        contexto.fillRect(x + 4, y - 9, 40, 20);
        contexto.fillStyle = "#f8f3df";
        contexto.fillRect(x + 56, y + 10, 28, 18);
      }
    }
    return;
  }
  if (zona.id === "cabina") {
    contexto.fillStyle = "#56798a";
    contexto.fillRect(zona.x + 22, zona.y + 72, zona.ancho - 44, zona.alto - 104);
    contexto.fillStyle = "#315463";
    contexto.fillRect(zona.x + 47, zona.y + 96, zona.ancho - 94, 55);
    contexto.fillStyle = "#f3c25c";
    for (let i = 0; i < 5; i += 1) contexto.fillRect(zona.x + 58 + i * 22, zona.y + 112, 10, 20);
  }
  if (zona.id === "estudio") {
    contexto.fillStyle = "#54767a";
    contexto.fillRect(zona.x + 24, zona.y + 68, zona.ancho - 48, zona.alto - 100);
    contexto.fillStyle = "#91bda8";
    contexto.fillRect(zona.x + 35, zona.y + 78, zona.ancho - 70, zona.alto - 122);
    contexto.fillStyle = "#c77e5c";
    contexto.fillRect(zona.x + 105, zona.y + 125, 180, 45);
    contexto.fillStyle = "#e5ac7d";
    contexto.fillRect(zona.x + 105, zona.y + 117, 180, 40);
    contexto.fillStyle = "#315463";
    contexto.fillRect(zona.x + 310, zona.y + 92, 45, 38);
    contexto.fillRect(zona.x + 326, zona.y + 130, 10, 54);
  }
}

// Coloca equipos de transmisión sobre las paredes para distinguir cabina y estudio.
function dibujarEquiposComunicacion(contexto: CanvasRenderingContext2D, zona: ZonaEscena): void {
  if (zona.id === "cabina") {
    const x = zona.x + zona.ancho - 115;
    const y = zona.y + 76;
    contexto.fillStyle = "#394f56";
    contexto.fillRect(x, y, 86, 45);
    contexto.fillStyle = "#77b7b8";
    contexto.fillRect(x + 6, y + 5, 74, 13);
    contexto.fillStyle = "#e5b75b";
    for (let indice = 0; indice < 5; indice += 1) contexto.fillRect(x + 9 + indice * 14, y + 24, 5, 12);
  }
  if (zona.id === "estudio") {
    const x = zona.x + zona.ancho - 75;
    const y = zona.y + 70;
    contexto.fillStyle = "#384b55";
    contexto.fillRect(x + 16, y + 30, 5, 34);
    contexto.fillRect(x, y, 38, 30);
    contexto.fillStyle = "#8cc9c4";
    contexto.fillRect(x + 5, y + 5, 25, 20);
    contexto.fillStyle = "#dc8068";
    contexto.fillRect(x + 32, y + 8, 5, 5);
  }
}

// Pinta una sala asignada: título, rincones y el nombre de cada uno.
export function dibujarEscena(
  contexto: CanvasRenderingContext2D,
  escena: EscenaSala,
  sueloProyectado = false,
  casaAmpliada = false,
): void {
  if (escena.salaId === "casaEstudiante") {
    dibujarPlantaCasaEstudiante(contexto, escena, casaAmpliada);
    return;
  }
  contexto.save();
  try {
    contexto.fillStyle = "#bdd7c0";
    contexto.fillRect(0, 0, escena.ancho, escena.alto);
    contexto.fillStyle = "#172c3d";
    contexto.font = "16px sans-serif";
    contexto.textAlign = "center";
    contexto.textBaseline = "middle";
    if (!sueloProyectado) contexto.fillText(escena.nombre, escena.ancho / 2, 24);

    contexto.strokeStyle = "#30465a";
    contexto.lineWidth = 2;
    contexto.font = "14px sans-serif";
    for (const zona of escena.zonas) {
      contexto.fillStyle = colorZona[zona.id as "redaccion" | "cabina" | "estudio"];
      contexto.fillRect(zona.x, zona.y, zona.ancho, zona.alto);
      contexto.save();
      trazar(contexto, [
        [zona.x, zona.y], [zona.x + zona.ancho, zona.y],
        [zona.x + zona.ancho, zona.y + zona.alto], [zona.x, zona.y + zona.alto],
      ]);
      contexto.clip();
      contexto.strokeStyle = "#d5c8ae";
      contexto.lineWidth = 1;
      for (let desplazamiento = -zona.alto * 2; desplazamiento < zona.ancho + zona.alto * 2; desplazamiento += 48) {
        const x = zona.x + desplazamiento;
        segmento(contexto, [x, zona.y], [x + zona.alto * 2, zona.y + zona.alto]);
        segmento(contexto, [x, zona.y], [x - zona.alto * 2, zona.y + zona.alto]);
      }
      contexto.restore();
      if (!sueloProyectado) {
        pintarPared(contexto, [zona.x, zona.y + 32], [zona.x + zona.ancho, zona.y + 32], 30, "#e9dcc1");
        contexto.fillStyle = "#a8cfc8";
        contexto.fillRect(zona.x + 20, zona.y + 8, 38, 16);
        contexto.fillStyle = "#f5f1df";
        contexto.fillRect(zona.x + 37, zona.y + 8, 3, 16);
      }
      contexto.strokeStyle = "#a89a80";
      contexto.lineWidth = 2;
      contexto.strokeRect(zona.x, zona.y, zona.ancho, zona.alto);
      if (recursosGraficosListos()) dibujarEquiposComunicacion(contexto, zona);
      else dibujarDetalle(contexto, zona);
      contexto.fillStyle = "#172c3d";
      if (!sueloProyectado) contexto.fillText(zona.nombre, zona.x + zona.ancho / 2, zona.y + 28);
    }
  } finally {
    contexto.restore();
  }
}

// Levanta paredes verticales desde el suelo inclinado y mantiene legibles los nombres de cada zona.
export function dibujarParedesComunicacion(contexto: CanvasRenderingContext2D, escena: EscenaSala): void {
  contexto.save();
  contexto.textAlign = "center";
  contexto.textBaseline = "middle";
  contexto.font = "bold 12px sans-serif";
  for (const zona of escena.zonas) {
    const inicio = proyectarPuntoSala({ x: zona.x, y: zona.y + 24 });
    const fin = proyectarPuntoSala({ x: zona.x + zona.ancho, y: zona.y + 24 });
    pintarPared(contexto, [inicio.x, inicio.y], [fin.x, fin.y], 26, "#e9dcc1");
    const centro = proyectarPuntoSala({ x: zona.x + zona.ancho / 2, y: zona.y + 24 });
    contexto.fillStyle = "#354c4b";
    contexto.fillText(zona.nombre, centro.x, centro.y - 13);
    contexto.fillStyle = "#87bbb5";
    contexto.fillRect(inicio.x + 14, inicio.y - 20, 24, 12);
    contexto.fillStyle = "#f5f1df";
    contexto.fillRect(inicio.x + 25, inicio.y - 20, 2, 12);
  }
  contexto.restore();
}

// Muestra la redacción, la cabina y el estudio de Comunicación Social.
export function dibujarComunicacionSocial(
  contexto: CanvasRenderingContext2D,
): void {
  dibujarEscena(contexto, escenaComunicacionSocial);
}

// Muestra la planta de la Casa del Estudiante fiel al croquis y sus secciones.
export function dibujarCasaEstudiante(
  contexto: CanvasRenderingContext2D,
): void {
  dibujarEscena(contexto, escenaCasaEstudiante);
}
