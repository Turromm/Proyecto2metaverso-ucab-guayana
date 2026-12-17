import type { IdSala } from "../../shared/src/catalogoSalas.js";

// Mobiliario de Grab3D, CC0 1.0: https://grab3d.com/sprites/cozy-isometric-furniture/.
let mobiliario: HTMLImageElement | null = null;
let cargaPendiente: Promise<boolean> | null = null;
// Terrazo provisional de Grab3D, CC0: https://grab3d.com/textures/concrete-tiles/cozy-terrazzo/.
let texturaSuelo: HTMLImageElement | null = null;
let cargaSuelo: Promise<boolean> | null = null;

// Cache de sprites con contorno oscuro estilo Habbo.
const cacheContorno = new Map<string, HTMLCanvasElement>();

// Rejilla lógica 16:9 alineada con la maqueta isométrica (compatible con comunicacionSocial).
export const DIMENSIONES_SALA_CASA_ESTUDIANTE = {
  ancho: 1000,
  alto: 560,
} as const;

const ANCHO_LOGICO = DIMENSIONES_SALA_CASA_ESTUDIANTE.ancho;
const ALTO_LOGICO = DIMENSIONES_SALA_CASA_ESTUDIANTE.alto;

// Configuración rápida de la rampa central.
const RAMPA_INVERTIDA = true; // true = parte alta hacia la entrada inferior izquierda (baja hacia Graciel Café)
const RAMPA_CON_REJAS = false; // false = sin rejas negras (solo brocales de ladrillo)

// Proyección isométrica exacta 2:1 estilo Habbo:
// +u avanza hacia abajo-derecha (\), +v avanza hacia abajo-izquierda (/), +z sube (↑).
const ISO_OX = 430;
const ISO_OY = 188;
const ISO_SX = 19;
const ISO_SY = 9.5;
const ALTURA_MURO = 92;
const ALTURA_LOSA_TECHO = 12;
const GROSOR_BASE_MAQUETA = 16;

type Punto2D = readonly [number, number];

function iso(u: number, v: number, z = 0): Punto2D {
  return [
    ISO_OX + (u - v) * ISO_SX,
    ISO_OY + (u + v) * ISO_SY - z,
  ];
}

// Polígono base ortogonal de la maqueta de Casa del Estudiante (sin cortar esquinas de mesas).
const PISO_POLIGONO: ReadonlyArray<readonly [number, number]> = [
  [0, 0], // Esquina interior Banesco / pared Graciel
  [0, 16.2], // Extremo izquierdo bajo escalera
  [3.6, 16.2], // Inicio saliente del arco de entrada
  [3.6, 17.8], // Saliente izq. arco verde
  [6.6, 17.8], // Saliente der. arco verde
  [6.6, 16.2], // Retorno frente izquierdo
  [15.4, 16.2], // Esquina inferior frente a la rampa
  [15.4, 13.0], // Quiebre al comedor central derecho
  [19.2, 13.0], // Esquina inferior derecha
  [19.2, -4.4], // Esquina extrema derecha (terraza junto a persiana)
  [7.8, -4.4], // Encuentro Graciel Café / ala derecha
  [7.8, 0], // Quiebre exterior de Graciel Café
];

// Paleta isométrica estilo Habbo fiel a la captura de Casa del Estudiante UCAB Guayana.
const PALETA = {
  vacio: "#080c10",
  contorno: "#15181c",
  contornoSuave: "rgba(21, 24, 28, 0.55)",
  losaTope: "#b8b4aa",
  losaIzq: "#949087",
  losaDer: "#706d66",
  concretoClaro: "#c6c2b8",
  concretoMedio: "#a8a49a",
  concretoOscuro: "#858178",
  casetonFondo: "#76726a",
  casetonSombra1: "#58554e",
  casetonSombra2: "#67645c",
  sueloGris: "#9e9b93",
  sueloFranja: "#c9c4b8",
  sueloJunta: "rgba(38, 36, 32, 0.22)",
  sueloSombra: "rgba(12, 16, 20, 0.22)",
  ladrilloBase: "#a85c3d",
  ladrilloClaro: "#be6f4d",
  ladrilloOscuro: "#86462d",
  ladrilloMortero: "#4d281a",
  ladrilloHueco: "#2e1810",
  toldoClaro: "#ef7a22",
  toldoMedio: "#d65d14",
  toldoOscuro: "#9e3f0b",
  pizarra: "#2e2c2a",
  pizarraMarco: "#5a4636",
  maderaMesa: "#c98b4f",
  maderaBanco: "#b2763e",
  maderaCanto: "#7e4d23",
  maderaPersiana: "#a86b3a",
  maderaPersianaOsc: "#7f4d25",
  amarillo: "#efc232",
  amarilloSombra: "#be9417",
  metalClaro: "#c7ced2",
  metalMedio: "#8e969c",
  metalOscuro: "#52585e",
  banescoCian: "#35b4d0",
  banescoVerde: "#009a44",
  banescoAzul: "#004f94",
  verdeArco: "#58d45c",
  verdeArcoOsc: "#289131",
  reciclajeVerde: "#4eab4f",
  reciclajeVerdeOsc: "#317a33",
  reciclajeCuerpo: "#95b2bd",
  reciclajeCuerpoOsc: "#647d88",
  maceta: "#b05e3a",
  macetaOsc: "#7e3d21",
  hojaClara: "#69aa42",
  hojaMedia: "#48842e",
  hojaOscura: "#2f5c1f",
  banderinRojo: "#c4342d",
  banderinVerde: "#35803c",
} as const;

// Helper compatible con cualquier versión de lib.dom (evita depender de ctx.roundRect).
function trazarRectRedondeado(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ancho: number,
  alto: number,
  radio: number,
): void {
  const r = Math.min(radio, ancho / 2, alto / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + ancho - r, y);
  ctx.quadraticCurveTo(x + ancho, y, x + ancho, y + r);
  ctx.lineTo(x + ancho, y + alto - r);
  ctx.quadraticCurveTo(x + ancho, y + alto, x + ancho - r, y + alto);
  ctx.lineTo(x + r, y + alto);
  ctx.quadraticCurveTo(x, y + alto, x, y + alto - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function poly(
  ctx: CanvasRenderingContext2D,
  puntos: ReadonlyArray<Punto2D>,
  relleno: string | CanvasGradient,
  borde: string | null = PALETA.contorno,
  grosor = 1.2,
): void {
  if (puntos.length === 0) return;
  const primero = puntos[0];
  if (primero === undefined) return;
  ctx.beginPath();
  ctx.moveTo(primero[0], primero[1]);
  for (let i = 1; i < puntos.length; i++) {
    const p = puntos[i];
    if (p !== undefined) ctx.lineTo(p[0], p[1]);
  }
  ctx.closePath();
  ctx.fillStyle = relleno;
  ctx.fill();
  if (borde !== null && grosor > 0) {
    ctx.strokeStyle = borde;
    ctx.lineWidth = grosor;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
}

// Prisma isométrico genérico con caras superior, frontal izquierda (+v) y frontal derecha (+u).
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
  borde: string | null = PALETA.contorno,
  grosor = 1.15,
): void {
  const p001 = iso(u, v, z + dz);
  const p101 = iso(u + du, v, z + dz);
  const p111 = iso(u + du, v + dv, z + dz);
  const p011 = iso(u, v + dv, z + dz);
  const p010 = iso(u, v + dv, z);
  const p110 = iso(u + du, v + dv, z);
  const p100 = iso(u + du, v, z);

  // Cara frontal izquierda (mira a +v, pendiente \).
  poly(ctx, [p011, p111, p110, p010], colorIzq, borde, grosor);
  // Cara frontal derecha (mira a +u, pendiente /).
  poly(ctx, [p111, p101, p100, p110], colorDer, borde, grosor);
  // Cara superior.
  poly(ctx, [p001, p101, p111, p011], colorTope, borde, grosor);
}

// Aplica transformación local plana sobre una pared con normal +u (pendiente /, ej: Banesco, Graciel frontal).
function enPlanoU(
  ctx: CanvasRenderingContext2D,
  u: number,
  vMin: number,
  vMax: number,
  zBottom: number,
  zTop: number,
  dibujar: (w: number, h: number) => void,
): void {
  const [e, f] = iso(u, vMax, zTop);
  const w = (vMax - vMin) * ISO_SX;
  const h = zTop - zBottom;
  ctx.save();
  ctx.transform(1, -0.5, 0, 1, e, f);
  dibujar(w, h);
  ctx.restore();
}

// Aplica transformación local plana sobre una pared con normal +v (pendiente \, ej: poster Graciel, persiana).
function enPlanoV(
  ctx: CanvasRenderingContext2D,
  v: number,
  uMin: number,
  uMax: number,
  zBottom: number,
  zTop: number,
  dibujar: (w: number, h: number) => void,
): void {
  const [e, f] = iso(uMin, v, zTop);
  const w = (uMax - uMin) * ISO_SX;
  const h = zTop - zBottom;
  ctx.save();
  ctx.transform(1, 0.5, 0, 1, e, f);
  dibujar(w, h);
  ctx.restore();
}

// Textura procedural de ladrillo running-bond en coordenadas locales de pared.
function dibujarLadrillosLocal(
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

  ctx.fillStyle = PALETA.ladrilloBase;
  ctx.fillRect(x, y, w, h);

  const filas = Math.ceil(h / altoHilada);
  for (let r = 0; r < filas; r++) {
    const ry = y + r * altoHilada;
    const offset = r % 2 === 0 ? 0 : anchoLadrillo / 2;
    for (let cx = x - offset; cx < x + w; cx += anchoLadrillo) {
      const hash = Math.abs(Math.sin(r * 12.9898 + cx * 78.233)) % 1;
      ctx.fillStyle =
        hash > 0.72
          ? PALETA.ladrilloClaro
          : hash < 0.25
            ? PALETA.ladrilloOscuro
            : PALETA.ladrilloBase;
      ctx.fillRect(cx + 0.6, ry + 0.6, anchoLadrillo - 1.1, altoHilada - 1.1);
    }
    ctx.strokeStyle = PALETA.ladrilloMortero;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(x, ry);
    ctx.lineTo(x + w, ry);
    ctx.stroke();
  }
  ctx.restore();
}

// Paño de bloque calado (ladrillo con ventilaciones oscuras).
function dibujarBloqueCaladoLocal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.fillStyle = PALETA.ladrilloBase;
  ctx.fillRect(x, y, w, h);

  const pasoX = 7.5;
  const pasoY = 5.4;
  for (let fila = 0; fila * pasoY + 3.5 < h; fila++) {
    const off = fila % 2 === 0 ? 1.5 : 4.5;
    for (let col = off; col + 4 < w; col += pasoX) {
      ctx.fillStyle = PALETA.ladrilloHueco;
      ctx.fillRect(x + col, y + fila * pasoY + 1.4, 4.0, 3.0);
    }
  }
  ctx.strokeStyle = PALETA.contorno;
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

// Descarga la textura opcional del suelo una vez y permite reintentar tras un fallo.
export function cargarTexturaSuelo(): Promise<boolean> {
  if (texturaSuelo !== null) return Promise.resolve(true);
  if (cargaSuelo !== null) return cargaSuelo;
  cargaSuelo = new Promise<boolean>((resolver) => {
    const imagen = new Image();
    imagen.onload = () => {
      texturaSuelo = imagen;
      resolver(true);
    };
    imagen.onerror = () => {
      cargaSuelo = null;
      resolver(false);
    };
    imagen.src = "/client/assets/sueloTerrazo.png";
  });
  return cargaSuelo;
}

// Dibuja el entorno completo de Casa del Estudiante en estilo Habbo isométrico (sin NPCs).
export function dibujarTexturaSuelo(contexto: CanvasRenderingContext2D): void {
  const w = contexto.canvas.width || ANCHO_LOGICO;
  const h = contexto.canvas.height || ALTO_LOGICO;

  contexto.save();
  contexto.imageSmoothingEnabled = false;
  contexto.scale(w / ANCHO_LOGICO, h / ALTO_LOGICO);

  // 1. Fondo oscuro exterior estilo sala Habbo.
  contexto.fillStyle = PALETA.vacio;
  contexto.fillRect(0, 0, ANCHO_LOGICO, ALTO_LOGICO);

  // 2. Base recortada de la maqueta (corte inferior grueso de concreto).
  dibujarBasePisoYTerrazo(contexto);

  // 3. Pared trasera izquierda: Banesco, ATM, muro de ladrillo, puerta gris y escalera.
  dibujarAlaBanesco(contexto);
  dibujarMuroServicioIzquierdo(contexto);
  dibujarEscaleraIzquierda(contexto);

  // 4. Pared Graciel Café: retorno de póster, bahía izquierda y bahía principal frontal.
  dibujarParedPosterGraciel(contexto);
  dibujarGracielBahiaIzquierda(contexto);
  dibujarGracielBahiaFrontal(contexto);

  // 5. Ala derecha con persiana horizontal de madera y ventanal con rejas.
  dibujarAlaDerechaPersiana(contexto);

  // 6. Columnas cilíndricas de concreto (izquierda junto a Banesco y derecha junto a Graciel).
  dibujarColumnaCilindricaIso(contexto, 0.55, 6.45, 0, ALTURA_MURO, 9.6);
  dibujarColumnaCilindricaIso(contexto, 8.25, -3.95, 0, ALTURA_MURO, 10.2);

  // 7. Losas superiores tipo techo artesonado (casetones brutalistas con lámparas fluorescentes).
  dibujarTechoArtesonado(contexto);

  // 8. Banderines navideños verticales fieles a la captura (alineados bajo el techo).
  dibujarBanderinColgante(contexto, 0.75, 6.9, 64, 30, PALETA.banderinVerde, "arbol");
  dibujarBanderinColgante(contexto, 0.55, 11.7, 62, 28, PALETA.banderinRojo, "muneco");
  dibujarBanderinColgante(contexto, 0.65, 0.65, 58, 34, PALETA.banderinRojo, "arbol");
  dibujarBanderinColgante(contexto, 7.6, 0.25, 56, 30, PALETA.banderinRojo, "estrella");

  // 9. Vitrina de pastelitos frente a Graciel Café.
  dibujarVitrinaPasteles(contexto, 8.6, -0.75);

  // 10. Plantas en macetas de terracota.
  dibujarMaceta(contexto, 0.85, 14.3, 1.0);
  dibujarMaceta(contexto, 1.55, 15.5, 1.05);
  dibujarMaceta(contexto, 2.7, 15.65, 0.82);
  dibujarMaceta(contexto, 0.7, 0.75, 1.0);
  dibujarMaceta(contexto, 2.5, 0.75, 0.85);

  // 11. Rampa central invertida y sin rejas negras (configurable arriba).
  dibujarRampaCentral(contexto);

  // 12. Papeleras metálicas cilíndricas y estación de 3 papeleras de reciclaje.
  dibujarPapeleraMetalica(contexto, 1.45, 6.55);
  dibujarPapeleraMetalica(contexto, 2.25, 14.55);
  dibujarPapeleraMetalica(contexto, 18.2, -2.55);

  dibujarBinReciclaje(contexto, 14.2, 5.4);
  dibujarBinReciclaje(contexto, 15.2, 5.4);
  dibujarBinReciclaje(contexto, 16.2, 5.4);

  // 13. Arco metálico de entrada con letrero luminoso verde (extremo inferior izquierdo).
  dibujarArcoEntrada(contexto);

  contexto.restore();
}

// Dibuja la losa inferior de la maqueta, el terrazo moteado y las franjas crema de la plaza.
function dibujarBasePisoYTerrazo(ctx: CanvasRenderingContext2D): void {
  const vertices = PISO_POLIGONO.map(([u, v]) => iso(u, v, 0));

  // Canto grueso inferior en todos los segmentos frontales visibles.
  for (let i = 0; i < PISO_POLIGONO.length; i++) {
    const a = PISO_POLIGONO[i];
    const b = PISO_POLIGONO[(i + 1) % PISO_POLIGONO.length];
    if (a === undefined || b === undefined) continue;
    const pa = iso(a[0], a[1], 0);
    const pb = iso(b[0], b[1], 0);
    // Solo dibujar grosor en bordes que bajan/miran hacia la cámara (aristas con y alta).
    const esBordeFrontal = (a[0] === b[0] && a[0] >= 15) || (a[1] === b[1] && a[1] >= 13) || (a[0] >= 3.5 && a[1] >= 16);
    if (!esBordeFrontal) continue;

    const caraIzq = pb[1] > pa[1];
    poly(
      ctx,
      [pa, pb, [pb[0], pb[1] + GROSOR_BASE_MAQUETA], [pa[0], pa[1] + GROSOR_BASE_MAQUETA]],
      caraIzq ? PALETA.losaIzq : PALETA.losaDer,
      PALETA.contorno,
      1.1,
    );
  }

  // Superficie superior principal del suelo.
  ctx.save();
  const p0 = vertices[0];
  if (p0 !== undefined) {
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    for (let i = 1; i < vertices.length; i++) {
      const p = vertices[i];
      if (p !== undefined) ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath();
    ctx.fillStyle = PALETA.sueloGris;
    ctx.fill();
    ctx.clip();
  }

  if (texturaSuelo !== null) {
    ctx.globalAlpha = 0.14;
    ctx.drawImage(texturaSuelo, 40, 170, 900, 360);
    ctx.globalAlpha = 1;
  }

  // Franjas crema geométricas características del terrazo UCAB.
  const franja = (u0: number, v0: number, u1: number, v1: number): void => {
    poly(
      ctx,
      [iso(u0, v0, 0), iso(u1, v0, 0), iso(u1, v1, 0), iso(u0, v1, 0)],
      PALETA.sueloFranja,
      null,
      0,
    );
  };

  // Corredor longitudinal paralelo a Banesco.
  franja(0.5, 0.2, 1.9, 16.2);
  // Corredor cruzado bajo la zona de póster Graciel y hacia el frente izquierdo.
  franja(1.9, 1.2, 8.2, 2.5);
  // Banda transversal central hacia la plaza derecha.
  franja(1.9, 5.4, 19.2, 6.7);
  // Banda paralela al costado izquierdo de la rampa hasta la entrada.
  franja(6.2, 2.2, 7.6, 16.2);
  // Banda inferior frente a la franja táctil.
  franja(1.2, 13.6, 10.6, 14.5);
  // Banda derecha frente a las mesas de terraza y reciclaje.
  franja(11.4, 2.0, 12.8, 16.2);
  franja(12.8, 9.8, 19.2, 10.9);
  franja(16.6, -4.4, 18.0, 13.0);

  // Juntas de baldosa en proyección isométrica exacta 2:1.
  ctx.strokeStyle = PALETA.sueloJunta;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  for (let u = 0; u <= 20; u += 1.5) {
    const a = iso(u, -5, 0);
    const b = iso(u, 18, 0);
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
  }
  for (let v = -5; v <= 18; v += 1.5) {
    const a = iso(0, v, 0);
    const b = iso(20, v, 0);
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
  }
  ctx.stroke();

  // Moteado sutil determinista tipo terrazo pixel art.
  ctx.fillStyle = "rgba(42, 38, 32, 0.14)";
  for (let u = 0.25; u < 19.2; u += 0.9) {
    for (let v = -4.2; v < 17.6; v += 0.9) {
      const seed = Math.sin(u * 31.7 + v * 17.3);
      if (seed > 0.2) {
        const pt = iso(u + seed * 0.2, v - seed * 0.15, 0);
        ctx.fillRect(Math.round(pt[0]), Math.round(pt[1]), 1.5, 1.5);
      }
    }
  }

  // Franja táctil pododáctil cerca de la entrada inferior izquierda.
  for (let i = 0; i < 4; i++) {
    const vv = 14.55 + i * 0.26;
    poly(
      ctx,
      [iso(2.6, vv, 0), iso(7.9, vv, 0), iso(7.9, vv + 0.13, 0), iso(2.6, vv + 0.13, 0)],
      i % 2 === 0 ? "#8a857b" : "#dcd7cb",
      null,
      0,
    );
  }

  // Sombras suaves de oclusión junto a las paredes traseras.
  poly(ctx, [iso(0, 0, 0), iso(0.95, 0, 0), iso(0.95, 16.2, 0), iso(0, 16.2, 0)], PALETA.sueloSombra, null, 0);
  poly(ctx, [iso(0, 0, 0), iso(7.8, 0, 0), iso(7.8, 0.95, 0), iso(0, 0.95, 0)], PALETA.sueloSombra, null, 0);
  poly(ctx, [iso(7.8, -4.4, 0), iso(8.8, -4.4, 0), iso(8.8, 0, 0), iso(7.8, 0, 0)], PALETA.sueloSombra, null, 0);
  poly(ctx, [iso(7.8, -4.4, 0), iso(19.2, -4.4, 0), iso(19.2, -3.5, 0), iso(7.8, -3.5, 0)], PALETA.sueloSombra, null, 0);

  ctx.restore();

  // Contorno perimetral oscuro nítido.
  poly(ctx, vertices, "rgba(0,0,0,0)", PALETA.contorno, 1.3);
}

// Fachada de Banesco (cara +u): bloques calados, fascia ••• Banesco, vidriera y cajero ATM.
function dibujarAlaBanesco(ctx: CanvasRenderingContext2D): void {
  enPlanoU(ctx, 0, 0, 6.4, 0, ALTURA_MURO, (w, h) => {
    // 1. Banda superior de bloque calado (ladrillo con ventilaciones).
    dibujarBloqueCaladoLocal(ctx, 0, 0, w, 24);

    // 2. Fascia blanca ••• Banesco.
    ctx.fillStyle = "#ecece8";
    ctx.fillRect(0, 24, w, 17);
    ctx.fillStyle = "#cfcec9";
    ctx.fillRect(0, 38, w, 3);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(0, 24, w, 17);

    // Logo de tres ondas/puntos Banesco.
    ctx.fillStyle = PALETA.banescoCian;
    ctx.beginPath();
    ctx.ellipse(30, 32.5, 3.2, 2.2, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETA.banescoVerde;
    ctx.beginPath();
    ctx.ellipse(37.5, 32.5, 3.6, 2.4, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETA.banescoAzul;
    ctx.beginPath();
    ctx.ellipse(45, 32.5, 3.2, 2.2, -0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#193b5c";
    ctx.font = "bold 11.5px sans-serif";
    ctx.fillText("Banesco", 52, 36.5);

    // 3. Interior cálido y luminoso visible detrás del vidrio.
    const grad = ctx.createLinearGradient(0, 41, 0, h);
    grad.addColorStop(0, "#d4dee2");
    grad.addColorStop(0.5, "#b7c4c9");
    grad.addColorStop(1, "#9aa5ab");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 41, w - 28, h - 41);

    // Barras de luz en techo interior y mostrador.
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillRect(10, 44, 24, 2.5);
    ctx.fillRect(50, 44, 26, 2.5);
    ctx.fillStyle = "#7a858c";
    ctx.fillRect(8, 70, 32, 16);
    ctx.fillStyle = "#596369";
    ctx.fillRect(54, 68, 28, 18);

    // 3 paños acristalados con marco de aluminio y reflejo.
    const panos = [
      { x: 2, pw: 28 },
      { x: 31, pw: 30 },
      { x: 62, pw: 30 },
    ];
    for (const p of panos) {
      ctx.fillStyle = "rgba(182, 214, 228, 0.25)";
      ctx.fillRect(p.x, 41, p.pw, h - 41);
      ctx.fillStyle = "rgba(255, 255, 255, 0.34)";
      ctx.beginPath();
      ctx.moveTo(p.x + 4, 41);
      ctx.lineTo(p.x + 12, 41);
      ctx.lineTo(p.x + 3, h);
      ctx.lineTo(p.x, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = PALETA.metalClaro;
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x + 1, 42, p.pw - 2, h - 43);
      ctx.strokeStyle = PALETA.contorno;
      ctx.lineWidth = 0.85;
      ctx.strokeRect(p.x, 41, p.pw, h - 41);
    }

    // Barra metálica en puertas centrales.
    ctx.fillStyle = "#d9dfe2";
    ctx.fillRect(32, 65, 58, 2.5);
    ctx.fillStyle = PALETA.contorno;
    ctx.fillRect(59, 60, 2, 11);
    ctx.fillRect(63, 60, 2, 11);

    // 4. Nicho derecho de cajero automático (ATM metálico).
    const ax = w - 28;
    ctx.fillStyle = "#8a9196";
    ctx.fillRect(ax, 41, 28, h - 41);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(ax, 41, 28, h - 41);

    // Cuerpo principal del cajero.
    ctx.fillStyle = "#b9c0c4";
    ctx.fillRect(ax + 5, 48, 18, 36);
    ctx.strokeRect(ax + 5, 48, 18, 36);
    // Visor / pantalla celeste.
    ctx.fillStyle = "#3c4348";
    ctx.fillRect(ax + 7, 50, 14, 12);
    ctx.fillStyle = "#62d0ea";
    ctx.fillRect(ax + 8.5, 52, 11, 7.5);
    // Teclado y ranura de efectivo.
    ctx.fillStyle = "#525a60";
    ctx.fillRect(ax + 8, 65, 12, 4);
    ctx.fillStyle = "#2b3033";
    ctx.fillRect(ax + 8, 72, 12, 2.5);
  });
}

// Pared de ladrillo entre Banesco y escalera: puerta gris y nicho de microondas/control.
function dibujarMuroServicioIzquierdo(ctx: CanvasRenderingContext2D): void {
  enPlanoU(ctx, 0, 6.4, 12.2, 0, ALTURA_MURO, (w, h) => {
    dibujarLadrillosLocal(ctx, 0, 0, w, h, 4.5, 9.5);

    // Viga superior de concreto.
    ctx.fillStyle = PALETA.concretoMedio;
    ctx.fillRect(0, 0, w, 14);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(0, 0, w, 14);

    // Nicho con microondas / panel de servicios.
    const mx = 16;
    ctx.fillStyle = "#524d47";
    ctx.fillRect(mx, 44, 24, 18);
    ctx.strokeRect(mx, 44, 24, 18);
    ctx.fillStyle = "#d5d8da";
    ctx.fillRect(mx + 2, 47, 19, 12);
    ctx.fillStyle = "#2b2f33";
    ctx.fillRect(mx + 4, 49, 11, 8);
    ctx.fillStyle = "#9aa0a6";
    ctx.fillRect(mx + 16.5, 49, 3, 8);

    // Puerta metálica gris de servicio.
    const dx = 56;
    ctx.fillStyle = "#7a8085";
    ctx.fillRect(dx, 32, 34, h - 32);
    ctx.fillStyle = "#989ea3";
    ctx.fillRect(dx + 3, 35, 28, h - 35);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(dx, 32, 34, h - 32);
    ctx.strokeRect(dx + 3, 35, 28, h - 35);
    // Ranura superior y picaporte.
    ctx.fillStyle = "#555a5e";
    ctx.fillRect(dx + 8, 41, 18, 4);
    ctx.fillStyle = "#232629";
    ctx.fillRect(dx + 25, 62, 3, 5);
  });
}

// Escalera de ladrillo/terracota en el ala izquierda con barandas negras dobles.
function dibujarEscaleraIzquierda(ctx: CanvasRenderingContext2D): void {
  // Muro de fondo bajo la losa de escalera.
  enPlanoU(ctx, 0, 12.2, 16.2, 0, ALTURA_MURO, (w, h) => {
    dibujarLadrillosLocal(ctx, 0, 0, w, h, 4.5, 9.5);
    ctx.fillStyle = PALETA.concretoMedio;
    ctx.fillRect(0, 0, w, 14);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, w, 14);
  });

  // Escalones descendentes desde (v=11.4, z=72) hacia (v=15.4, z=12) con pared de ladrillo inferior.
  const numPeldaños = 8;
  const u0 = 0.0;
  const du = 1.95;
  const vInicio = 11.4;
  const vPaso = 0.52;
  const zInicio = 72;
  const zPaso = 7.6;

  // Base triangular lateral de ladrillo bajo la escalera.
  poly(
    ctx,
    [
      iso(u0 + du, vInicio, zInicio),
      iso(u0 + du, vInicio + numPeldaños * vPaso, zInicio - numPeldaños * zPaso),
      iso(u0 + du, vInicio + numPeldaños * vPaso, 0),
      iso(u0 + du, vInicio, 0),
    ],
    PALETA.ladrilloOscuro,
    PALETA.contorno,
    1.1,
  );

  for (let i = 0; i < numPeldaños; i++) {
    const vv = vInicio + i * vPaso;
    const zz = zInicio - i * zPaso;
    boxIso(
      ctx,
      u0,
      vv,
      zz - zPaso,
      du,
      vPaso + 0.02,
      zPaso,
      PALETA.ladrilloClaro,
      PALETA.ladrilloBase,
      PALETA.ladrilloOscuro,
      PALETA.contorno,
      0.95,
    );
  }

  // Descanso inferior.
  boxIso(ctx, u0, 15.55, 0, du, 0.65, 11, PALETA.concretoClaro, PALETA.ladrilloBase, PALETA.ladrilloOscuro);

  // Pasamanos metálico negro doble siguiendo la pendiente de la escalera.
  const aTop = iso(u0 + du - 0.12, vInicio, zInicio + 24);
  const bTop = iso(u0 + du - 0.12, vInicio + numPeldaños * vPaso + 0.25, zInicio - numPeldaños * zPaso + 24);
  const aMid = iso(u0 + du - 0.12, vInicio, zInicio + 13);
  const bMid = iso(u0 + du - 0.12, vInicio + numPeldaños * vPaso + 0.25, zInicio - numPeldaños * zPaso + 13);

  ctx.save();
  ctx.strokeStyle = PALETA.contorno;
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(aTop[0], aTop[1]);
  ctx.lineTo(bTop[0], bTop[1]);
  ctx.moveTo(aMid[0], aMid[1]);
  ctx.lineTo(bMid[0], bMid[1]);
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const vv = vInicio + t * (numPeldaños * vPaso + 0.2);
    const zz = zInicio - t * (numPeldaños * zPaso);
    const pSup = iso(u0 + du - 0.12, vv, zz + 24);
    const pInf = iso(u0 + du - 0.12, vv, zz);
    ctx.moveTo(pSup[0], pSup[1]);
    ctx.lineTo(pInf[0], pInf[1]);
  }
  ctx.stroke();

  ctx.strokeStyle = "#3a3f44";
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(aTop[0], aTop[1]);
  ctx.lineTo(bTop[0], bTop[1]);
  ctx.stroke();
  ctx.restore();
}

// Pared lateral de ladrillo con póster enmarcado de "Graciel".
function dibujarParedPosterGraciel(ctx: CanvasRenderingContext2D): void {
  enPlanoV(ctx, 0, 0, 3.2, 0, ALTURA_MURO, (w, h) => {
    dibujarLadrillosLocal(ctx, 0, 0, w, h, 4.5, 9.5);

    ctx.fillStyle = PALETA.concretoMedio;
    ctx.fillRect(0, 0, w, 14);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.05;
    ctx.strokeRect(0, 0, w, 14);

    // Póster luminoso "Graciel" de café.
    const px = 11;
    const py = 26;
    const pw = 38;
    const ph = 46;
    const g = ctx.createLinearGradient(px, py, px, py + ph);
    g.addColorStop(0, "#e65c1c");
    g.addColorStop(0.5, "#d43d1a");
    g.addColorStop(1, "#821d0c");
    ctx.fillStyle = g;
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = "#4d2c19";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(px, py, pw, ph);

    // Taza cálida estilizada.
    ctx.fillStyle = "#f7d488";
    ctx.beginPath();
    ctx.ellipse(px + 19, py + 14, 12, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8a4b1f";
    ctx.beginPath();
    ctx.ellipse(px + 19, py + 14, 9, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff4d9";
    ctx.font = "italic bold 10px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("Graciel", px + 19, py + 34);
    ctx.textAlign = "left";
  });
}

// Bahía izquierda de Graciel Café (cara +v): toldo naranja de menú, barra abierta y pizarra.
function dibujarGracielBahiaIzquierda(ctx: CanvasRenderingContext2D): void {
  enPlanoV(ctx, 0, 3.2, 7.8, 0, ALTURA_MURO, (w, h) => {
    dibujarLadrillosLocal(ctx, 0, 0, w, 24, 4.5, 9.5);

    // Ventanal iluminado de despacho.
    const grad = ctx.createLinearGradient(0, 34, 0, 62);
    grad.addColorStop(0, "#fff0cc");
    grad.addColorStop(1, "#ba9563");
    ctx.fillStyle = grad;
    ctx.fillRect(3, 34, w - 6, 28);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(3, 34, w - 6, 28);

    // Siluetas de cafetera, tazas y estantería.
    ctx.fillStyle = "#4d3524";
    ctx.fillRect(8, 45, 22, 17);
    ctx.fillStyle = "#c9d4d9";
    ctx.fillRect(36, 48, 18, 14);
    ctx.fillStyle = "#2b2f33";
    ctx.fillRect(40, 52, 10, 6);
    ctx.fillStyle = "#e05b2d";
    ctx.fillRect(62, 42, 8, 10);
    ctx.fillStyle = "#f2c138";
    ctx.fillRect(72, 42, 8, 10);

    // Barra metálica de atención.
    ctx.fillStyle = "#d9d6cf";
    ctx.fillRect(0, 60, w, 4);
    ctx.strokeRect(0, 60, w, 4);

    // Mostrador de pizarra oscura con garabatos en tiza.
    ctx.fillStyle = PALETA.pizarra;
    ctx.fillRect(0, 64, w, h - 64);
    ctx.strokeStyle = PALETA.pizarraMarco;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(1.5, 65.5, w - 3, h - 67);
    ctx.fillStyle = "rgba(235, 232, 224, 0.72)";
    ctx.font = "bold 5.5px monospace";
    ctx.fillText("CAFE · COMBOS", 8, 76);
    ctx.fillText("EMPANADAS", 16, 84);

    // Toldo inclinado naranja con menú.
    const gradT = ctx.createLinearGradient(0, 14, 0, 35);
    gradT.addColorStop(0, PALETA.toldoClaro);
    gradT.addColorStop(1, PALETA.toldoOscuro);
    ctx.fillStyle = gradT;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(w, 14);
    ctx.lineTo(w + 4, 34);
    ctx.lineTo(-4, 34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Paneles claros de menú.
    ctx.fillStyle = "#fff1cf";
    ctx.fillRect(10, 18, 14, 11);
    ctx.fillRect(30, 18, 16, 11);
    ctx.fillRect(54, 18, 22, 11);
  });
}

// Bahía frontal principal de Graciel Café (cara +u): letrero "Graciel Café", snacks, nevera y pizarra.
function dibujarGracielBahiaFrontal(ctx: CanvasRenderingContext2D): void {
  enPlanoU(ctx, 7.8, -4.4, 0, 0, ALTURA_MURO, (w, h) => {
    dibujarLadrillosLocal(ctx, 0, 0, w, 24, 4.5, 9.5);

    // Interior cálido iluminado.
    const grad = ctx.createLinearGradient(0, 36, 0, 62);
    grad.addColorStop(0, "#fff2d1");
    grad.addColorStop(1, "#c49e6b");
    ctx.fillStyle = grad;
    ctx.fillRect(2, 36, w - 4, 26);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(2, 36, w - 4, 26);

    // Snacks, frascos y caja registradora.
    const colores = ["#d93f32", "#f5c430", "#3a9e46", "#2378c7", "#e8781d"];
    for (let fila = 0; fila < 2; fila++) {
      for (let col = 0; col < 7; col++) {
        ctx.fillStyle = colores[(fila + col) % colores.length] ?? "#d93f32";
        ctx.fillRect(8 + col * 8, 40 + fila * 7.5, 6, 5.5);
      }
    }
    ctx.fillStyle = "#d9eff7";
    ctx.fillRect(w - 18, 39, 13, 19);
    ctx.strokeRect(w - 18, 39, 13, 19);

    // Repisa metálica.
    ctx.fillStyle = "#dcd9d2";
    ctx.fillRect(0, 60, w, 4);
    ctx.strokeRect(0, 60, w, 4);

    // Mostrador de pizarra oscura con tipografía tipo tiza.
    ctx.fillStyle = PALETA.pizarra;
    ctx.fillRect(0, 64, w, h - 64);
    ctx.strokeStyle = PALETA.pizarraMarco;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(1.5, 65.5, w - 3, h - 67);
    ctx.fillStyle = "rgba(240, 236, 224, 0.78)";
    ctx.font = "bold 6.5px monospace";
    ctx.fillText("PASTICHO", 10, 75);
    ctx.fillText("ALMUERZOS · CAFÉ", 10, 84);

    // Toldo naranja brillante "Graciel Café".
    const gradT = ctx.createLinearGradient(0, 14, 0, 36);
    gradT.addColorStop(0, PALETA.toldoClaro);
    gradT.addColorStop(0.6, PALETA.toldoMedio);
    gradT.addColorStop(1, PALETA.toldoOscuro);
    ctx.fillStyle = gradT;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(w, 14);
    ctx.lineTo(w + 3, 35);
    ctx.lineTo(-4, 35);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.fillStyle = "rgba(70, 26, 4, 0.55)";
    ctx.font = "italic bold 11px Georgia, serif";
    ctx.fillText("Graciel Café", 11, 28);
    ctx.fillStyle = "#fff6e0";
    ctx.fillText("Graciel Café", 10, 27);
  });
}

// Ala derecha cerrada con persiana horizontal de madera (lama cálida) y ventanal oscuro con rejas.
function dibujarAlaDerechaPersiana(ctx: CanvasRenderingContext2D): void {
  enPlanoV(ctx, -4.4, 7.8, 17.8, 0, ALTURA_MURO, (w, h) => {
    dibujarLadrillosLocal(ctx, 0, 0, w, h, 4.6, 10);

    // Viga superior de concreto.
    ctx.fillStyle = PALETA.concretoMedio;
    ctx.fillRect(0, 0, w, 14);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(0, 0, w, 14);

    // Nicho oscuro interior.
    const sx = 24;
    const sw = w - 42;
    ctx.fillStyle = "#202428";
    ctx.fillRect(sx, 20, sw, h - 20);
    ctx.strokeRect(sx, 20, sw, h - 20);

    // Persiana enrollada de listones de madera cálida arriba.
    for (let ly = 20; ly < 46; ly += 4) {
      ctx.fillStyle = (ly / 4) % 2 === 0 ? PALETA.maderaPersiana : PALETA.maderaPersianaOsc;
      ctx.fillRect(sx, ly, sw, 4);
      ctx.strokeStyle = "rgba(21, 24, 28, 0.5)";
      ctx.lineWidth = 0.6;
      ctx.strokeRect(sx, ly, sw, 4);
    }

    // Rejilla / barrotes horizontales sobre ventana oscura intermedia.
    ctx.strokeStyle = "#4f555a";
    ctx.lineWidth = 1.2;
    for (let by = 52; by < 72; by += 5) {
      ctx.beginPath();
      ctx.moveTo(sx, by);
      ctx.lineTo(sx + sw, by);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(sx + sw / 2, 46);
    ctx.lineTo(sx + sw / 2, 74);
    ctx.stroke();

    // Panel inferior oscuro de cierre.
    ctx.fillStyle = "#16191c";
    ctx.fillRect(sx, 74, sw, h - 74);
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(sx, 74, sw, h - 74);
  });
}

// Dibuja la cubierta de concreto brutalista con casetones hundidos y lámparas fluorescentes.
function dibujarTechoArtesonado(ctx: CanvasRenderingContext2D): void {
  const zTope = ALTURA_MURO + ALTURA_LOSA_TECHO;

  // Volumen lateral y superior de ambas losas en L (sin costuras en el encuentro).
  boxIso(
    ctx,
    -3.4,
    0.4,
    ALTURA_MURO,
    3.8,
    15.8,
    ALTURA_LOSA_TECHO,
    PALETA.concretoClaro,
    PALETA.concretoMedio,
    PALETA.concretoOscuro,
    PALETA.contorno,
    1.2,
  );
  boxIso(
    ctx,
    -3.4,
    -4.8,
    ALTURA_MURO,
    21.6,
    5.2,
    ALTURA_LOSA_TECHO,
    PALETA.concretoClaro,
    PALETA.concretoMedio,
    PALETA.concretoOscuro,
    PALETA.contorno,
    1.2,
  );

  // Dibuja un casetón hundido individual con sus dos paredes interiores visibles y lámpara opcional.
  const caseton = (u: number, v: number, du: number, dv: number, conLuz: boolean): void => {
    const zFondo = zTope - 5;
    const t00 = iso(u, v, zTope);
    const t10 = iso(u + du, v, zTope);
    const t11 = iso(u + du, v + dv, zTope);
    const t01 = iso(u, v + dv, zTope);
    const b00 = iso(u, v, zFondo);
    const b10 = iso(u + du, v, zFondo);
    const b01 = iso(u, v + dv, zFondo);

    // Fondo hundido.
    poly(
      ctx,
      [t00, t10, t11, t01],
      conLuz ? "#e6f2fa" : PALETA.casetonFondo,
      PALETA.contorno,
      0.85,
    );

    // Caras interiores sombreadas (profundidad brutalista real).
    poly(ctx, [t00, t10, b10, b00], PALETA.casetonSombra1, null, 0);
    poly(ctx, [t00, t01, b01, b00], PALETA.casetonSombra2, null, 0);

    // Rejilla luminosa fluorescente si corresponde.
    if (conLuz) {
      ctx.save();
      ctx.strokeStyle = "#8ea3b0";
      ctx.lineWidth = 0.7;
      for (let i = 1; i <= 2; i++) {
        const uu = u + (du * i) / 3;
        const a = iso(uu, v + 0.12, zTope - 1.5);
        const b = iso(uu, v + dv - 0.12, zTope - 1.5);
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Reborde perimetral nítido.
    poly(ctx, [t00, t10, t11, t01], "rgba(0,0,0,0)", PALETA.contorno, 0.9);
  };

  // Casetones del ala izquierda (2 columnas × 9 filas).
  for (let fila = 0; fila < 9; fila++) {
    const vv = 0.8 + fila * 1.66;
    for (let col = 0; col < 2; col++) {
      const uu = -2.9 + col * 1.5;
      const luz = (fila === 1 && col === 1) || (fila === 5 && col === 0) || (fila === 7 && col === 1);
      caseton(uu, vv, 1.16, 1.25, luz);
    }
  }

  // Casetones del ala derecha (11 columnas × 3 filas).
  for (let col = 0; col < 11; col++) {
    const uu = -2.8 + col * 1.84;
    for (let fila = 0; fila < 3; fila++) {
      const vv = -4.35 + fila * 1.48;
      const luz = (col === 2 && fila === 1) || (col === 6 && fila === 0) || (col === 9 && fila === 2);
      caseton(uu, vv, 1.38, 1.12, luz);
    }
  }
}

// Columna cilíndrica de concreto con sombreado vertical pixel art y contorno limpio.
function dibujarColumnaCilindricaIso(
  ctx: CanvasRenderingContext2D,
  u: number,
  v: number,
  z0: number,
  z1: number,
  radio: number,
): void {
  const [cx, cyBase] = iso(u, v, z0);
  const [, cyTop] = iso(u, v, z1);

  ctx.save();
  // Sombra suave en el suelo.
  ctx.fillStyle = PALETA.sueloSombra;
  ctx.beginPath();
  ctx.ellipse(cx - 2, cyBase + 1, radio * 1.35, radio * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createLinearGradient(cx - radio, 0, cx + radio, 0);
  grad.addColorStop(0, "#8f8c84");
  grad.addColorStop(0.28, "#d4d0c7");
  grad.addColorStop(0.65, "#aba79e");
  grad.addColorStop(1, "#726f68");

  ctx.fillStyle = grad;
  ctx.strokeStyle = PALETA.contorno;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.rect(cx - radio, cyTop, radio * 2, cyBase - cyTop);
  ctx.fill();
  ctx.stroke();

  // Base curva cilíndrica.
  ctx.beginPath();
  ctx.ellipse(cx, cyBase, radio, radio * 0.45, 0, 0, Math.PI);
  ctx.fillStyle = "#9d9a91";
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

// Rampa central con brocales de ladrillo terracota.
// Por defecto está invertida (alta hacia vMax / entrada inferior izquierda) y sin rejas negras.
function dibujarRampaCentral(ctx: CanvasRenderingContext2D): void {
  const u0 = 8.8;
  const u1 = 10.6;
  const vMin = 4.8;
  const vMax = 12.8;
  const anchoBroc = 0.24;
  const zAlto = 26;
  const zBajo = 0;

  const zEn = (v: number): number => {
    const t = (v - vMin) / (vMax - vMin);
    return RAMPA_INVERTIDA ? zBajo + (zAlto - zBajo) * t : zAlto - (zAlto - zBajo) * t;
  };

  // Sombra proyectada por la rampa hacia el costado derecho (+u).
  poly(
    ctx,
    [iso(u1, vMin, 0), iso(u1 + 0.55, vMin, 0), iso(u1 + 0.55, vMax + 0.4, 0), iso(u1, vMax + 0.4, 0)],
    PALETA.sueloSombra,
    null,
    0,
  );

  // Brocal trasero/izquierdo (tope y cara interna visible).
  const z0Back = zEn(vMin);
  const z1Back = zEn(vMax);
  poly(
    ctx,
    [
      iso(u0 + anchoBroc, vMin, z0Back + 5),
      iso(u0 + anchoBroc, vMax, z1Back + 5),
      iso(u0 + anchoBroc, vMax, z1Back),
      iso(u0 + anchoBroc, vMin, z0Back),
    ],
    PALETA.ladrilloOscuro,
    PALETA.contorno,
    1.0,
  );
  poly(
    ctx,
    [
      iso(u0, vMin, z0Back + 5),
      iso(u0 + anchoBroc, vMin, z0Back + 5),
      iso(u0 + anchoBroc, vMax, z1Back + 5),
      iso(u0, vMax, z1Back + 5),
    ],
    PALETA.ladrilloClaro,
    PALETA.contorno,
    1.0,
  );

  // Superficie inclinada de concreto claro.
  const grad = ctx.createLinearGradient(...iso(u0, vMin, z0Back), ...iso(u1, vMax, z1Back));
  grad.addColorStop(0, "#bbb6ab");
  grad.addColorStop(1, "#d5d0c4");
  poly(
    ctx,
    [
      iso(u0 + anchoBroc, vMin, z0Back),
      iso(u1 - anchoBroc, vMin, z0Back),
      iso(u1 - anchoBroc, vMax, z1Back),
      iso(u0 + anchoBroc, vMax, z1Back),
    ],
    grad,
    PALETA.contorno,
    1.1,
  );

  // Líneas de junta sobre el plano inclinado.
  ctx.save();
  ctx.strokeStyle = "rgba(40, 36, 30, 0.25)";
  ctx.lineWidth = 0.85;
  for (let i = 1; i < 6; i++) {
    const vv = vMin + ((vMax - vMin) * i) / 6;
    const zz = zEn(vv);
    const a = iso(u0 + anchoBroc, vv, zz);
    const b = iso(u1 - anchoBroc, vv, zz);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  ctx.restore();

  // Brocal frontal/derecho de ladrillo terracota.
  poly(
    ctx,
    [
      iso(u1, vMin, z0Back + 5),
      iso(u1, vMax, z1Back + 5),
      iso(u1, vMax, 0),
      iso(u1, vMin, 0),
    ],
    PALETA.ladrilloBase,
    PALETA.contorno,
    1.15,
  );

  // Textura sutil de hiladas de ladrillo en el lateral de la rampa.
  ctx.save();
  ctx.strokeStyle = PALETA.ladrilloMortero;
  ctx.lineWidth = 0.7;
  for (let k = 1; k <= 3; k++) {
    const ratio = k / 4;
    const a = iso(u1, vMin, (z0Back + 5) * ratio);
    const b = iso(u1, vMax, (z1Back + 5) * ratio);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  ctx.restore();

  // Tope plano del brocal derecho.
  poly(
    ctx,
    [
      iso(u1 - anchoBroc, vMin, z0Back + 5),
      iso(u1, vMin, z0Back + 5),
      iso(u1, vMax, z1Back + 5),
      iso(u1 - anchoBroc, vMax, z1Back + 5),
    ],
    PALETA.ladrilloClaro,
    PALETA.contorno,
    1.0,
  );

  // Cierre vertical de ladrillo en el extremo elevado (para anclar la maqueta con solidez).
  if (RAMPA_INVERTIDA) {
    poly(
      ctx,
      [iso(u0, vMax, zAlto + 5), iso(u1, vMax, zAlto + 5), iso(u1, vMax, 0), iso(u0, vMax, 0)],
      PALETA.ladrilloOscuro,
      PALETA.contorno,
      1.1,
    );
    poly(
      ctx,
      [
        iso(u0 + anchoBroc, vMax, zAlto),
        iso(u1 - anchoBroc, vMax, zAlto),
        iso(u1 - anchoBroc, vMax + 0.55, zAlto),
        iso(u0 + anchoBroc, vMax + 0.55, zAlto),
      ],
      "#cfc9bc",
      PALETA.contorno,
      1.0,
    );
    poly(
      ctx,
      [
        iso(u0, vMax + 0.55, zAlto),
        iso(u1, vMax + 0.55, zAlto),
        iso(u1, vMax + 0.55, 0),
        iso(u0, vMax + 0.55, 0),
      ],
      PALETA.ladrilloBase,
      PALETA.contorno,
      1.0,
    );
    // Lateral derecho del descanso.
    poly(
      ctx,
      [iso(u1, vMax, zAlto), iso(u1, vMax + 0.55, zAlto), iso(u1, vMax + 0.55, 0), iso(u1, vMax, 0)],
      PALETA.ladrilloOscuro,
      PALETA.contorno,
      1.0,
    );
  }

  // Rejas negras opcionales (desactivadas por defecto).
  if (RAMPA_CON_REJAS) {
    const trazarBaranda = (uBar: number): void => {
      const pA1 = iso(uBar, vMin, z0Back + 24);
      const pB1 = iso(uBar, vMax, z1Back + 24);
      const pA2 = iso(uBar, vMin, z0Back + 13);
      const pB2 = iso(uBar, vMax, z1Back + 13);
      ctx.save();
      ctx.strokeStyle = PALETA.contorno;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(pA1[0], pA1[1]);
      ctx.lineTo(pB1[0], pB1[1]);
      ctx.moveTo(pA2[0], pA2[1]);
      ctx.lineTo(pB2[0], pB2[1]);
      for (let i = 0; i <= 4; i++) {
        const vv = vMin + ((vMax - vMin) * i) / 4;
        const zz = zEn(vv);
        const s = iso(uBar, vv, zz + 24);
        const b = iso(uBar, vv, zz + 5);
        ctx.moveTo(s[0], s[1]);
        ctx.lineTo(b[0], b[1]);
      }
      ctx.stroke();
      ctx.restore();
    };
    trazarBaranda(u0 + anchoBroc / 2);
    trazarBaranda(u1 - anchoBroc / 2);
  }
}

// Vitrina de madera y cristal con bandejas de pastelitos dorados.
function dibujarVitrinaPasteles(ctx: CanvasRenderingContext2D, u: number, v: number): void {
  const du = 0.85;
  const dv = 2.1;
  // Base de madera.
  boxIso(ctx, u, v, 0, du, dv, 8, "#8c572f", "#744522", "#5a3418");
  // Cabina de cristal.
  boxIso(
    ctx,
    u + 0.04,
    v + 0.04,
    8,
    du - 0.08,
    dv - 0.08,
    22,
    "rgba(220, 240, 248, 0.72)",
    "rgba(182, 218, 232, 0.52)",
    "rgba(195, 228, 242, 0.62)",
    "#5c371c",
    1.5,
  );
  // 2 bandejas con pastelitos.
  for (const zz of [14, 21]) {
    poly(
      ctx,
      [
        iso(u + 0.1, v + 0.12, zz),
        iso(u + du - 0.1, v + 0.12, zz),
        iso(u + du - 0.1, v + dv - 0.12, zz),
        iso(u + 0.1, v + dv - 0.12, zz),
      ],
      "rgba(255, 255, 255, 0.65)",
      "#6e513a",
      0.8,
    );
    for (let i = 0; i < 3; i++) {
      const pv = v + 0.35 + i * 0.56;
      const p = iso(u + 0.45, pv, zz + 2);
      ctx.fillStyle = "#dc9c3c";
      ctx.strokeStyle = "#4d2f0e";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.ellipse(p[0], p[1], 3.8, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}

// Maceta de terracota con planta verde frondosa estilo Habbo.
function dibujarMaceta(ctx: CanvasRenderingContext2D, u: number, v: number, escala = 1): void {
  const [x, y] = iso(u, v, 0);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(escala, escala);

  ctx.fillStyle = PALETA.sueloSombra;
  ctx.beginPath();
  ctx.ellipse(0, 1, 9, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cuerpo de la maceta.
  poly(
    ctx,
    [[-6, -12], [6, -12], [4.5, 0], [-4.5, 0]],
    PALETA.maceta,
    PALETA.contorno,
    1.1,
  );
  poly(
    ctx,
    [[0, -12], [6, -12], [4.5, 0], [0, 0]],
    PALETA.macetaOsc,
    null,
    0,
  );
  ctx.fillStyle = "#c46d45";
  ctx.strokeStyle = PALETA.contorno;
  ctx.lineWidth = 1;
  ctx.fillRect(-7, -14.5, 14, 3);
  ctx.strokeRect(-7, -14.5, 14, 3);

  // Hojas estilizadas.
  const dibujarHoja = (dx: number, dy: number, col: string): void => {
    ctx.fillStyle = col;
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.quadraticCurveTo(dx * 0.6, dy - 16, dx, dy - 13);
    ctx.quadraticCurveTo(dx * 0.5, -13, 0, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  dibujarHoja(-11, -7, PALETA.hojaOscura);
  dibujarHoja(11, -6, PALETA.hojaOscura);
  dibujarHoja(-7, -14, PALETA.hojaMedia);
  dibujarHoja(8, -13, PALETA.hojaMedia);
  dibujarHoja(-2, -16, PALETA.hojaClara);
  dibujarHoja(3, -15, PALETA.hojaClara);

  ctx.restore();
}

// Papelera cilíndrica gris metálica con boca oscura.
function dibujarPapeleraMetalica(ctx: CanvasRenderingContext2D, u: number, v: number): void {
  const [x, y] = iso(u, v, 0);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  ctx.fillStyle = PALETA.sueloSombra;
  ctx.beginPath();
  ctx.ellipse(-2, 1, 9, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createLinearGradient(-7, 0, 7, 0);
  grad.addColorStop(0, PALETA.metalOscuro);
  grad.addColorStop(0.35, PALETA.metalClaro);
  grad.addColorStop(0.75, PALETA.metalMedio);
  grad.addColorStop(1, "#3f4549");

  ctx.fillStyle = grad;
  ctx.strokeStyle = PALETA.contorno;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-7, -21);
  ctx.lineTo(7, -21);
  ctx.lineTo(6, 0);
  ctx.quadraticCurveTo(0, 3.5, -6, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#363b40";
  ctx.beginPath();
  ctx.ellipse(0, -21, 7, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#14171a";
  ctx.beginPath();
  ctx.ellipse(0, -20.6, 5, 2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// Estación de reciclaje verde/celeste (aparece en trío a la derecha).
function dibujarBinReciclaje(ctx: CanvasRenderingContext2D, u: number, v: number): void {
  boxIso(
    ctx,
    u,
    v,
    0,
    0.72,
    0.92,
    24,
    PALETA.reciclajeCuerpo,
    PALETA.reciclajeCuerpo,
    PALETA.reciclajeCuerpoOsc,
  );
  // Tapa superior curva verde.
  boxIso(
    ctx,
    u - 0.03,
    v - 0.03,
    24,
    0.78,
    0.98,
    9,
    "#63c765",
    PALETA.reciclajeVerde,
    PALETA.reciclajeVerdeOsc,
  );
  // Boca oscura en el frente izquierdo (+v).
  const a = iso(u + 0.14, v + 0.96, 29.5);
  const b = iso(u + 0.58, v + 0.96, 29.5);
  ctx.save();
  ctx.strokeStyle = "#161a1d";
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
  // Etiqueta verde frontal.
  const c = iso(u + 0.22, v + 0.93, 14);
  const d = iso(u + 0.5, v + 0.93, 14);
  ctx.strokeStyle = "#2c7a30";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(c[0], c[1]);
  ctx.lineTo(d[0], d[1]);
  ctx.stroke();
  ctx.restore();
}

// Banderines colgantes festivos (rojo/verde).
function dibujarBanderinColgante(
  ctx: CanvasRenderingContext2D,
  u: number,
  v: number,
  zTop: number,
  alto: number,
  color: string,
  icono: "arbol" | "muneco" | "estrella",
): void {
  const [x, y] = iso(u, v, zTop);
  ctx.save();
  ctx.strokeStyle = "rgba(40, 36, 30, 0.55)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x, y - 24);
  ctx.lineTo(x, y);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.strokeStyle = PALETA.contorno;
  ctx.lineWidth = 1;
  ctx.fillRect(x - 6, y, 12, alto);
  ctx.strokeRect(x - 6, y, 12, alto);

  if (icono === "arbol") {
    ctx.fillStyle = "#3ca84c";
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.lineTo(x + 4, y + 21);
    ctx.lineTo(x - 4, y + 21);
    ctx.closePath();
    ctx.fill();
  } else if (icono === "muneco") {
    ctx.fillStyle = "#f2eee6";
    ctx.beginPath();
    ctx.arc(x, y + 12, 2.5, 0, Math.PI * 2);
    ctx.arc(x, y + 18, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "#f5d04a";
    ctx.fillRect(x - 2, y + 12, 4, 4);
  }
  ctx.restore();
}

// Arco metálico con letrero superior verde iluminado en la entrada inferior izquierda.
function dibujarArcoEntrada(ctx: CanvasRenderingContext2D): void {
  const v = 17.5;
  const uIzq = 4.0;
  const uDer = 6.2;

  boxIso(ctx, uIzq, v, 0, 0.28, 0.28, 42, "#d2d7da", "#b0b6ba", "#7c8388");
  boxIso(ctx, uDer - 0.28, v, 0, 0.28, 0.28, 42, "#d2d7da", "#b0b6ba", "#7c8388");
  boxIso(ctx, uIzq, v - 0.04, 38, uDer - uIzq, 0.36, 9, "#d9dfe2", "#9ba3a8", "#70777c");

  enPlanoV(ctx, v + 0.33, uIzq + 0.14, uDer - 0.14, 39.5, 45.5, (w, h) => {
    ctx.fillStyle = PALETA.verdeArcoOsc;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = PALETA.verdeArco;
    ctx.fillRect(1.5, 1.2, w - 3, h - 2.4);
    ctx.fillStyle = "#eaffeb";
    ctx.fillRect(w * 0.28, h * 0.42, w * 0.44, 1.6);
  });
}

// Permite mantener el mobiliario dibujado de respaldo mientras se descarga el atlas.
export function recursosGraficosListos(): boolean {
  return mobiliario !== null;
}

export function cargarRecursosGraficos(): Promise<boolean> {
  if (mobiliario !== null) return Promise.resolve(true);
  if (cargaPendiente !== null) return cargaPendiente;
  cargaPendiente = new Promise<boolean>((resolver) => {
    const imagen = new Image();
    imagen.onload = () => {
      mobiliario = imagen;
      cacheContorno.clear();
      resolver(true);
    };
    imagen.onerror = () => {
      cargaPendiente = null;
      resolver(false);
    };
    imagen.src = "/client/assets/mobiliario.png";
  });
  return cargaPendiente;
}

// Recortes del atlas y desplazamientos respecto al punto de apoyo en el suelo.
const piezas = {
  mesa: [524, 144, 82, 68, -41, -51],
  planta: [630, 219, 35, 42, -21, -34],
  escritorio: [196, 144, 80, 69, -40, -50],
  silla: [156, 219, 32, 54, -16, -45],
  sofa: [1696, 0, 96, 75, -48, -54],
  estante: [608, 0, 40, 93, -20, -82],
  asiento: [1083, 219, 28, 29, -14, -22],
} as const;

export interface MuebleSala {
  readonly pieza: keyof typeof piezas;
  readonly x: number;
  readonly y: number;
}

export interface ZonaInteractiva {
  readonly id: string;
  readonly etiqueta: string;
  readonly tipo: "cafeteria" | "escalera" | "rampa" | "banco" | "mesa";
  readonly x: number;
  readonly y: number;
  readonly ancho: number;
  readonly alto: number;
}

export function interaccionesDeSala(salaId: IdSala): readonly ZonaInteractiva[] {
  if (salaId === "casaEstudiante") {
    return [
      { id: "banesco", etiqueta: "Agencia Banesco", tipo: "banco", x: 310, y: 100, ancho: 130, alto: 145 },
      { id: "escaleraIzq", etiqueta: "Escalera lateral", tipo: "escalera", x: 105, y: 205, ancho: 115, alto: 140 },
      { id: "vitrinaGraciel", etiqueta: "Vitrina de Graciel Café", tipo: "cafeteria", x: 565, y: 195, ancho: 56, alto: 54 },
      { id: "gracielCafe", etiqueta: "Graciel Café", tipo: "cafeteria", x: 490, y: 120, ancho: 185, alto: 155 },
      { id: "rampaCentral", etiqueta: "Rampa central", tipo: "rampa", x: 350, y: 315, ancho: 185, alto: 150 },
      { id: "entrada", etiqueta: "Acceso principal", tipo: "mesa", x: 170, y: 380, ancho: 65, alto: 70 },
    ];
  }
  return [];
}

// Helper interno para mapear mesas picnic usando coordenadas (u, v) exactas sobre el suelo.
function mesaEnGrid(u: number, v: number): MuebleSala {
  const [x, y] = iso(u, v, 0);
  return { pieza: "mesa", x: Math.round(x), y: Math.round(y) };
}

// Las 10 mesas picnic distribuidas exactamente como en la captura (pasillos limpios y sin solapar la rampa).
export function mueblesDeSala(salaId: IdSala): readonly MuebleSala[] {
  if (salaId === "casaEstudiante")
    return [
      // Sector izquierdo y frente a Banesco / póster Graciel
      mesaEnGrid(2.8, 4.2),
      mesaEnGrid(6.2, 2.8),
      mesaEnGrid(2.6, 8.4),
      mesaEnGrid(5.6, 8.4),
      mesaEnGrid(4.3, 12.6),
      mesaEnGrid(7.0, 12.4),

      // Sector central-derecho (derecha de la rampa)
      mesaEnGrid(13.6, 9.0),
      mesaEnGrid(16.6, 10.6),

      // Terraza derecha (tras las papeleras de reciclaje y frente a la persiana)
      mesaEnGrid(16.8, 2.6),
      mesaEnGrid(16.6, -1.2),
    ];

  return [];
}

// Mesa tipo picnic isométrica estilo Habbo (madera miel y patas metálicas amarillas en A).
function dibujarMesaPicnicHabbo(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  // Convierte desplazamiento local (du hacia SE, dv hacia SW, dz arriba) respecto al centro (x, y).
  const pt = (du: number, dv: number, dz = 0): Punto2D => [
    x + (du - dv) * ISO_SX,
    y + (du + dv) * ISO_SY - dz,
  ];

  const tablon = (
    u0: number,
    v0: number,
    du: number,
    dv: number,
    zTop: number,
    grosor: number,
    cTop: string,
    cIzq: string,
    cDer: string,
  ): void => {
    const z0 = zTop - grosor;
    poly(ctx, [pt(u0, v0 + dv, zTop), pt(u0 + du, v0 + dv, zTop), pt(u0 + du, v0 + dv, z0), pt(u0, v0 + dv, z0)], cIzq, PALETA.contorno, 0.9);
    poly(ctx, [pt(u0 + du, v0 + dv, zTop), pt(u0 + du, v0, zTop), pt(u0 + du, v0, z0), pt(u0 + du, v0 + dv, z0)], cDer, PALETA.contorno, 0.9);
    poly(ctx, [pt(u0, v0, zTop), pt(u0 + du, v0, zTop), pt(u0 + du, v0 + dv, zTop), pt(u0, v0 + dv, zTop)], cTop, PALETA.contorno, 0.95);
  };

  const dibujarPataA = (vp: number): void => {
    const pieTras = pt(-0.72, vp, 0);
    const pieDel = pt(0.72, vp, 0);
    const topTras = pt(-0.34, vp, 15);
    const topDel = pt(0.34, vp, 15);
    const travIzq = pt(-0.62, vp, 7.5);
    const travDer = pt(0.62, vp, 7.5);

    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = PALETA.contorno;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(pieTras[0], pieTras[1]);
    ctx.lineTo(topTras[0], topTras[1]);
    ctx.moveTo(pieDel[0], pieDel[1]);
    ctx.lineTo(topDel[0], topDel[1]);
    ctx.moveTo(travIzq[0], travIzq[1]);
    ctx.lineTo(travDer[0], travDer[1]);
    ctx.stroke();

    ctx.strokeStyle = PALETA.amarillo;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(pieTras[0], pieTras[1]);
    ctx.lineTo(topTras[0], topTras[1]);
    ctx.moveTo(pieDel[0], pieDel[1]);
    ctx.lineTo(topDel[0], topDel[1]);
    ctx.moveTo(travIzq[0], travIzq[1]);
    ctx.lineTo(travDer[0], travDer[1]);
    ctx.stroke();

    ctx.strokeStyle = PALETA.amarilloSombra;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(travIzq[0], travIzq[1] + 0.8);
    ctx.lineTo(travDer[0], travDer[1] + 0.8);
    ctx.stroke();
    ctx.restore();
  };

  ctx.save();

  // Sombra suave bajo la mesa en el terrazo.
  poly(
    ctx,
    [pt(-0.9, -1.35, 0), pt(0.9, -1.35, 0), pt(0.9, 1.35, 0), pt(-0.9, 1.35, 0)],
    PALETA.sueloSombra,
    null,
    0,
  );

  // Soportes amarillos traseros.
  dibujarPataA(-0.88);
  // Banco trasero (-u).
  tablon(-0.9, -1.25, 0.36, 2.5, 9.2, 2.8, PALETA.maderaBanco, PALETA.maderaCanto, "#683e1b");
  // Tablero superior.
  tablon(-0.38, -1.32, 0.76, 2.64, 16.5, 3.2, PALETA.maderaMesa, PALETA.maderaBanco, PALETA.maderaCanto);

  // Ranuras longitudinales de las tablas del tablero.
  ctx.strokeStyle = "rgba(70, 40, 16, 0.45)";
  ctx.lineWidth = 0.75;
  for (const offset of [-0.12, 0.14]) {
    const a = pt(offset, -1.26, 16.6);
    const b = pt(offset, 1.26, 16.6);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }

  // Soportes amarillos delanteros.
  dibujarPataA(0.88);
  // Banco delantero (+u).
  tablon(0.54, -1.25, 0.36, 2.5, 9.2, 2.8, PALETA.maderaBanco, PALETA.maderaCanto, "#683e1b");

  ctx.restore();
}

// Genera una copia del sprite con contorno oscuro estilo Habbo.
function obtenerSpriteConContorno(pieza: keyof typeof piezas): HTMLCanvasElement | null {
  if (mobiliario === null || typeof document === "undefined") return null;
  const enCache = cacheContorno.get(pieza);
  if (enCache !== undefined) return enCache;

  const [origenX, origenY, ancho, alto] = piezas[pieza];
  const lienzo = document.createElement("canvas");
  lienzo.width = ancho + 2;
  lienzo.height = alto + 2;
  const ctx = lienzo.getContext("2d");
  if (ctx === null) return null;

  ctx.imageSmoothingEnabled = false;

  const mascara = document.createElement("canvas");
  mascara.width = ancho;
  mascara.height = alto;
  const ctxMascara = mascara.getContext("2d");
  if (ctxMascara === null) return null;
  ctxMascara.imageSmoothingEnabled = false;
  ctxMascara.drawImage(mobiliario, origenX, origenY, ancho, alto, 0, 0, ancho, alto);
  ctxMascara.globalCompositeOperation = "source-in";
  ctxMascara.fillStyle = PALETA.contorno;
  ctxMascara.fillRect(0, 0, ancho, alto);

  ctx.drawImage(mascara, 0, 1);
  ctx.drawImage(mascara, 2, 1);
  ctx.drawImage(mascara, 1, 0);
  ctx.drawImage(mascara, 1, 2);

  ctx.drawImage(mobiliario, origenX, origenY, ancho, alto, 1, 1, ancho, alto);
  cacheContorno.set(pieza, lienzo);
  return lienzo;
}

// Dibuja una pieza en su punto de apoyo.
export function dibujarMobiliario(
  contexto: CanvasRenderingContext2D,
  pieza: keyof typeof piezas,
  x: number,
  y: number,
): void {
  const px = Math.round(x);
  const py = Math.round(y);

  if (pieza === "mesa") {
    dibujarMesaPicnicHabbo(contexto, px, py);
    return;
  }

  const [, , ancho, , ajusteX, ajusteY] = piezas[pieza];
  contexto.save();
  contexto.fillStyle = PALETA.sueloSombra;
  contexto.beginPath();
  contexto.ellipse(px, py - 2, Math.max(10, ancho * 0.36), Math.max(5, ancho * 0.14), 0, 0, Math.PI * 2);
  contexto.fill();
  contexto.restore();

  if (mobiliario === null) return;

  contexto.save();
  contexto.imageSmoothingEnabled = false;
  const sprite = obtenerSpriteConContorno(pieza);
  if (sprite !== null) {
    contexto.drawImage(sprite, px + ajusteX - 1, py + ajusteY - 1);
  } else {
    const [origenX, origenY, w, h] = piezas[pieza];
    contexto.drawImage(mobiliario, origenX, origenY, w, h, px + ajusteX, py + ajusteY, w, h);
  }
  contexto.restore();
}

// Helper mantenido por compatibilidad con el resto del cliente.
export function dibujarAvatarCampus(
  contexto: CanvasRenderingContext2D,
  x: number,
  y: number,
  nombre: string,
  colorCamisa: string,
  tieneReto = false,
): void {
  const px = Math.round(x);
  const py = Math.round(y);
  contexto.save();

  contexto.fillStyle = "rgba(12, 16, 20, 0.35)";
  contexto.beginPath();
  contexto.ellipse(px, py + 1, 9, 4, 0, 0, Math.PI * 2);
  contexto.fill();

  contexto.fillStyle = "#363c44";
  contexto.fillRect(px - 4, py - 10, 3.5, 10);
  contexto.fillRect(px + 1, py - 10, 3.5, 10);

  contexto.fillStyle = colorCamisa;
  contexto.strokeStyle = PALETA.contorno;
  contexto.lineWidth = 1.2;
  trazarRectRedondeado(contexto, px - 7, py - 21, 14, 12, 3);
  contexto.fill();
  contexto.stroke();

  contexto.fillStyle = "#f2c69d";
  contexto.beginPath();
  contexto.arc(px, py - 26, 6.5, 0, Math.PI * 2);
  contexto.fill();
  contexto.stroke();

  contexto.fillStyle = "#4d3624";
  contexto.beginPath();
  contexto.arc(px, py - 28, 6.5, Math.PI, 0);
  contexto.closePath();
  contexto.fill();

  if (tieneReto) {
    contexto.fillStyle = "#f4c430";
    contexto.strokeStyle = PALETA.contorno;
    contexto.lineWidth = 1.2;
    trazarRectRedondeado(contexto, px - 6, py - 50, 12, 14, 3);
    contexto.fill();
    contexto.stroke();
    contexto.fillStyle = "#2b1c03";
    contexto.font = "bold 11px sans-serif";
    contexto.textAlign = "center";
    contexto.fillText("!", px, py - 39.5);
  }

  contexto.font = "bold 9.5px sans-serif";
  const tw = contexto.measureText(nombre).width;
  const lw = Math.ceil(tw + 12);
  contexto.fillStyle = "rgba(255, 255, 255, 0.92)";
  contexto.strokeStyle = PALETA.contorno;
  contexto.lineWidth = 0.9;
  trazarRectRedondeado(contexto, px - lw / 2, py + 5, lw, 14, 6);
  contexto.fill();
  contexto.stroke();

  contexto.fillStyle = "#1b1d20";
  contexto.textAlign = "center";
  contexto.textBaseline = "middle";
  contexto.fillText(nombre, px, py + 12.5);
  contexto.restore();
}

// Globos de chat estilo Habbo con contorno oscuro limpio.
export function dibujarGloboChat(
  contexto: CanvasRenderingContext2D,
  texto: string,
  x: number,
  y: number,
  autor?: string,
  colorBorde = PALETA.contorno,
): void {
  contexto.save();
  contexto.font = "bold 11px sans-serif";
  const contenido = autor ? `${autor}: ${texto}` : texto;
  const metricas = contexto.measureText(contenido);
  const paddingX = 10;
  const alto = 24;
  const ancho = Math.ceil(metricas.width + paddingX * 2);
  const bx = Math.round(x - ancho / 2);
  const by = Math.round(y - alto - 10);

  contexto.fillStyle = "#ffffff";
  contexto.strokeStyle = colorBorde;
  contexto.lineWidth = 1.6;
  trazarRectRedondeado(contexto, bx, by, ancho, alto, 7);
  contexto.fill();
  contexto.stroke();

  contexto.beginPath();
  contexto.moveTo(x - 5, by + alto - 1);
  contexto.lineTo(x, by + alto + 7);
  contexto.lineTo(x + 5, by + alto - 1);
  contexto.closePath();
  contexto.fill();
  contexto.stroke();

  contexto.fillStyle = PALETA.contorno;
  contexto.textBaseline = "middle";
  contexto.fillText(contenido, bx + paddingX, by + alto / 2 + 0.5);
  contexto.restore();
}

// Activa renderizado nítido pixelado estilo Habbo en el canvas.
export function aplicarEstiloPixelArtSala(
  contexto: CanvasRenderingContext2D,
  salaId: IdSala,
): void {
  if (salaId !== "casaEstudiante" && salaId !== "comunicacionSocial") return;
  const lienzo = contexto.canvas;
  if (lienzo === undefined || lienzo.width === 0 || lienzo.height === 0 || typeof document === "undefined") return;

  lienzo.style.imageRendering = "pixelated";
  contexto.imageSmoothingEnabled = false;
}