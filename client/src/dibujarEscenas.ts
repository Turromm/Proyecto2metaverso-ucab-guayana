import {
  escenaCasaEstudiante,
  escenaComunicacionSocial,
  plantaCasaEstudiante,
  type EscenaSala,
  type VerticeSala,
  type ZonaEscena,
} from "../../shared/src/dimensionesSalas.js";
import { dibujarTexturaSuelo, recursosGraficosListos } from "./recursosGraficos.js";
import { proyectarPuntoSala } from "./movimiento.js";

// Activa el diorama isométrico estilo Habbo para Comunicación Social.
// Si se cambia a false, vuelve al plano clásico con paredes proyectadas.
const USAR_DIORAMA_HABBO_COMUNICACION = true;

// Lienzo lógico 16:9 del diorama de Comunicación Social (se escala a escena.ancho x escena.alto).
const ANCHO_DIORAMA = 1000;
const ALTO_DIORAMA = 560;

// Proyección isométrica 2:1 estilo Habbo:
// +u avanza abajo-derecha (\), +v avanza arriba-derecha (/), +z sube (↑).
const ISO_OX = 128;
const ISO_OY = 418;
const ISO_SX = 27;
const ISO_SY = 13.5;

const H_MURO = 64;
const H_VEST_BACK = 54;
const H_DIV = 48;
const H_CALADO = 52;
const GROSOR_BASE = 13;

// Paleta retro estilo Habbo fiel a las fotos de la Escuela de Comunicación Social.
const PALETA = {
  vacio: "#050709",
  contorno: "#14171a",
  contornoSuave: "rgba(20, 23, 26, 0.48)",
  sombra: "rgba(10, 14, 18, 0.24)",
  losaTope: "#c4c1b8",
  losaIzq: "#949087",
  losaDer: "#6b6861",
  terrazoBase: "#a8a59d",
  terrazoClaro: "#c6c3ba",
  terrazoOscuro: "#8d8a82",
  terrazoJunta: "rgba(38, 36, 32, 0.24)",
  cremaClaro: "#e6dbc2",
  cremaMedio: "#d3c6ab",
  cremaSombra: "#b6a98e",
  bloqueGris: "#a9aeb1",
  bloqueGrisOsc: "#8a9094",
  bloqueBlanco: "#deddd7",
  bloqueBlancoLinea: "rgba(110, 114, 118, 0.36)",
  maderaPanel: "#995c2d",
  maderaPanelClaro: "#b37039",
  maderaPanelOsc: "#6f3f1d",
  maderaMarco: "#8a5328",
  maderaPupitre: "#c3834a",
  maderaPupitreOsc: "#8c5527",
  ladrillo: "#ad5c3d",
  ladrilloClaro: "#c16f4f",
  ladrilloOsc: "#834229",
  ladrilloMortero: "#4b2517",
  caladoHueco: "#2a160e",
  caladoLuz: "#d9b97e",
  acusticoAzul: "#1e2e56",
  acusticoAzulOsc: "#141f3d",
  acusticoBlanco: "#e8e5dc",
  alfombraRadio: "#8fa2ad",
  alfombraRadioOsc: "#798c97",
  cauchoControl: "#40464b",
  cauchoPunto: "#535a61",
  pisoSalon: "#c8c5bc",
  pisoSalonLinea: "rgba(65, 62, 56, 0.22)",
  rojoCaja: "#b82d26",
  rojoCajaOsc: "#871c17",
  vidrio: "rgba(168, 212, 224, 0.38)",
  vidrioFuerte: "rgba(148, 198, 214, 0.56)",
  verdeBin: "#5ba93b",
  verdeBinOsc: "#3f7b26",
  azulColumna: "#2a4d94",
  azulColumnaOsc: "#1c366b",
  metalClaro: "#cdd3d6",
  metalMedio: "#8e969c",
  metalOscuro: "#484e54",
  verdeNavidad: "#2a6e34",
  verdeNavidadClaro: "#3f914a",
  rojoNavidad: "#c4302b",
} as const;

// Colores de Comunicación Social para el modo clásico de respaldo.
const colorZona: Record<"redaccion" | "cabina" | "estudio", readonly [string, string]> = {
  redaccion: ["#e8dfcc", "#cfc2a8"],
  cabina: ["#667780", "#3f555f"],
  estudio: ["#ddd5c1", "#b8aa91"],
};

function iso(u: number, v: number, z = 0): VerticeSala {
  return [
    ISO_OX + (u + v) * ISO_SX,
    ISO_OY + (u - v) * ISO_SY - z,
  ];
}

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

function pintarFigura(
  contexto: CanvasRenderingContext2D,
  vertices: readonly VerticeSala[],
  relleno: string | CanvasGradient,
  borde = "#1b3346",
  grosor = 2.5,
): void {
  trazar(contexto, vertices);
  contexto.fillStyle = relleno;
  contexto.fill();
  if (grosor > 0) {
    contexto.strokeStyle = borde;
    contexto.lineWidth = grosor;
    contexto.lineJoin = "round";
    contexto.stroke();
  }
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

function gradienteLineal(
  contexto: CanvasRenderingContext2D,
  desde: VerticeSala,
  hasta: VerticeSala,
  paradas: readonly (readonly [posicion: number, color: string])[],
): string | CanvasGradient {
  if (typeof contexto.createLinearGradient !== "function") return paradas[0]?.[1] ?? "#ffffff";
  const gradiente = contexto.createLinearGradient(desde[0], desde[1], hasta[0], hasta[1]);
  for (const [posicion, color] of paradas) gradiente.addColorStop(posicion, color);
  return gradiente;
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

// Levanta un prisma isométrico con caras visibles -v (izq.), +u (der.) y +z (tope).
function boxIso(
  ctx: CanvasRenderingContext2D,
  u: number,
  v: number,
  z: number,
  du: number,
  dv: number,
  dz: number,
  colorTope: string,
  colorIzq: string,
  colorDer: string,
  borde = PALETA.contorno,
  grosor = 1.1,
): void {
  const p000 = iso(u, v, z);
  const p100 = iso(u + du, v, z);
  const p110 = iso(u + du, v + dv, z);
  const p001 = iso(u, v, z + dz);
  const p101 = iso(u + du, v, z + dz);
  const p111 = iso(u + du, v + dv, z + dz);
  const p011 = iso(u, v + dv, z + dz);

  // Cara frontal izquierda (-v, corre \).
  pintarFigura(ctx, [p001, p101, p100, p000], colorIzq, borde, grosor);
  // Cara frontal derecha (+u, corre /).
  pintarFigura(ctx, [p101, p111, p110, p100], colorDer, borde, grosor);
  // Cara superior (+z).
  pintarFigura(ctx, [p001, p101, p111, p011], colorTope, borde, grosor);
}

// Transformación local sobre una pared paralela a +v (u constante, corre /).
function enPlanoU(
  ctx: CanvasRenderingContext2D,
  u: number,
  vMin: number,
  vMax: number,
  zBottom: number,
  zTop: number,
  dibujar: (w: number, h: number) => void,
): void {
  const [ox, oy] = iso(u, vMin, zTop);
  const w = (vMax - vMin) * ISO_SX;
  const h = zTop - zBottom;
  ctx.save();
  ctx.transform(1, -0.5, 0, 1, ox, oy);
  dibujar(w, h);
  ctx.restore();
}

// Transformación local sobre una pared paralela a +u (v constante, corre \).
function enPlanoV(
  ctx: CanvasRenderingContext2D,
  v: number,
  uMin: number,
  uMax: number,
  zBottom: number,
  zTop: number,
  dibujar: (w: number, h: number) => void,
): void {
  const [ox, oy] = iso(uMin, v, zTop);
  const w = (uMax - uMin) * ISO_SX;
  const h = zTop - zBottom;
  ctx.save();
  ctx.transform(1, 0.5, 0, 1, ox, oy);
  dibujar(w, h);
  ctx.restore();
}

// Dibuja la textura de ladrillo running-bond en coordenadas locales de pared.
function ladrillosLocal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  altoHilada = 4.6,
  anchoLadrillo = 10,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  ctx.fillStyle = PALETA.ladrillo;
  ctx.fillRect(x, y, w, h);

  const filas = Math.ceil(h / altoHilada);
  for (let fila = 0; fila < filas; fila += 1) {
    const ry = y + fila * altoHilada;
    const offset = fila % 2 === 0 ? 0 : anchoLadrillo / 2;
    for (let cx = x - offset; cx < x + w; cx += anchoLadrillo) {
      const hsh = Math.abs(Math.sin(fila * 19.31 + cx * 73.17)) % 1;
      ctx.fillStyle =
        hsh > 0.7 ? PALETA.ladrilloClaro : hsh < 0.28 ? PALETA.ladrilloOsc : PALETA.ladrillo;
      ctx.fillRect(cx + 0.5, ry + 0.5, anchoLadrillo - 1, altoHilada - 1);
    }
    ctx.strokeStyle = PALETA.ladrilloMortero;
    ctx.lineWidth = 0.6;
    segmento(ctx, [x, ry], [x + w, ry]);
  }
  ctx.restore();
}

// Dibuja paneles verticales de madera (tablestacado inferior de cabina y estudio).
function maderaVerticalLocal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.fillStyle = PALETA.maderaPanel;
  ctx.fillRect(x, y, w, h);
  for (let cx = x; cx < x + w; cx += 4) {
    const idx = Math.floor((cx - x) / 4);
    ctx.fillStyle = idx % 3 === 0 ? PALETA.maderaPanelClaro : PALETA.maderaPanel;
    ctx.fillRect(cx, y, 2.8, h);
    ctx.fillStyle = PALETA.maderaPanelOsc;
    ctx.fillRect(cx + 3, y, 0.9, h);
  }
  ctx.fillStyle = "#5c3416";
  ctx.fillRect(x, y, w, 2);
  ctx.fillRect(x, y + h - 2.2, w, 2.2);
}

// Dibuja bloques de concreto pintados (blanco en cabina, gris en salón).
function bloquesLocal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  colorBase: string,
  colorLinea: string,
): void {
  ctx.fillStyle = colorBase;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = colorLinea;
  ctx.lineWidth = 0.7;
  const alto = 6.5;
  const ancho = 13;
  for (let fila = 0; fila * alto < h; fila += 1) {
    const ry = y + fila * alto;
    segmento(ctx, [x, ry], [x + w, ry]);
    const offset = fila % 2 === 0 ? 0 : ancho / 2;
    for (let cx = x + offset; cx < x + w; cx += ancho) {
      segmento(ctx, [cx, ry], [cx, Math.min(y + h, ry + alto)]);
    }
  }
}

// Dibuja un rectángulo de suelo moteado tipo terrazo dentro de un área (u, v).
function pisoTerrazoIso(
  ctx: CanvasRenderingContext2D,
  u0: number,
  v0: number,
  u1: number,
  v1: number,
): void {
  ctx.save();
  trazar(ctx, [iso(u0, v0, 0), iso(u1, v0, 0), iso(u1, v1, 0), iso(u0, v1, 0)]);
  ctx.fillStyle = PALETA.terrazoBase;
  ctx.fill();
  ctx.clip();

  // Bandas perimetrales crema claras del terrazo real.
  pintarFigura(
    ctx,
    [iso(u0 + 0.35, v0 + 0.35, 0), iso(u1 - 0.35, v0 + 0.35, 0), iso(u1 - 0.35, v1 - 0.35, 0), iso(u0 + 0.35, v1 - 0.35, 0)],
    PALETA.terrazoClaro,
    PALETA.terrazoJunta,
    0.8,
  );

  // Juntas de baldosa.
  ctx.strokeStyle = PALETA.terrazoJunta;
  ctx.lineWidth = 0.85;
  for (let u = Math.ceil(u0); u <= u1; u += 1.4) {
    segmento(ctx, iso(u, v0, 0), iso(u, v1, 0));
  }
  for (let v = Math.ceil(v0); v <= v1; v += 1.4) {
    segmento(ctx, iso(u0, v, 0), iso(u1, v, 0));
  }

  // Moteado determinista fino estilo pixel art.
  ctx.fillStyle = "rgba(38, 36, 32, 0.24)";
  for (let u = u0 + 0.1; u < u1; u += 0.36) {
    for (let v = v0 + 0.1; v < v1; v += 0.36) {
      const s = Math.sin(u * 41.3 + v * 27.9);
      if (s > 0.15) {
        const pt = iso(u + s * 0.08, v - s * 0.06, 0);
        ctx.fillRect(Math.round(pt[0]), Math.round(pt[1]), 1.3, 1.3);
      }
    }
  }
  ctx.restore();
}

// Dibuja un canto de losa inferior en el borde derecho (+u) o frontal (-v).
function losaBordeU(
  ctx: CanvasRenderingContext2D,
  u: number,
  v0: number,
  v1: number,
  grosor = GROSOR_BASE,
): void {
  const a = iso(u, v0, 0);
  const b = iso(u, v1, 0);
  pintarFigura(ctx, [a, b, [b[0], b[1] + grosor], [a[0], a[1] + grosor]], PALETA.losaDer, PALETA.contorno, 1.15);
}

function losaBordeV(
  ctx: CanvasRenderingContext2D,
  v: number,
  u0: number,
  u1: number,
  grosor = GROSOR_BASE,
): void {
  const a = iso(u0, v, 0);
  const b = iso(u1, v, 0);
  pintarFigura(ctx, [a, b, [b[0], b[1] + grosor], [a[0], a[1] + grosor]], PALETA.losaIzq, PALETA.contorno, 1.15);
}

// Tapa/coronación fina gris claro en el borde superior de las paredes cutaway.
function coronacionParedU(
  ctx: CanvasRenderingContext2D,
  u: number,
  v0: number,
  v1: number,
  z: number,
  espesor = 0.18,
): void {
  pintarFigura(
    ctx,
    [iso(u - espesor, v0, z), iso(u, v0, z), iso(u, v1, z), iso(u - espesor, v1, z)],
    PALETA.losaTope,
    PALETA.contorno,
    1.0,
  );
}

function coronacionParedV(
  ctx: CanvasRenderingContext2D,
  v: number,
  u0: number,
  u1: number,
  z: number,
  espesor = 0.18,
): void {
  pintarFigura(
    ctx,
    [iso(u0, v, z), iso(u1, v, z), iso(u1, v + espesor, z), iso(u0, v + espesor, z)],
    PALETA.losaTope,
    PALETA.contorno,
    1.0,
  );
}

// ---- Salón de clases (final del pasillo): bloque gris, pared de ladrillo, pizarra y pupitres ----
function dibujarPupitre(ctx: CanvasRenderingContext2D, u: number, v: number): void {
  const [x, y] = iso(u, v, 0);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  // Sombra suave bajo el pupitre.
  ctx.fillStyle = PALETA.sombra;
  ctx.beginPath();
  ctx.ellipse(0, 2, 12, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Patas metálicas negras.
  ctx.strokeStyle = PALETA.contorno;
  ctx.lineWidth = 1.6;
  segmento(ctx, [-8, 1], [-8, -11]);
  segmento(ctx, [8, -2], [8, -13]);
  segmento(ctx, [-2, 4], [-2, -9]);
  segmento(ctx, [4, 2], [4, -10]);

  // Asiento de madera (orientado hacia +v, arriba-derecha hacia la pizarra).
  pintarFigura(ctx, [[-8, -9], [1, -13], [8, -9], [-1, -5]], PALETA.maderaPupitreOsc, PALETA.contorno, 0.9);
  // Respaldo inclinado atrás (-v).
  pintarFigura(ctx, [[-9, -9], [-2, -5], [-2, -16], [-9, -20]], PALETA.maderaPupitre, PALETA.contorno, 0.95);
  // Paleta/brazo de escritura a la derecha (+u).
  pintarFigura(ctx, [[-1, -13], [9, -18], [13, -15], [3, -10]], PALETA.maderaPupitre, PALETA.contorno, 0.95);

  ctx.restore();
}

function dibujarSalonClases(ctx: CanvasRenderingContext2D): void {
  const u0 = 0.6;
  const u1 = 7.0;
  const v0 = 16.2;
  const v1 = 21.4;

  // Losa exterior visible derecha.
  losaBordeU(ctx, u1, v0, v1);

  // Piso claro cuadriculado del salón.
  ctx.save();
  trazar(ctx, [iso(u0, v0, 0), iso(u1, v0, 0), iso(u1, v1, 0), iso(u0, v1, 0)]);
  ctx.fillStyle = PALETA.pisoSalon;
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = PALETA.pisoSalonLinea;
  ctx.lineWidth = 0.85;
  for (let u = u0; u <= u1; u += 1.0) segmento(ctx, iso(u, v0, 0), iso(u, v1, 0));
  for (let v = v0; v <= v1; v += 1.0) segmento(ctx, iso(u0, v, 0), iso(u1, v, 0));
  pintarFigura(ctx, [iso(u0, v0, 0), iso(u0 + 0.6, v0, 0), iso(u0 + 0.6, v1, 0), iso(u0, v1, 0)], PALETA.sombra, PALETA.sombra, 0);
  pintarFigura(ctx, [iso(u0, v1 - 0.6, 0), iso(u1, v1 - 0.6, 0), iso(u1, v1, 0), iso(u0, v1, 0)], PALETA.sombra, PALETA.sombra, 0);
  ctx.restore();
  pintarFigura(ctx, [iso(u0, v0, 0), iso(u1, v0, 0), iso(u1, v1, 0), iso(u0, v1, 0)], "rgba(0,0,0,0)", PALETA.contorno, 1.15);

  // Pared izquierda de bloques grises (u = 0.6).
  enPlanoU(ctx, u0, v0, v1, 0, H_MURO, (w, h) => {
    bloquesLocal(ctx, 0, 0, w, h, PALETA.bloqueGris, "rgba(70, 74, 78, 0.35)");
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(0, 0, w, h);
  });

  // Pared de ladrillo del fondo (v = 21.4) con pizarra blanca, barra superior y columna negra.
  enPlanoV(ctx, v1, u0, u1, 0, H_MURO, (w, h) => {
    ladrillosLocal(ctx, 0, 0, w, h, 4.6, 10.5);

    // Columna vertical negra cerca del borde derecho.
    ctx.fillStyle = "#202428";
    ctx.fillRect(w - 30, 0, 8, h);

    // Pizarra blanca acrílica con marco metálico.
    const px = 28;
    const py = 18;
    const pw = 96;
    const ph = 32;
    ctx.fillStyle = "#c7cdd1";
    ctx.fillRect(px - 2, py - 2, pw + 4, ph + 4);
    ctx.fillStyle = "#f2f4f5";
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1;
    ctx.strokeRect(px - 2, py - 2, pw + 4, ph + 4);
    // Bandeja de marcadores.
    ctx.fillStyle = "#7a8288";
    ctx.fillRect(px + 20, py + ph + 1, 52, 2.5);

    // Barra negra/proyector sobre la pizarra.
    ctx.fillStyle = "#1c2024";
    ctx.fillRect(px + pw / 2 - 14, py - 10, 28, 4.5);
    ctx.fillStyle = "#52585e";
    ctx.fillRect(px + pw / 2 - 1, 0, 2, py - 10);

    // Pequeño aviso blanco a la derecha.
    ctx.fillStyle = "#f0ede6";
    ctx.fillRect(w - 19, 26, 9, 13);
    ctx.strokeRect(w - 19, 26, 9, 13);

    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(0, 0, w, h);
  });

  // Coronaciones superiores.
  coronacionParedU(ctx, u0, v0, v1, H_MURO);
  coronacionParedV(ctx, v1, u0, u1, H_MURO);

  // Dos filas de pupitres de madera y metal negro (ordenados del fondo hacia el frente).
  const filasV = [20.1, 18.8, 17.5];
  const colsU = [2.4, 3.8, 5.2, 6.2];
  for (const fv of filasV) {
    for (const cu of colsU) {
      if (fv === 17.5 && cu < 3.6) continue;
      dibujarPupitre(ctx, cu, fv);
    }
  }
}

// ---- Estudio de radio: alfombra azul-gris, paneles acústicos, mesa curva y 3 micrófonos ----
function dibujarMesaEstudioCurva(ctx: CanvasRenderingContext2D): void {
  // Dos pedestales cilíndricos acanalados de madera.
  const drawPedestal = (u: number, v: number): void => {
    const [cx, cyBase] = iso(u, v, 0);
    const [, cyTop] = iso(u, v, 15);
    const r = 13;
    ctx.save();
    ctx.fillStyle = PALETA.sombra;
    ctx.beginPath();
    ctx.ellipse(cx, cyBase + 2, r + 4, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    const grad = gradienteLineal(ctx, [cx - r, 0], [cx + r, 0], [
      [0, "#6d401c"],
      [0.35, "#bc7c44"],
      [0.75, "#945a2a"],
      [1, "#5c3416"],
    ]);
    ctx.fillStyle = grad;
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.rect(cx - r, cyTop, r * 2, cyBase - cyTop);
    ctx.fill();
    ctx.stroke();

    // Base redonda inferior.
    ctx.beginPath();
    ctx.ellipse(cx, cyBase, r + 2, 5.5, 0, 0, Math.PI);
    ctx.fillStyle = "#8a5328";
    ctx.fill();
    ctx.stroke();

    // Ranuras verticales (acanalado).
    ctx.strokeStyle = "rgba(60, 32, 12, 0.45)";
    ctx.lineWidth = 0.8;
    for (let dx = -9; dx <= 9; dx += 4.5) {
      segmento(ctx, [cx + dx, cyTop + 1], [cx + dx, cyBase]);
    }
    ctx.restore();
  };

  // Cables discretos sobre la alfombra antes de los pedestales.
  ctx.save();
  ctx.strokeStyle = "#1c2024";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  const c0 = iso(-0.7, 13.0, 0);
  const c1 = iso(1.4, 13.7, 0);
  const c2 = iso(2.5, 12.6, 0);
  ctx.moveTo(c0[0], c0[1]);
  ctx.quadraticCurveTo(c1[0] - 8, c1[1] + 6, c2[0], c2[1]);
  ctx.moveTo(c0[0] + 18, c0[1] - 8);
  ctx.quadraticCurveTo(c1[0] + 4, c1[1] + 10, c2[0], c2[1] - 4);
  ctx.stroke();
  ctx.restore();

  // Sillas traseras de locución.
  const dibujarSillaRadio = (u: number, v: number, colorTela = "#6e7478"): void => {
    const [sx, sy] = iso(u, v, 0);
    ctx.save();
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.4;
    segmento(ctx, [sx - 5, sy], [sx - 4, sy - 8]);
    segmento(ctx, [sx + 5, sy], [sx + 4, sy - 8]);
    segmento(ctx, [sx, sy + 2], [sx, sy - 7]);
    pintarFigura(ctx, [[sx - 7, sy - 8], [sx + 1, sy - 12], [sx + 8, sy - 8], [sx, sy - 4]], colorTela, PALETA.contorno, 0.95);
    pintarFigura(ctx, [[sx - 7, sy - 8], [sx - 7, sy - 18], [sx + 1, sy - 22], [sx + 1, sy - 12]], "#585e62", PALETA.contorno, 0.95);
    ctx.restore();
  };

  dibujarSillaRadio(-1.45, 11.7);
  dibujarSillaRadio(-1.45, 13.4);
  dibujarSillaRadio(-1.15, 14.9);

  drawPedestal(-0.6, 11.8);
  drawPedestal(-0.2, 14.2);

  // Tapa curva tipo riñón (canto de madera + superficie crema).
  const dibujarFormaCurva = (dz: number, relleno: string, grosorBorde: number): void => {
    const pts: VerticeSala[] = [
      iso(-1.3, 10.9, dz),
      iso(-1.25, 12.1, dz),
      iso(-1.1, 13.2, dz),
      iso(-1.25, 14.3, dz),
      iso(-0.85, 15.1, dz),
      iso(0.2, 14.9, dz),
      iso(0.65, 14.0, dz),
      iso(0.15, 13.1, dz),
      iso(0.25, 12.1, dz),
      iso(-0.2, 10.95, dz),
    ];
    const p0 = pts[0];
    if (p0 === undefined) return;
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    for (let i = 1; i < pts.length; i += 1) {
      const p = pts[i];
      const next = pts[(i + 1) % pts.length];
      if (p !== undefined && next !== undefined) {
        ctx.quadraticCurveTo(p[0], p[1], (p[0] + next[0]) / 2, (p[1] + next[1]) / 2);
      }
    }
    ctx.closePath();
    ctx.fillStyle = relleno;
    ctx.fill();
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = grosorBorde;
    ctx.stroke();
  };

  dibujarFormaCurva(15, PALETA.maderaPupitreOsc, 1.15);
  dibujarFormaCurva(18, "#f0ece0", 1.1);

  // 3 brazos articulados de micrófono + audífonos sobre la mesa.
  const mics: readonly (readonly [number, number])[] = [
    [-0.65, 11.6],
    [-0.5, 13.0],
    [-0.35, 14.35],
  ];
  ctx.save();
  for (const [mu, mv] of mics) {
    const base = iso(mu, mv, 18.5);
    const codo = [base[0] - 5, base[1] - 11] as const;
    const punta = [base[0] + 4, base[1] - 16] as const;
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 2.0;
    segmento(ctx, base, codo);
    segmento(ctx, codo, punta);
    // Cápsula del micrófono.
    ctx.fillStyle = "#22262a";
    ctx.beginPath();
    ctx.ellipse(punta[0], punta[1], 3.2, 2.0, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Audífonos pequeños descansando sobre la mesa.
    ctx.strokeStyle = "#1c2024";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(base[0] + 9, base[1] - 1, 3.6, Math.PI, 0);
    ctx.stroke();
  }
  ctx.restore();
}

function dibujarEstudioRadio(ctx: CanvasRenderingContext2D): void {
  const u0 = -3.4;
  const u1 = 3.8;
  const v0 = 9.8;
  const v1 = 15.8;

  // Alfombra azul-gris con moteado suave.
  ctx.save();
  trazar(ctx, [iso(u0, v0, 0), iso(u1, v0, 0), iso(u1, v1, 0), iso(u0, v1, 0)]);
  ctx.fillStyle = PALETA.alfombraRadio;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = PALETA.alfombraRadioOsc;
  for (let u = u0 + 0.2; u < u1; u += 0.45) {
    for (let v = v0 + 0.2; v < v1; v += 0.45) {
      const s = Math.sin(u * 17 + v * 31);
      if (s > 0.25) {
        const pt = iso(u, v, 0);
        ctx.fillRect(Math.round(pt[0]), Math.round(pt[1]), 1.6, 1.2);
      }
    }
  }
  pintarFigura(ctx, [iso(u0, v0, 0), iso(u0 + 0.5, v0, 0), iso(u0 + 0.5, v1, 0), iso(u0, v1, 0)], PALETA.sombra, PALETA.sombra, 0);
  ctx.restore();
  pintarFigura(ctx, [iso(u0, v0, 0), iso(u1, v0, 0), iso(u1, v1, 0), iso(u0, v1, 0)], "rgba(0,0,0,0)", PALETA.contorno, 1.15);

  const panelizadoAcustico = (w: number, h: number): void => {
    // Franja superior de paneles acústicos alternados azul marino / blanco.
    ctx.fillStyle = "#d9d6ce";
    ctx.fillRect(0, 0, w, h - 22);
    const anchoPanel = 22;
    const gap = 8;
    for (let px = 6, idx = 0; px + anchoPanel < w; px += anchoPanel + gap, idx += 1) {
      ctx.fillStyle = idx % 2 === 0 ? PALETA.acusticoAzul : PALETA.acusticoBlanco;
      ctx.fillRect(px, 9, anchoPanel, h - 34);
      ctx.strokeStyle = PALETA.contorno;
      ctx.lineWidth = 0.85;
      ctx.strokeRect(px, 9, anchoPanel, h - 34);
    }
    // Tablestacado inferior de madera.
    maderaVerticalLocal(ctx, 0, h - 22, w, 22);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(0, 0, w, h);
  };

  // Paredes traseras del estudio.
  enPlanoU(ctx, u0, v0, v1, 0, H_MURO, panelizadoAcustico);
  enPlanoV(ctx, v1, u0, u1, 0, H_MURO, panelizadoAcustico);
  coronacionParedU(ctx, u0, v0, v1, H_MURO);
  coronacionParedV(ctx, v1, u0, u1, H_MURO);

  // Banco largo de madera pegado a la pared derecha del estudio.
  boxIso(ctx, 0.9, 14.9, 0, 2.3, 0.6, 12, PALETA.maderaPupitre, PALETA.maderaPupitreOsc, "#6a3e1a");

  // Mesa curva de locución + micrófonos + sillas + cables.
  dibujarMesaEstudioCurva(ctx);
}

// ---- Cabina de control: caucho negro moteado, consola de audio, monitores y ventanas ----
function dibujarCabinaControl(ctx: CanvasRenderingContext2D): void {
  const u0 = -2.2;
  const u1 = 3.8;
  const v0 = 4.6;
  const v1 = 9.8;

  // Pared divisoria hacia el estudio (v = 9.8): ventana con marco de madera + panel acústico azul.
  enPlanoV(ctx, v1, u0, u1, 0, H_DIV, (w, h) => {
    bloquesLocal(ctx, 0, 0, w, h - 20, PALETA.bloqueBlanco, PALETA.bloqueBlancoLinea);
    maderaVerticalLocal(ctx, 0, h - 20, w, 20);

    // Panel acústico azul marino.
    ctx.fillStyle = PALETA.acusticoAzul;
    ctx.fillRect(10, 6, 28, h - 28);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 0.9;
    ctx.strokeRect(10, 6, 28, h - 28);

    // Ventana de observación hacia el estudio con marco de madera.
    const wx = 48;
    const wy = 9;
    const ww = 72;
    const wh = 26;
    ctx.fillStyle = PALETA.vidrio;
    ctx.fillRect(wx, wy, ww, wh);
    ctx.strokeStyle = PALETA.maderaMarco;
    ctx.lineWidth = 3;
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 0.85;
    ctx.strokeRect(wx - 1.5, wy - 1.5, ww + 3, wh + 3);

    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(0, 0, w, h);
  });

  // Piso de goma oscura con relieve circular.
  ctx.save();
  trazar(ctx, [iso(u0, v0, 0), iso(u1, v0, 0), iso(u1, v1, 0), iso(u0, v1, 0)]);
  ctx.fillStyle = PALETA.cauchoControl;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = PALETA.cauchoPunto;
  for (let u = u0 + 0.15; u < u1; u += 0.35) {
    for (let v = v0 + 0.15; v < v1; v += 0.35) {
      const pt = iso(u, v, 0);
      ctx.fillRect(Math.round(pt[0]), Math.round(pt[1]), 2, 1.2);
    }
  }
  ctx.restore();
  pintarFigura(ctx, [iso(u0, v0, 0), iso(u1, v0, 0), iso(u1, v1, 0), iso(u0, v1, 0)], "rgba(0,0,0,0)", PALETA.contorno, 1.1);

  // Pared izquierda trasera (u = -2.2): bloques blancos, madera y ventanal grande con marco de madera.
  enPlanoU(ctx, u0, v0, v1, 0, H_MURO, (w, h) => {
    bloquesLocal(ctx, 0, 0, w, h - 22, PALETA.bloqueBlanco, PALETA.bloqueBlancoLinea);
    maderaVerticalLocal(ctx, 0, h - 22, w, 22);

    // Ventana grande de cabina.
    const wx = 14;
    const wy = 14;
    const ww = 96;
    const wh = 30;
    ctx.fillStyle = "rgba(88, 128, 146, 0.56)";
    ctx.fillRect(wx, wy, ww, wh);
    // Reflejo diagonal sutil.
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    pintarFigura(ctx, [[wx + 12, wy], [wx + 28, wy], [wx + 8, wy + wh], [wx + 2, wy + wh]], "rgba(255,255,255,0.22)", "rgba(0,0,0,0)", 0);
    ctx.strokeStyle = PALETA.maderaMarco;
    ctx.lineWidth = 3.2;
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 0.9;
    ctx.strokeRect(wx - 1.5, wy - 1.5, ww + 3, wh + 3);

    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(0, 0, w, h);
  });

  // Coronaciones de cabina.
  coronacionParedU(ctx, u0, v0, v1, H_MURO);
  coronacionParedV(ctx, v1, u0, u1, H_DIV);

  // Escritorio largo blanco con canto de madera.
  boxIso(ctx, -2.0, 4.9, 13, 1.35, 4.4, 3.2, "#ebe9e2", PALETA.maderaPupitreOsc, PALETA.maderaMarco);
  // Soportes bajo el escritorio.
  boxIso(ctx, -1.9, 5.0, 0, 1.1, 0.25, 13, "#6d401c", "#593315", "#43250f");
  boxIso(ctx, -1.9, 8.9, 0, 1.1, 0.25, 13, "#6d401c", "#593315", "#43250f");

  // Mezcladora de audio (faders y perillas de colores).
  boxIso(ctx, -1.65, 6.2, 16.2, 0.88, 1.65, 3.0, "#3a4046", "#23272b", "#181b1e");
  for (let i = 0; i < 6; i += 1) {
    const a = iso(-1.45, 6.38 + i * 0.24, 19.3);
    const b = iso(-0.98, 6.38 + i * 0.24, 19.3);
    ctx.strokeStyle = i % 2 === 0 ? "#d9453c" : "#3a8fe0";
    ctx.lineWidth = 1.6;
    segmento(ctx, a, b);
  }

  // Monitor de PC negro.
  boxIso(ctx, -1.85, 6.6, 19.5, 0.16, 1.0, 13, "#2a2f34", "#1b1f22", "#14171a");
  // Dos monitores de estudio (parlantes negros).
  boxIso(ctx, -1.9, 5.2, 16.2, 0.45, 0.48, 8.5, "#3b4148", "#23272b", "#181b1e");
  boxIso(ctx, -1.9, 8.55, 16.2, 0.45, 0.48, 8.5, "#3b4148", "#23272b", "#181b1e");

  // Silla giratoria de operador (negra).
  const [cx, cy] = iso(-0.1, 7.1, 0);
  ctx.save();
  ctx.strokeStyle = PALETA.metalClaro;
  ctx.lineWidth = 1.6;
  segmento(ctx, [cx - 7, cy + 1], [cx + 7, cy - 1]);
  segmento(ctx, [cx - 4, cy - 2], [cx + 4, cy + 3]);
  segmento(ctx, [cx, cy], [cx, cy - 10]);
  boxIso(ctx, -0.45, 6.75, 10, 0.72, 0.72, 2.5, "#262a2e", "#191c1f", "#14171a");
  boxIso(ctx, 0.15, 6.75, 12.5, 0.18, 0.72, 14, "#2d3236", "#1e2226", "#15181c");
  ctx.restore();

  // Silla de visitante.
  const [vx, vy] = iso(-0.15, 8.9, 0);
  ctx.save();
  ctx.strokeStyle = PALETA.contorno;
  ctx.lineWidth = 1.4;
  segmento(ctx, [vx - 5, vy + 1], [vx - 5, vy - 9]);
  segmento(ctx, [vx + 5, vy - 2], [vx + 5, vy - 11]);
  boxIso(ctx, -0.45, 8.6, 9, 0.65, 0.62, 2.2, "#464c52", "#2f3438", "#202428");
  boxIso(ctx, 0.08, 8.6, 11.2, 0.16, 0.62, 10.5, "#4d5359", "#34393d", "#24282c");
  ctx.restore();
}

// ---- Pasillo principal: puertas blancas, cajas rojas contra incendios y bloque calado ----
function dibujarPasilloPrincipal(ctx: CanvasRenderingContext2D): void {
  const u0 = 3.8;
  const u1 = 7.0;
  const v0 = 4.6;
  const v1 = 16.2;

  // Losa derecha del pasillo.
  losaBordeU(ctx, u1, v0, v1);

  // Suelo de terrazo del pasillo.
  pisoTerrazoIso(ctx, u0, v0, u1, v1);
  pintarFigura(ctx, [iso(u0, v0, 0), iso(u1, v0, 0), iso(u1, v1, 0), iso(u0, v1, 0)], "rgba(0,0,0,0)", PALETA.contorno, 1.1);

  // Pared interior izquierda (u = 3.8): crema, 3 puertas blancas, 2 cajas rojas contra incendios.
  enPlanoU(ctx, u0, v0, v1, 0, H_DIV, (w, h) => {
    ctx.fillStyle = PALETA.cremaClaro;
    ctx.fillRect(0, 0, w, h);

    // Rodapié y friso negro superior.
    ctx.fillStyle = "#22262a";
    ctx.fillRect(0, 0, w, 4.5);
    ctx.fillRect(0, h - 3.2, w, 3.2);

    // Puertas blancas.
    const puertas = [46, 152, 232];
    for (const dx of puertas) {
      ctx.fillStyle = "#eceae2";
      ctx.fillRect(dx, h - 38, 28, 35);
      ctx.strokeStyle = PALETA.contorno;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(dx, h - 38, 28, 35);
      // Manilla metálica.
      ctx.fillStyle = "#52585e";
      ctx.fillRect(dx + 22, h - 19, 3, 2);
    }

    // 2 cajas rojas contra incendios.
    const cajas = [18, 120];
    for (const cx of cajas) {
      ctx.fillStyle = PALETA.rojoCajaOsc;
      ctx.fillRect(cx - 2, h - 33, 15, 21);
      ctx.fillStyle = PALETA.rojoCaja;
      ctx.fillRect(cx, h - 33, 13, 21);
      ctx.fillStyle = "rgba(215, 235, 244, 0.55)";
      ctx.fillRect(cx + 2.5, h - 30, 8, 13);
      ctx.strokeStyle = PALETA.contorno;
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 2, h - 33, 15, 21);
    }

    // Señal verde de salida sobre segunda puerta.
    ctx.fillStyle = "#3ca84c";
    ctx.fillRect(160, h - 44, 11, 4.5);

    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(0, 0, w, h);
  });

  // Vigas estructurales negras superiores + lámparas fluorescentes.
  for (const bv of [4.6, 8.5, 12.4, 16.2]) {
    boxIso(ctx, u0, bv - 0.14, H_CALADO - 2, u1 - u0, 0.28, 3.5, "#34393e", "#212529", "#181b1e");
  }
  for (const lv of [6.5, 10.4, 14.3]) {
    boxIso(ctx, u0 + 1.0, lv - 0.7, H_CALADO - 3, 1.2, 1.4, 2.5, "#eff6fa", "#c7d4da", "#9caab2", PALETA.contorno, 0.85);
  }

  // Ventanal de vidrio al final del pasillo (v = 16.2) con letras cursivas verdes.
  enPlanoV(ctx, v1, u0, u1, 0, H_CALADO, (w, h) => {
    ctx.fillStyle = "rgba(182, 214, 224, 0.42)";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#22262a";
    ctx.lineWidth = 2.6;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    // Escritura cursiva verde estilizada sobre el cristal.
    ctx.strokeStyle = "#3e8b6a";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(14, 20);
    ctx.quadraticCurveTo(26, 14, 38, 20);
    ctx.quadraticCurveTo(46, 25, 58, 17);
    ctx.moveTo(18, 29);
    ctx.quadraticCurveTo(32, 24, 52, 28);
    ctx.stroke();
  });

  // Pared divisoria hacia el salón (v = 16.2, u = 0.6..3.8) con ventana con marco de madera.
  enPlanoV(ctx, v1, 0.6, u0, 0, H_DIV, (w, h) => {
    ctx.fillStyle = PALETA.cremaMedio;
    ctx.fillRect(0, 0, w, h);
    const wx = 18;
    const wy = 10;
    const ww = 48;
    const wh = 24;
    ctx.fillStyle = PALETA.vidrio;
    ctx.fillRect(wx, wy, ww, wh);
    ctx.strokeStyle = PALETA.maderaMarco;
    ctx.lineWidth = 3;
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, w, h);
  });

  // Pared exterior derecha de bloque calado (u = 7.0, v = 4.6..16.2).
  enPlanoU(ctx, u1, v0, v1, 0, H_CALADO, (w, h) => {
    // Zócalo inferior de concreto.
    ctx.fillStyle = zocaloBloqueCaladoColor();
    ctx.fillRect(0, h - 6, w, 6);

    // Paños de bloque calado divididos por columnas metálicas negras.
    const anchoBay = w / 3;
    for (let b = 0; b < 3; b += 1) {
      const bx = b * anchoBay + 3;
      const bw = anchoBay - 6;
      ctx.fillStyle = PALETA.ladrillo;
      ctx.fillRect(bx, 4, bw, h - 10);

      const pasoX = 7.2;
      const pasoY = 6.2;
      for (let fy = 6; fy + 4 < h - 7; fy += pasoY) {
        for (let fx = bx + 2.5; fx + 4.2 < bx + bw; fx += pasoX) {
          ctx.fillStyle = PALETA.caladoHueco;
          ctx.fillRect(fx, fy, 4.2, 3.8);
          // Destello cálido sutil de luz entrando por los huecos.
          ctx.fillStyle = PALETA.caladoLuz;
          ctx.globalAlpha = 0.5;
          ctx.fillRect(fx + 0.6, fy + 0.6, 2.2, 2.0);
          ctx.globalAlpha = 1;
        }
      }
      ctx.strokeStyle = PALETA.contorno;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, 4, bw, h - 10);
    }

    // Columnas negras estructurales + viga superior.
    ctx.fillStyle = "#202428";
    ctx.fillRect(0, 0, w, 4.5);
    for (let b = 0; b <= 3; b += 1) {
      ctx.fillRect(b * anchoBay - 2, 0, 4.5, h);
    }
  });
}

// Helper limpio para evitar shadow naming:
function zocaloBloqueCaladoColor(): string {
  return "#7f7b72";
}

// ---- Vestíbulo de entrada: puertas con bambalinas, MEDIOS a medias, maniquí y árbol ----
function dibujarBambalinaLocal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  largoHilo: number,
): void {
  ctx.strokeStyle = "rgba(40, 44, 48, 0.55)";
  ctx.lineWidth = 0.7;
  segmento(ctx, [x, y - largoHilo], [x, y - r]);
  ctx.fillStyle = color;
  ctx.strokeStyle = PALETA.contorno;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
  ctx.fillRect(x - r * 0.45, y - r * 0.4, 2, 2);
}

function dibujarArbolNavidad(ctx: CanvasRenderingContext2D, u: number, v: number): void {
  const [x, y] = iso(u, v, 0);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  // Regalos en la base.
  ctx.fillStyle = PALETA.rojoNavidad;
  ctx.strokeStyle = PALETA.contorno;
  ctx.lineWidth = 0.8;
  ctx.fillRect(-14, -6, 9, 8);
  ctx.strokeRect(-14, -6, 9, 8);
  ctx.fillStyle = "#e6b830";
  ctx.fillRect(6, -5, 8, 7);
  ctx.strokeRect(6, -5, 8, 7);

  // Capas de pino verde.
  const capas: readonly (readonly [number, number])[] = [
    [16, -2],
    [13, -13],
    [10, -24],
    [6.5, -34],
  ];
  for (const [ancho, by] of capas) {
    pintarFigura(
      ctx,
      [[0, by - 14], [ancho, by], [-ancho, by]],
      PALETA.verdeNavidad,
      PALETA.contorno,
      0.95,
    );
    pintarFigura(
      ctx,
      [[0, by - 14], [ancho * 0.35, by], [-ancho * 0.65, by]],
      PALETA.verdeNavidadClaro,
      "rgba(0,0,0,0)",
      0,
    );
  }
  // Esferas de colores y estrella.
  const esferas: readonly (readonly [number, number, string])[] = [
    [-5, -10, "#e53935"],
    [5, -14, "#f5d042"],
    [-3, -24, "#f5d042"],
    [3, -28, "#e53935"],
    [0, -49, "#ffd54f"],
  ];
  for (const [ex, ey, col] of esferas) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(ex, ey, ex === 0 ? 3.2 : 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function dibujarManiquiSentado(ctx: CanvasRenderingContext2D, u: number, v: number): void {
  const [x, y] = iso(u, v, 0);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  ctx.fillStyle = PALETA.sombra;
  ctx.beginPath();
  ctx.ellipse(2, 2, 13, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Jeans azules sentados y pies descalzos.
  ctx.strokeStyle = PALETA.contorno;
  ctx.lineWidth = 1.0;
  pintarFigura(ctx, [[-6, -4], [6, -7], [11, 2], [2, 4]], "#3b6e9c", PALETA.contorno, 1.0);
  // Piel de pies.
  ctx.fillStyle = "#c79474";
  ctx.fillRect(10, 0, 5, 3);
  ctx.fillRect(3, 3, 5, 3);

  // Torso marrón.
  pintarFigura(ctx, [[-8, -19], [-1, -22], [1, -7], [-7, -4]], "#4f3b32", PALETA.contorno, 1.0);

  // Bufanda verde y roja festiva.
  pintarFigura(ctx, [[-8, -21], [0, -24], [3, -17], [-6, -15]], "#4b9e38", PALETA.contorno, 0.85);
  ctx.fillStyle = "#c9382e";
  ctx.fillRect(-3, -19, 3.5, 4);

  // Cabeza y lentes dorados festivos.
  ctx.fillStyle = "#c79474";
  ctx.beginPath();
  ctx.arc(-4, -26, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#3a2d24";
  ctx.beginPath();
  ctx.arc(-4, -28, 4.5, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = "#f2c12e";
  ctx.lineWidth = 1.4;
  ctx.strokeRect(-7, -33, 6, 3);

  ctx.restore();
}

function dibujarVestibulo(ctx: CanvasRenderingContext2D): void {
  const u0 = 0;
  const u1 = 7.0;
  const v0 = 0;
  const v1 = 4.6;

  // Escalón de acceso saliendo del frente (v < 0).
  boxIso(ctx, 2.2, -1.0, 0, 2.4, 1.0, 5.5, PALETA.terrazoClaro, PALETA.losaIzq, PALETA.losaDer);

  // Losas gruesas exteriores visibles del vestíbulo.
  losaBordeV(ctx, v0, u0, u1);
  losaBordeU(ctx, u1, v0, v1);

  // Suelo de terrazo moteado del vestíbulo.
  pisoTerrazoIso(ctx, u0, v0, u1, v1);
  pintarFigura(ctx, [iso(u0, v0, 0), iso(u1, v0, 0), iso(u1, v1, 0), iso(u0, v1, 0)], "rgba(0,0,0,0)", PALETA.contorno, 1.15);

  // Vinilo en el piso "MEDIOS a medias" (orientado plano sobre el suelo interior).
  const [mx, my] = iso(2.55, 1.85, 0);
  ctx.save();
  ctx.transform(1, 0.5, -1, 0.5, mx, my);
  ctx.fillStyle = "rgba(32, 34, 36, 0.85)";
  ctx.font = "bold 14px sans-serif";
  ctx.fillText("MEDIOS", 0, 0);
  ctx.font = "italic bold 10px Georgia, serif";
  ctx.fillStyle = "rgba(32, 34, 36, 0.72)";
  ctx.fillText("a medias", 6, 10);
  ctx.restore();

  // Pared trasera del vestíbulo (v = 4.6, u = 0..3.8): puerta blanca + cartelera de colores.
  enPlanoV(ctx, v1, u0, 3.8, 0, H_VEST_BACK, (w, h) => {
    ctx.fillStyle = PALETA.cremaClaro;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#22262a";
    ctx.fillRect(0, h - 3, w, 3);

    // Puerta blanca izquierda con mini placa.
    ctx.fillStyle = "#eceae2";
    ctx.fillRect(10, h - 41, 28, 38);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(10, h - 41, 28, 38);
    ctx.fillStyle = "#3a4046";
    ctx.fillRect(15, h - 31, 18, 4);

    // Cartelera "ESCUELA DE COMUNICACIÓN SOCIAL / CECOSO".
    const bx = 54;
    const by = 8;
    const bw = 42;
    const bh = 28;
    ctx.fillStyle = "#263342";
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = "#1d3d6e";
    ctx.fillRect(bx + 2, by + 2, bw - 4, 8);
    ctx.fillStyle = "#f2d64b";
    ctx.fillRect(bx + 5, by + 4, 16, 3.5);
    const notas: readonly (readonly [number, number, string])[] = [
      [bx + 4, by + 12, "#f0d34d"],
      [bx + 15, by + 12, "#5cb85c"],
      [bx + 26, by + 12, "#e8edf0"],
      [bx + 4, by + 20, "#d9534f"],
      [bx + 15, by + 20, "#428bca"],
      [bx + 26, by + 20, "#f0ad4e"],
    ];
    for (const [nx, ny, col] of notas) {
      ctx.fillStyle = col;
      ctx.fillRect(nx, ny, 9, 6);
    }
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(0, 0, w, h);
  });
  coronacionParedV(ctx, v1, u0, 3.8, H_VEST_BACK);

  // Mobiliario / papeleras del vestíbulo pegados a v = 4.6.
  // Papelera verde con tapa negra.
  boxIso(ctx, 1.75, 4.0, 0, 0.48, 0.46, 20, "#24282c", PALETA.verdeBin, PALETA.verdeBinOsc);
  // Columna delgada azul de reciclaje.
  boxIso(ctx, 2.42, 4.02, 0, 0.34, 0.36, 29, "#3e68ba", PALETA.azulColumna, PALETA.azulColumnaOsc);
  // Enfriador de agua metálico.
  boxIso(ctx, 2.92, 4.02, 0, 0.42, 0.42, 23, "#e4e9ec", PALETA.metalClaro, PALETA.metalMedio);
  // Papelera negra pequeña.
  boxIso(ctx, 3.45, 4.1, 0, 0.28, 0.3, 12, "#1c2024", "#32373c", "#202428");

  // Árbol de Navidad detrás del cristal de la oficina (v = 3.5).
  dibujarArbolNavidad(ctx, 0.55, 3.65);

  // Maniquí sentado junto al ventanal frontal izquierdo.
  dibujarManiquiSentado(ctx, 0.65, 1.25);

  // Pared izquierda de cristal (u = 0, v = 0..4.6): maniquí + puerta con "Aquí se CONSTRUYE".
  enPlanoU(ctx, u0, v0, v1, 0, H_MURO, (w, h) => {
    ctx.fillStyle = PALETA.vidrio;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#1c2024";
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
    segmento(ctx, [w / 2, 0], [w / 2, h]);

    // Cartel rojo "COMUNICACIÓN SOCIAL" arriba.
    ctx.fillStyle = "#b82d26";
    ctx.fillRect(w / 2 + 6, 6, 26, 7);

    // Texto decorativo blanco sobre puerta de cristal.
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.font = "bold 5.5px sans-serif";
    ctx.fillText("CONSTRUYE", w / 2 + 12, 26);

    // Pequeñas bambalinas colgando en el cristal lateral.
    dibujarBambalinaLocal(ctx, 18, 28, 4, PALETA.rojoNavidad, 18);
    dibujarBambalinaLocal(ctx, 38, 22, 3.5, PALETA.verdeNavidadClaro, 14);
  });

  // Fachada frontal acristalada (v = 0, u = 0..7.0) con puertas dobles y adornos navideños.
  enPlanoV(ctx, v0, u0, u1, 0, H_MURO, (w, h) => {
    ctx.fillStyle = PALETA.vidrioFuerte;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#1a1e22";
    ctx.lineWidth = 3.2;
    ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
    // Divisiones de puertas dobles centrales.
    const xIzq = (2.2 / u1) * w;
    const xDer = (4.6 / u1) * w;
    const xMid = (xIzq + xDer) / 2;
    segmento(ctx, [xIzq, 0], [xIzq, h]);
    segmento(ctx, [xDer, 0], [xDer, h]);
    segmento(ctx, [xMid, 0], [xMid, h]);

    // Manijas metálicas en puertas centrales.
    ctx.fillStyle = "#d0d6da";
    ctx.fillRect(xMid - 5, h - 29, 2.5, 10);
    ctx.fillRect(xMid + 2.5, h - 29, 2.5, 10);

    // Bambalinas rojas y verdes colgantes de las fotos reales.
    dibujarBambalinaLocal(ctx, 18, 26, 4.5, PALETA.verdeNavidadClaro, 20);
    dibujarBambalinaLocal(ctx, 42, 22, 3.8, PALETA.rojoNavidad, 16);
    dibujarBambalinaLocal(ctx, xIzq + 14, 30, 4.5, PALETA.rojoNavidad, 22);
    dibujarBambalinaLocal(ctx, xMid + 14, 24, 4.0, PALETA.verdeNavidadClaro, 18);
    dibujarBambalinaLocal(ctx, xDer + 18, 28, 4.5, PALETA.rojoNavidad, 20);
    dibujarBambalinaLocal(ctx, xDer + 42, 22, 3.6, "#e6a83a", 15);
  });

  // Coronaciones finas en los remates superiores.
  coronacionParedU(ctx, u0, v0, v1, H_MURO, 0.14);
}

// Reemplazo visual para zócalo dentro de enPlanoU (mantiene PALETA inmutable).
function dibujarPasilloPrincipalSeguro(ctx: CanvasRenderingContext2D): void {
  const u0 = 3.8;
  const u1 = 7.0;
  const v0 = 4.6;
  const v1 = 16.2;

  losaBordeU(ctx, u1, v0, v1);
  pisoTerrazoIso(ctx, u0, v0, u1, v1);
  pintarFigura(ctx, [iso(u0, v0, 0), iso(u1, v0, 0), iso(u1, v1, 0), iso(u0, v1, 0)], "rgba(0,0,0,0)", PALETA.contorno, 1.1);

  enPlanoU(ctx, u0, v0, v1, 0, H_DIV, (w, h) => {
    ctx.fillStyle = PALETA.cremaClaro;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#22262a";
    ctx.fillRect(0, 0, w, 4.5);
    ctx.fillRect(0, h - 3.2, w, 3.2);

    const puertas = [46, 152, 232];
    for (const dx of puertas) {
      ctx.fillStyle = "#eceae2";
      ctx.fillRect(dx, h - 38, 28, 35);
      ctx.strokeStyle = PALETA.contorno;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(dx, h - 38, 28, 35);
      ctx.fillStyle = "#52585e";
      ctx.fillRect(dx + 22, h - 19, 3, 2);
    }

    const cajas = [18, 120];
    for (const cx of cajas) {
      ctx.fillStyle = PALETA.rojoCajaOsc;
      ctx.fillRect(cx - 2, h - 33, 15, 21);
      ctx.fillStyle = PALETA.rojoCaja;
      ctx.fillRect(cx, h - 33, 13, 21);
      ctx.fillStyle = "rgba(215, 235, 244, 0.55)";
      ctx.fillRect(cx + 2.5, h - 30, 8, 13);
      ctx.strokeStyle = PALETA.contorno;
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 2, h - 33, 15, 21);
    }

    ctx.fillStyle = "#3ca84c";
    ctx.fillRect(160, h - 44, 11, 4.5);

    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(0, 0, w, h);
  });

  for (const bv of [4.6, 8.5, 12.4, 16.2]) {
    boxIso(ctx, u0, bv - 0.14, H_CALADO - 2, u1 - u0, 0.28, 3.5, "#34393e", "#212529", "#181b1e");
  }
  for (const lv of [6.5, 10.4, 14.3]) {
    boxIso(ctx, u0 + 1.0, lv - 0.7, H_CALADO - 3, 1.2, 1.4, 2.5, "#eff6fa", "#c7d4da", "#9caab2", PALETA.contorno, 0.85);
  }

  enPlanoV(ctx, v1, u0, u1, 0, H_CALADO, (w, h) => {
    ctx.fillStyle = "rgba(182, 214, 224, 0.42)";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#22262a";
    ctx.lineWidth = 2.6;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    ctx.strokeStyle = "#3e8b6a";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(14, 20);
    ctx.quadraticCurveTo(26, 14, 38, 20);
    ctx.quadraticCurveTo(46, 25, 58, 17);
    ctx.moveTo(18, 29);
    ctx.quadraticCurveTo(32, 24, 52, 28);
    ctx.stroke();
  });

  enPlanoV(ctx, v1, 0.6, u0, 0, H_DIV, (w, h) => {
    ctx.fillStyle = PALETA.cremaMedio;
    ctx.fillRect(0, 0, w, h);
    const wx = 18;
    const wy = 10;
    const ww = 48;
    const wh = 24;
    ctx.fillStyle = PALETA.vidrio;
    ctx.fillRect(wx, wy, ww, wh);
    ctx.strokeStyle = PALETA.maderaMarco;
    ctx.lineWidth = 3;
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, w, h);
  });

  enPlanoU(ctx, u1, v0, v1, 0, H_CALADO, (w, h) => {
    ctx.fillStyle = zocaloBloqueCaladoColor();
    ctx.fillRect(0, h - 6, w, 6);

    const anchoBay = w / 3;
    for (let b = 0; b < 3; b += 1) {
      const bx = b * anchoBay + 3;
      const bw = anchoBay - 6;
      ctx.fillStyle = PALETA.ladrillo;
      ctx.fillRect(bx, 4, bw, h - 10);

      const pasoX = 7.2;
      const pasoY = 6.2;
      for (let fy = 6; fy + 4 < h - 7; fy += pasoY) {
        for (let fx = bx + 2.5; fx + 4.2 < bx + bw; fx += pasoX) {
          ctx.fillStyle = PALETA.caladoHueco;
          ctx.fillRect(fx, fy, 4.2, 3.8);
          ctx.fillStyle = PALETA.caladoLuz;
          ctx.globalAlpha = 0.5;
          ctx.fillRect(fx + 0.6, fy + 0.6, 2.2, 2.0);
          ctx.globalAlpha = 1;
        }
      }
      ctx.strokeStyle = PALETA.contorno;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, 4, bw, h - 10);
    }

    ctx.fillStyle = "#202428";
    ctx.fillRect(0, 0, w, 4.5);
    for (let b = 0; b <= 3; b += 1) {
      ctx.fillRect(b * anchoBay - 2, 0, 4.5, h);
    }
  });
}

// Renderiza la maqueta isométrica completa de Escuela de Comunicación Social estilo Habbo.
function dibujarDioramaComunicacionSocial(
  contexto: CanvasRenderingContext2D,
  escena: EscenaSala,
): void {
  contexto.save();
  try {
    contexto.imageSmoothingEnabled = false;
    contexto.scale(escena.ancho / ANCHO_DIORAMA, escena.alto / ALTO_DIORAMA);

    // Fondo negro puro estilo sala clásica de Habbo.
    contexto.fillStyle = PALETA.vacio;
    contexto.fillRect(0, 0, ANCHO_DIORAMA, ALTO_DIORAMA);

    // Orden exacto de profundidad (del fondo hacia el frente).
    dibujarSalonClases(contexto);
    dibujarEstudioRadio(contexto);
    dibujarCabinaControl(contexto);
    dibujarPasilloPrincipalSeguro(contexto);
    dibujarVestibulo(contexto);
  } finally {
    contexto.restore();
  }
}

// Mantenemos referencia segura para no disparar advertencias si se desactiva el diorama.
void dibujarPasilloPrincipal;

// La maqueta isométrica de recursosGraficos es el único escenario visual de Casa del Estudiante.
function dibujarPlantaCasaEstudiante(
  contexto: CanvasRenderingContext2D,
  escena: EscenaSala,
  ampliada = false,
): void {
  dibujarTexturaSuelo(contexto);
  if (ampliada) return;
  void escena;
  void plantaCasaEstudiante;
  void centroPoligono;
  void polilineaInterlineada;
}

// Dibuja los escritorios de Comunicación Social (solo modo clásico de respaldo).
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

// Coloca equipos de transmisión sobre las paredes (solo modo clásico de respaldo).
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

// Levanta una pared desde el borde del plano (modo clásico de respaldo).
function pintarPared(
  contexto: CanvasRenderingContext2D,
  desde: VerticeSala,
  hasta: VerticeSala,
  altura: number,
  color: string,
): void {
  const pared = [desde, hasta, [hasta[0], hasta[1] - altura], [desde[0], desde[1] - altura]] as const;
  contexto.save();
  contexto.shadowColor = "#24352855";
  contexto.shadowBlur = 12;
  contexto.shadowOffsetY = 7;
  const gradiente = gradienteLineal(contexto, [0, desde[1] - altura], [0, desde[1]], [
    [0, color],
    [1, "#857663"],
  ]);
  pintarFigura(contexto, pared, gradiente, "#756b59", 1.5);
  contexto.restore();
  contexto.save();
  contexto.strokeStyle = "#fff5dc";
  contexto.lineWidth = 3;
  segmento(contexto, [desde[0], desde[1] - altura], [hasta[0], hasta[1] - altura]);
  contexto.strokeStyle = "#8c806a";
  contexto.lineWidth = 1;
  segmento(contexto, desde, hasta);
  contexto.restore();
}

// Pinta una sala asignada.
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

  if (escena.salaId === "comunicacionSocial" && USAR_DIORAMA_HABBO_COMUNICACION) {
    dibujarDioramaComunicacionSocial(contexto, escena);
    return;
  }

  contexto.save();
  try {
    const ambiente = gradienteLineal(contexto, [0, 0], [escena.ancho, escena.alto], [
      [0, "#ccd8c8"],
      [0.55, "#a9b8a8"],
      [1, "#7f9285"],
    ]);
    contexto.fillStyle = ambiente;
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
      contexto.save();
      contexto.shadowColor = "#1c2a2855";
      contexto.shadowBlur = 18;
      contexto.shadowOffsetY = 9;
      const [tonoClaro, tonoSombra] = colorZona[zona.id as "redaccion" | "cabina" | "estudio"];
      const piso = gradienteLineal(contexto, [zona.x, zona.y], [zona.x + zona.ancho, zona.y + zona.alto], [
        [0, tonoClaro],
        [1, tonoSombra],
      ]);
      contexto.fillStyle = piso;
      contexto.fillRect(zona.x, zona.y, zona.ancho, zona.alto);
      contexto.restore();

      contexto.save();
      trazar(contexto, [
        [zona.x, zona.y], [zona.x + zona.ancho, zona.y],
        [zona.x + zona.ancho, zona.y + zona.alto], [zona.x, zona.y + zona.alto],
      ]);
      contexto.clip();
      contexto.strokeStyle = "#fff8e51c";
      contexto.lineWidth = 1;
      for (let x = zona.x + 32; x < zona.x + zona.ancho; x += 64) segmento(contexto, [x, zona.y], [x, zona.y + zona.alto]);
      for (let y = zona.y + 32; y < zona.y + zona.alto; y += 48) segmento(contexto, [zona.x, y], [zona.x + zona.ancho, y]);
      contexto.restore();
      if (!sueloProyectado) {
        pintarPared(contexto, [zona.x, zona.y + 32], [zona.x + zona.ancho, zona.y + 32], 30, "#e9dcc1");
        contexto.fillStyle = "#a8cfc8";
        contexto.fillRect(zona.x + 20, zona.y + 8, 38, 16);
        contexto.fillStyle = "#f5f1df";
        contexto.fillRect(zona.x + 37, zona.y + 8, 3, 16);
      }
      contexto.strokeStyle = "#625d5055";
      contexto.lineWidth = 3;
      contexto.strokeRect(zona.x, zona.y, zona.ancho, zona.alto);
      contexto.strokeStyle = "#fff7e477";
      contexto.lineWidth = 1;
      contexto.strokeRect(zona.x + 2, zona.y + 2, zona.ancho - 4, zona.alto - 4);
      if (recursosGraficosListos()) dibujarEquiposComunicacion(contexto, zona);
      else dibujarDetalle(contexto, zona);
      contexto.fillStyle = "#172c3d";
      if (!sueloProyectado) contexto.fillText(zona.nombre, zona.x + zona.ancho / 2, zona.y + 28);
    }
  } finally {
    contexto.restore();
  }
}

// En modo diorama Habbo las paredes ya están integradas con su perspectiva exacta.
export function dibujarParedesComunicacion(contexto: CanvasRenderingContext2D, escena: EscenaSala): void {
  if (USAR_DIORAMA_HABBO_COMUNICACION) return;

  contexto.save();
  contexto.textAlign = "center";
  contexto.textBaseline = "middle";
  contexto.font = "bold 12px sans-serif";
  for (const zona of escena.zonas) {
    const inicio = proyectarPuntoSala({ x: zona.x, y: zona.y + 24 });
    const fin = proyectarPuntoSala({ x: zona.x + zona.ancho, y: zona.y + 24 });
    pintarPared(contexto, [inicio.x, inicio.y], [fin.x, fin.y], 34, "#e8dfcc");
    const ventanaDesde = proyectarPuntoSala({ x: zona.x + 22, y: zona.y + 23 });
    const ventanaHasta = proyectarPuntoSala({ x: zona.x + Math.min(zona.ancho - 22, 118), y: zona.y + 23 });
    const ventanaArribaDesde = { x: ventanaDesde.x, y: ventanaDesde.y - 21 };
    const ventanaArribaHasta = { x: ventanaHasta.x, y: ventanaHasta.y - 21 };
    pintarFigura(contexto, [
      [ventanaDesde.x, ventanaDesde.y - 5],
      [ventanaHasta.x, ventanaHasta.y - 5],
      [ventanaArribaHasta.x, ventanaArribaHasta.y],
      [ventanaArribaDesde.x, ventanaArribaDesde.y],
    ], "#78aeb3", "#5a6e68", 1.5);
    segmento(contexto, [ventanaDesde.x, ventanaDesde.y - 4], [ventanaArribaDesde.x, ventanaArribaDesde.y + 2]);
    const centro = proyectarPuntoSala({ x: zona.x + zona.ancho / 2, y: zona.y + 24 });
    contexto.fillStyle = "#354c4b";
    contexto.fillText(zona.nombre, centro.x, centro.y - 13);
  }
  contexto.restore();
}

// Muestra la Escuela de Comunicación Social en vista isométrica estilo Habbo.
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