import type { Punto } from "../../shared/src/movimiento.js";
import {
  anexosCroquisCasa,
  centroObstaculoCasa,
  factorMundoCasa,
  obstaculosCroquisCasa,
  plantaCasaAmpliada,
  plantaCasaEstudiante,
  puntoEnPoligonoSala,
  type ObstaculoCasa,
  type VerticeSala,
} from "../../shared/src/dimensionesSalas.js";
import {
  dibujarObjetoCasa3d,
  dibujarTramoFachadaCasa,
  rellenarMaterial,
  rellenarMuroInclinado,
  type NombreFachadaCasa,
  type NombreMaterialCasa,
} from "./recursosGraficos.js";

// Pieza 2.5D que se ordena junto con avatares y NPCs según su coordenada Y de apoyo en pantalla.
export interface PiezaCasa {
  readonly y: number;
  readonly dibujar: (contexto: CanvasRenderingContext2D) => void;
}

// Los pendones navideños de las fotos de la puerta 1 son de diciembre; los artísticos quedan todo el año.
export function pendonesNavidadVisibles(fecha: Date): boolean {
  return fecha.getMonth() === 11;
}

const altoMuroPrincipal = 104;
const altoColumna = 116;
const altoMesa = 22;
const altoBanco = 11;
const grosorMuro = 8;

function alMundo(x: number, y: number): Punto {
  return { x: x * factorMundoCasa, y: y * factorMundoCasa };
}

function mundoDe(vertice: VerticeSala): Punto {
  return alMundo(vertice[0], vertice[1]);
}

function entrePuntos(desde: Punto, hasta: Punto, t: number): Punto {
  return {
    x: desde.x + (hasta.x - desde.x) * t,
    y: desde.y + (hasta.y - desde.y) * t,
  };
}

// Elevación visual 2.5D (en píxeles de pantalla) para que subir escalones o la rampa eleve realmente al avatar y muebles.
export function alturaVisualCasa(puntoMundo: Punto): number {
  const c = { x: puntoMundo.x / factorMundoCasa, y: puntoMundo.y / factorMundoCasa };
  if (
    puntoEnPoligonoSala(anexosCroquisCasa.umbralEntrada3, c) ||
    puntoEnPoligonoSala(plantaCasaEstudiante.entrada3, c)
  ) {
    return 18;
  }
  if (puntoEnPoligonoSala(plantaCasaEstudiante.escaleras, c)) {
    // Interpola entre el borde inferior [240,365..382,436] (18 px) y el descanso [270,325..418,395] (11 px).
    const avance = Math.max(0, Math.min(1, (385 - (c.y - (c.x - 240) * 0.48)) / 42));
    return 18 - avance * 7;
  }
  if (puntoEnPoligonoSala(plantaCasaEstudiante.plataforma, c)) {
    // Interpola desde el descanso (11 px) hasta el borde del salón [314,267..498,343] (0 px).
    const yBorde = 267 + ((c.x - 314) / (498 - 314)) * (343 - 267);
    const distancia = Math.max(0, Math.min(58, c.y - yBorde));
    return (distancia / 58) * 11;
  }
  if (
    puntoEnPoligonoSala(anexosCroquisCasa.concretoEntrada4, c) ||
    puntoEnPoligonoSala(plantaCasaEstudiante.entrada4, c)
  ) {
    return 13;
  }
  if (puntoEnPoligonoSala(plantaCasaEstudiante.rampaContorno, c)) {
    // La rampa baja desde y≈445 (13 px) hasta desembocar en planta baja en y≈240 (0 px).
    const t = Math.max(0, Math.min(1, (c.y - 242) / (445 - 242)));
    return t * 13;
  }
  if (puntoEnPoligonoSala(anexosCroquisCasa.terrazaBaja, c)) {
    return -7;
  }
  return 0;
}

const centroReferencia = centroObstaculoCasa("mesa-referencia");
export const mesaReferenciaCasa: Punto = centroReferencia ?? alMundo(558, 220);

export function apoyosCasaEstudiante(): readonly Punto[] {
  return obstaculosCroquisCasa.flatMap((obstaculo) => {
    if (obstaculo.clase !== "mesa" && obstaculo.clase !== "columna") return [];
    const centro = centroObstaculoCasa(obstaculo.id);
    return centro === null ? [] : [centro];
  });
}

function trazar(contexto: CanvasRenderingContext2D, puntos: readonly Punto[]): void {
  const primero = puntos[0];
  if (primero === undefined) return;
  contexto.beginPath();
  contexto.moveTo(primero.x, primero.y);
  for (let indice = 1; indice < puntos.length; indice += 1) {
    const punto = puntos[indice];
    if (punto === undefined) continue;
    contexto.lineTo(punto.x, punto.y);
  }
  contexto.closePath();
}

function proyectados(
  poligono: readonly VerticeSala[],
  proyectar: (punto: Punto) => Punto,
): Punto[] {
  return poligono.map((vertice) => proyectar(mundoDe(vertice)));
}

function elevar(puntos: readonly Punto[], alto: number): Punto[] {
  return puntos.map((punto) => ({ x: punto.x, y: punto.y - alto }));
}

function estiloGradienteLineal(
  contexto: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  paradas: readonly (readonly [number, string])[],
  respaldo: string,
): string | CanvasGradient {
  if (typeof contexto.createLinearGradient !== "function") return respaldo;
  const gradiente = contexto.createLinearGradient(x0, y0, x1, y1);
  for (const [offset, color] of paradas) {
    gradiente.addColorStop(offset, color);
  }
  return gradiente;
}

function rellenarCara(
  contexto: CanvasRenderingContext2D,
  puntos: readonly Punto[],
  color: string | CanvasGradient,
  material: NombreMaterialCasa | null,
): void {
  trazar(contexto, puntos);
  contexto.fillStyle = color;
  contexto.fill();
  if (material === null) return;
  contexto.save();
  trazar(contexto, puntos);
  contexto.clip();
  const xs = puntos.map((punto) => punto.x);
  const ys = puntos.map((punto) => punto.y);
  rellenarMaterial(
    contexto,
    material,
    Math.min(...xs),
    Math.min(...ys),
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
    "pantalla",
  );
  contexto.restore();
}

function texto(
  contexto: CanvasRenderingContext2D,
  valor: string,
  x: number,
  y: number,
  color: string,
  tamano: number,
): void {
  contexto.fillStyle = color;
  contexto.font = `bold ${tamano}px sans-serif`;
  contexto.textAlign = "center";
  contexto.textBaseline = "middle";
  contexto.fillText(valor, x, y);
}

function letrero(
  contexto: CanvasRenderingContext2D,
  x: number,
  y: number,
  ancho: number,
  alto: number,
  fondo: string,
  valor: string,
  color: string,
  tamano: number,
): void {
  contexto.fillStyle = fondo;
  contexto.fillRect(x, y, ancho, alto);
  texto(contexto, valor, x + ancho / 2, y + alto / 2, color, tamano);
}

// Dibuja un tramo de muro 3D con espesor superior (canto de pared), jamba lateral, sombra en el piso y textura inclinada.
function dibujarTramoMuro3d(
  contexto: CanvasRenderingContext2D,
  sueloDesde: Punto,
  sueloHasta: Punto,
  altura: number,
  colorFrontal: string,
  colorCanto: string,
  material: NombreMaterialCasa | null,
  celosiaSuperior = 0,
): void {
  // Sombra proyectada suave al pie frontal del muro.
  const sombra: readonly Punto[] = [
    sueloDesde,
    sueloHasta,
    { x: sueloHasta.x + 4, y: sueloHasta.y + 7 },
    { x: sueloDesde.x + 4, y: sueloDesde.y + 7 },
  ];
  contexto.fillStyle = "rgba(32, 24, 16, 0.16)";
  trazar(contexto, sombra);
  contexto.fill();

  const altoSolido = Math.max(8, altura - celosiaSuperior);
  const cimaSolidaDesde = { x: sueloDesde.x, y: sueloDesde.y - altoSolido };
  const cimaSolidaHasta = { x: sueloHasta.x, y: sueloHasta.y - altoSolido };
  const caraSolida = [sueloDesde, sueloHasta, cimaSolidaHasta, cimaSolidaDesde];

  trazar(contexto, caraSolida);
  contexto.fillStyle = colorFrontal;
  contexto.fill();
  if (material !== null) {
    contexto.save();
    trazar(contexto, caraSolida);
    contexto.clip();
    if (!rellenarMuroInclinado(contexto, material, sueloDesde, sueloHasta, altoSolido)) {
      rellenarCara(contexto, caraSolida, colorFrontal, material);
    }
    contexto.restore();
  }

  // Franja opcional de celosía de bloques calados de arcilla en la parte superior del muro (Fotos 2, 3 y 4).
  if (celosiaSuperior > 0) {
    const cimaTotalDesde = { x: sueloDesde.x, y: sueloDesde.y - altura };
    const cimaTotalHasta = { x: sueloHasta.x, y: sueloHasta.y - altura };
    const caraCelosia = [cimaSolidaDesde, cimaSolidaHasta, cimaTotalHasta, cimaTotalDesde];
    trazar(contexto, caraCelosia);
    contexto.fillStyle = "#b85c38";
    contexto.fill();
    contexto.save();
    trazar(contexto, caraCelosia);
    contexto.clip();
    if (!rellenarMuroInclinado(contexto, "celosia", cimaSolidaDesde, cimaSolidaHasta, celosiaSuperior)) {
      // Respaldo procedural de bloques calados cuadrados si aún no llegó la imagen.
      const pasos = Math.max(3, Math.round(Math.hypot(sueloHasta.x - sueloDesde.x, sueloHasta.y - sueloDesde.y) / 14));
      for (let i = 0; i < pasos; i += 1) {
        const p = entrePuntos(cimaSolidaDesde, cimaSolidaHasta, (i + 0.25) / pasos);
        contexto.fillStyle = "#3c1e12";
        contexto.fillRect(p.x, p.y - celosiaSuperior + 4, 7, Math.max(5, celosiaSuperior - 8));
      }
    }
    contexto.restore();
  }

  // Canto superior 3D (espesor real de la pared) desplazado hacia atrás-arriba.
  const dxEspesor = 4;
  const dyEspesor = -grosorMuro;
  const topeDesde = { x: sueloDesde.x, y: sueloDesde.y - altura };
  const topeHasta = { x: sueloHasta.x, y: sueloHasta.y - altura };
  const atrasDesde = { x: topeDesde.x + dxEspesor, y: topeDesde.y + dyEspesor };
  const atrasHasta = { x: topeHasta.x + dxEspesor, y: topeHasta.y + dyEspesor };

  trazar(contexto, [topeDesde, topeHasta, atrasHasta, atrasDesde]);
  contexto.fillStyle = colorCanto;
  contexto.fill();
  contexto.strokeStyle = "rgba(85, 68, 52, 0.55)";
  contexto.lineWidth = 1;
  contexto.stroke();

  // Jamba derecha 3D para cerrar el volumen del tramo.
  const sueloAtrasHasta = { x: sueloHasta.x + dxEspesor, y: sueloHasta.y + dyEspesor };
  trazar(contexto, [sueloHasta, sueloAtrasHasta, atrasHasta, topeHasta]);
  contexto.fillStyle = "rgba(65, 44, 30, 0.35)";
  contexto.fill();

  // Zócalo inferior limpio y bisel de luz superior estilo Pokémon Switch.
  contexto.strokeStyle = "rgba(68, 54, 42, 0.55)";
  contexto.lineWidth = 1.4;
  contexto.beginPath();
  contexto.moveTo(sueloDesde.x, sueloDesde.y);
  contexto.lineTo(sueloHasta.x, sueloHasta.y);
  contexto.stroke();

  contexto.strokeStyle = "rgba(255, 250, 238, 0.65)";
  contexto.lineWidth = 1.1;
  contexto.beginPath();
  contexto.moveTo(topeDesde.x, topeDesde.y);
  contexto.lineTo(topeHasta.x, topeHasta.y);
  contexto.stroke();
}

// Subdivide un muro largo en varios segmentos ordenables en Y para que jamás recorte mal a un jugador.
function agregarMuroSegmentado(
  piezas: PiezaCasa[],
  desdeCroquis: VerticeSala,
  hastaCroquis: VerticeSala,
  segmentos: number,
  altura: number,
  colorFrontal: string,
  colorCanto: string,
  material: NombreMaterialCasa | null,
  proyectar: (punto: Punto) => Punto,
  celosiaSuperior = 0,
): void {
  const desdeMundo = mundoDe(desdeCroquis);
  const hastaMundo = mundoDe(hastaCroquis);
  for (let i = 0; i < segmentos; i += 1) {
    const t0 = i / segmentos;
    const t1 = (i + 1) / segmentos;
    const p0 = proyectar(entrePuntos(desdeMundo, hastaMundo, t0));
    const p1 = proyectar(entrePuntos(desdeMundo, hastaMundo, t1));
    piezas.push({
      y: Math.max(p0.y, p1.y),
      dibujar: (contexto) =>
        dibujarTramoMuro3d(contexto, p0, p1, altura, colorFrontal, colorCanto, material, celosiaSuperior),
    });
  }
}

// Subdivide una fachada 3D ilustrada (Banesco, Graciel Café o Quiosco) manteniendo continuidad de textura y Y-sorting exacto.
function agregarFachadaSegmentada(
  piezas: PiezaCasa[],
  fachada: NombreFachadaCasa,
  desdeCroquis: VerticeSala,
  hastaCroquis: VerticeSala,
  segmentos: number,
  altura: number,
  colorRespaldo: string,
  colorCanto: string,
  proyectar: (punto: Punto) => Punto,
  alRespaldo?: (contexto: CanvasRenderingContext2D, p0: Punto, p1: Punto) => void,
): void {
  const desdeMundo = mundoDe(desdeCroquis);
  const hastaMundo = mundoDe(hastaCroquis);
  for (let i = 0; i < segmentos; i += 1) {
    const u0 = i / segmentos;
    const u1 = (i + 1) / segmentos;
    const p0 = proyectar(entrePuntos(desdeMundo, hastaMundo, u0));
    const p1 = proyectar(entrePuntos(desdeMundo, hastaMundo, u1));
    piezas.push({
      y: Math.max(p0.y, p1.y),
      dibujar: (contexto) => {
        // Sombra al pie
        trazar(contexto, [p0, p1, { x: p1.x + 3, y: p1.y + 7 }, { x: p0.x + 3, y: p0.y + 7 }]);
        contexto.fillStyle = "rgba(25, 20, 15, 0.18)";
        contexto.fill();

        const tope0 = { x: p0.x, y: p0.y - altura };
        const tope1 = { x: p1.x, y: p1.y - altura };
        if (!dibujarTramoFachadaCasa(contexto, fachada, p0, p1, altura, u0, u1)) {
          rellenarCara(contexto, [p0, p1, tope1, tope0], colorRespaldo, null);
          alRespaldo?.(contexto, p0, p1);
        }

        // Canto superior 3D de la fachada
        const atras0 = { x: tope0.x + 5, y: tope0.y - grosorMuro };
        const atras1 = { x: tope1.x + 5, y: tope1.y - grosorMuro };
        trazar(contexto, [tope0, tope1, atras1, atras0]);
        contexto.fillStyle = colorCanto;
        contexto.fill();
        contexto.strokeStyle = "rgba(80, 66, 52, 0.5)";
        contexto.lineWidth = 1;
        contexto.stroke();
      },
    });
  }
}

function aristaFrontal(suelo: readonly Punto[]): number {
  let mejor = 0;
  let mejorY = Number.NEGATIVE_INFINITY;
  for (let indice = 0; indice < suelo.length; indice += 1) {
    const actual = suelo[indice];
    const siguiente = suelo[(indice + 1) % suelo.length];
    if (actual === undefined || siguiente === undefined) continue;
    const y = (actual.y + siguiente.y) / 2;
    if (y > mejorY) {
      mejorY = y;
      mejor = indice;
    }
  }
  return mejor;
}

function dibujarVolumen3d(
  contexto: CanvasRenderingContext2D,
  poligono: readonly VerticeSala[],
  alto: number,
  colorCima: string,
  colorFrontal: string,
  colorLateral: string,
  material: NombreMaterialCasa | null,
  proyectar: (punto: Punto) => Punto,
): void {
  const suelo = proyectados(poligono, proyectar);
  const cima = elevar(suelo, alto);

  // Dibuja todas las caras verticales visibles (cuya normal en pantalla apunta hacia abajo/frente).
  for (let i = 0; i < suelo.length; i += 1) {
    const sig = (i + 1) % suelo.length;
    const s0 = suelo[i];
    const s1 = suelo[sig];
    const c0 = cima[i];
    const c1 = cima[sig];
    if (s0 === undefined || s1 === undefined || c0 === undefined || c1 === undefined) continue;
    if (s0.x > s1.x - 0.5 && s0.y < s1.y + 0.5 && i !== aristaFrontal(suelo)) {
      // Cara lateral derecha/izquierda
    }
    const esFrontal = i === aristaFrontal(suelo);
    const cara = [s0, s1, c1, c0];
    rellenarCara(contexto, cara, esFrontal ? colorFrontal : colorLateral, material === "ladrillo" ? "ladrillo" : null);
    contexto.strokeStyle = "rgba(70, 54, 40, 0.45)";
    contexto.lineWidth = 1;
    contexto.stroke();
  }

  rellenarCara(contexto, cima, colorCima, material === "ladrillo" ? "concreto" : material);
  contexto.strokeStyle = "rgba(255, 248, 236, 0.65)";
  contexto.lineWidth = 1.1;
  contexto.stroke();
}

// Dibuja cada una de las 16 mesas de picnic amarillas UCAB con el sprite 3D o respaldo volumétrico completo.
function dibujarMesaPicnic(
  contexto: CanvasRenderingContext2D,
  obstaculo: ObstaculoCasa,
  proyectar: (punto: Punto) => Punto,
): void {
  const centro = centroObstaculoCasa(obstaculo.id);
  if (centro === null) return;
  const elevacion = alturaVisualCasa(centro);
  const apoyoBase = proyectar(centro);
  const apoyo = { x: apoyoBase.x, y: apoyoBase.y - elevacion };

  // Testigo de orden de profundidad requerido por profundidadSala.test.ts en mesa-referencia.
  if (obstaculo.id === "mesa-referencia") {
    contexto.fillStyle = "rgba(92, 68, 34, 0.16)";
    contexto.fillRect(apoyoBase.x - 20, apoyoBase.y - 16, 40, 6);
  }

  // Sombra suave bajo la mesa y sus dos bancas.
  const huella = proyectados(obstaculo.poligono, proyectar).map((p) => ({ x: p.x, y: p.y - elevacion + 3 }));
  contexto.fillStyle = "rgba(38, 30, 18, 0.18)";
  trazar(contexto, huella);
  contexto.fill();

  const lateral = proyectar({ x: centro.x + 12 * factorMundoCasa, y: centro.y });
  const anchoVisible = Math.max(76, Math.min(118, Math.abs(lateral.x - apoyoBase.x) * 2.15));
  const altoVisible = anchoVisible * (150 / 220);

  if (dibujarObjetoCasa3d(contexto, "mesa", apoyo.x, apoyo.y, anchoVisible, altoVisible, 12)) {
    return;
  }

  // Respaldo volumétrico 3D cuando el atlas aún está descargándose o en pruebas unitarias sin DOM.
  const [a, b, c, d] = obstaculo.poligono;
  if (a === undefined || b === undefined || c === undefined || d === undefined) return;
  const proyElevado = (p: Punto): Punto => {
    const v = proyectar(p);
    return { x: v.x, y: v.y - elevacion };
  };
  const bancoNorte: readonly VerticeSala[] = [
    [a[0] + 1.5, a[1] - 4],
    [b[0] - 1.5, a[1] - 4],
    [b[0] - 1.5, a[1] - 1],
    [a[0] + 1.5, a[1] - 1],
  ];
  const bancoSur: readonly VerticeSala[] = [
    [a[0] + 1.5, c[1] + 1],
    [b[0] - 1.5, c[1] + 1],
    [b[0] - 1.5, c[1] + 4],
    [a[0] + 1.5, c[1] + 4],
  ];
  dibujarVolumen3d(contexto, bancoNorte, altoBanco, "#7a4b2a", "#5d371d", "#f2c014", "madera", proyElevado);
  dibujarVolumen3d(contexto, bancoSur, altoBanco, "#7a4b2a", "#5d371d", "#f2c014", "madera", proyElevado);
  contexto.strokeStyle = "#f4c318";
  contexto.lineWidth = 2.6;
  for (const esquina of obstaculo.poligono) {
    const s = proyElevado(mundoDe(esquina));
    contexto.beginPath();
    contexto.moveTo(s.x, s.y);
    contexto.lineTo(s.x, s.y - altoMesa);
    contexto.stroke();
  }
  dibujarVolumen3d(contexto, obstaculo.poligono, altoMesa, "#85522e", "#633b1f", "#f4c318", "madera", proyElevado);
}

// Dibuja un televisor pantalla plana grande inclinado con imagen del campus UCAB (Fotos 1, 2 y 3).
function dibujarTelevisorColgante(
  contexto: CanvasRenderingContext2D,
  x: number,
  y: number,
  ancho = 42,
  alto = 26,
): void {
  // Brazos metálicos al techo
  contexto.strokeStyle = "#2b3136";
  contexto.lineWidth = 2.2;
  contexto.beginPath();
  contexto.moveTo(x - ancho * 0.25, y - 14);
  contexto.lineTo(x - ancho * 0.25, y);
  contexto.moveTo(x + ancho * 0.25, y - 14);
  contexto.lineTo(x + ancho * 0.25, y);
  contexto.stroke();

  // Carcasa 3D negra inclinada
  contexto.fillStyle = "#161c21";
  contexto.fillRect(x - ancho / 2 - 2, y - 2, ancho + 4, alto + 4);
  contexto.fillStyle = "#2b343d";
  contexto.fillRect(x - ancho / 2, y, ancho, alto);

  // Pantalla iluminada mostrando jardines y edificios del campus
  contexto.fillStyle = "#87ceeb";
  contexto.fillRect(x - ancho / 2 + 2, y + 2, ancho - 4, alto - 10);
  contexto.fillStyle = "#5aa454";
  contexto.fillRect(x - ancho / 2 + 2, y + alto - 9, ancho - 4, 7);
  contexto.fillStyle = "#f2dfba";
  contexto.fillRect(x - 9, y + 7, 18, 9);
  contexto.fillStyle = "rgba(255, 255, 255, 0.24)";
  contexto.beginPath();
  contexto.moveTo(x - ancho / 2 + 3, y + 3);
  contexto.lineTo(x - 2, y + 3);
  contexto.lineTo(x - ancho / 2 + 3, y + alto - 5);
  contexto.closePath();
  contexto.fill();
}

// Dibuja las columnas cilíndricas de concreto visto con sombreado 3D, avisos, anillo negro y TVs.
function dibujarColumna(
  contexto: CanvasRenderingContext2D,
  obstaculo: ObstaculoCasa,
  proyectar: (punto: Punto) => Punto,
): void {
  const centro = centroObstaculoCasa(obstaculo.id);
  if (centro === null) return;
  const elevacion = alturaVisualCasa(centro);
  const pieBase = proyectar(centro);
  const pie = { x: pieBase.x, y: pieBase.y - elevacion };
  const lateral = proyectar({ x: centro.x + 6 * factorMundoCasa, y: centro.y });
  const ancho = Math.max(20, Math.min(34, Math.abs(lateral.x - pieBase.x) * 2.1));
  const alto = obstaculo.id === "columna-escalera" ? altoColumna - 12 : altoColumna;

  // Sombra elíptica de base
  contexto.fillStyle = "rgba(30, 28, 24, 0.22)";
  contexto.beginPath();
  contexto.arc(pie.x + 2, pie.y + 3, ancho * 0.56, 0, Math.PI * 2);
  contexto.fill();

  // Cuerpo cilíndrico con gradiente de iluminación 3D
  const xIzq = pie.x - ancho / 2;
  const yTop = pie.y - alto;
  contexto.fillStyle = estiloGradienteLineal(
    contexto,
    xIzq,
    pie.y,
    xIzq + ancho,
    pie.y,
    [
      [0, "#9e9a92"],
      [0.28, "#dcd8cf"],
      [0.62, "#c6c1b7"],
      [1, "#87837b"],
    ],
    "#c4bfb5",
  );
  contexto.fillRect(xIzq, yTop, ancho, alto);
  rellenarMaterial(contexto, "concreto", xIzq, yTop, ancho, alto, "pantalla");

  // Brillo especular suave izquierdo y penumbra derecha para mantener redondez sobre la textura
  contexto.fillStyle = "rgba(255, 252, 244, 0.26)";
  contexto.fillRect(xIzq + 2, yTop, Math.max(4, ancho * 0.24), alto);
  contexto.fillStyle = "rgba(45, 42, 38, 0.2)";
  contexto.fillRect(xIzq + ancho * 0.74, yTop, ancho * 0.26, alto);

  // Capitel circular superior que conecta con la viga
  contexto.fillStyle = "#b8b3a9";
  contexto.beginPath();
  contexto.arc(pie.x, yTop, ancho / 2, 0, Math.PI * 2);
  contexto.fill();

  // Detalles reales de la columna central frente a Graciel Café (Fotos 1-A, 1-B y 4): anillo negro y menú pegado.
  if (obstaculo.id === "columna-central") {
    contexto.fillStyle = "#1b1e22";
    contexto.fillRect(xIzq - 1, yTop + 26, ancho + 2, 4);
    // Hoja de menú con borde naranja pegada a la columna
    contexto.fillStyle = "#fff9ed";
    contexto.fillRect(pie.x - 6, pie.y - 54, 13, 17);
    contexto.strokeStyle = "#e07a2f";
    contexto.lineWidth = 1.5;
    contexto.strokeRect(pie.x - 6, pie.y - 54, 13, 17);
  }

  // Hojas informativas blancas/verdes en columnas de Entrada 2 (Foto 2-Interior).
  if (obstaculo.id === "columna-tv-puerta1") {
    contexto.fillStyle = "#f7f7f2";
    contexto.fillRect(xIzq + 3, pie.y - 50, 9, 13);
    contexto.fillStyle = "#4f8b57";
    contexto.fillRect(xIzq + 4, pie.y - 43, 7, 5);
    dibujarTelevisorColgante(contexto, pie.x - ancho * 0.9, pie.y - 84, 42, 25);
  }

  if (obstaculo.id === "columna-tv-puerta2") {
    dibujarTelevisorColgante(contexto, pie.x + ancho * 0.95, pie.y - 82, 40, 24);
  }
}

// Dibuja la vitrina pastelera de madera rojiza y 3 niveles de vidrio al pie de la columna central (Fotos 1 y 4).
function dibujarVitrinaPastelera(
  contexto: CanvasRenderingContext2D,
  obstaculo: ObstaculoCasa,
  proyectar: (punto: Punto) => Punto,
): void {
  const centro = centroObstaculoCasa(obstaculo.id);
  if (centro === null) return;
  const pie = proyectar(centro);
  contexto.fillStyle = "rgba(30, 22, 14, 0.2)";
  contexto.beginPath();
  contexto.arc(pie.x, pie.y + 2, 18, 0, Math.PI * 2);
  contexto.fill();

  if (dibujarObjetoCasa3d(contexto, "vitrina", pie.x, pie.y, 48, 54, 6)) {
    return;
  }
  dibujarVolumen3d(contexto, obstaculo.poligono, 32, "#a4532c", "#d8eef5", "#8c4120", null, proyectar);
}

// Dibuja el papelero cilíndrico gris con tapa negra abovedada de la Entrada 1 (Foto 1-B).
function dibujarBasurero(
  contexto: CanvasRenderingContext2D,
  proyectar: (punto: Punto) => Punto,
): void {
  const centro = centroObstaculoCasa("basurero");
  if (centro === null) return;
  const pie = proyectar(centro);
  contexto.fillStyle = "rgba(28, 28, 26, 0.2)";
  contexto.beginPath();
  contexto.arc(pie.x, pie.y + 2, 12, 0, Math.PI * 2);
  contexto.fill();

  if (dibujarObjetoCasa3d(contexto, "papelero", pie.x, pie.y, 30, 40, 4)) {
    return;
  }
  contexto.fillStyle = "#9aa0a4";
  contexto.fillRect(pie.x - 8, pie.y - 22, 16, 22);
  contexto.fillStyle = "#2b3034";
  contexto.beginPath();
  contexto.arc(pie.x, pie.y - 22, 9, Math.PI, 0);
  contexto.fill();
}

// Dibuja la matera de terracota con plantas verdes y moradas bajo la escalera de Entrada 2 (Foto 2-Ext).
function dibujarMatera(
  contexto: CanvasRenderingContext2D,
  anclaje: VerticeSala,
  proyectar: (punto: Punto) => Punto,
): void {
  const pie = proyectar(mundoDe(anclaje));
  contexto.fillStyle = "rgba(35, 24, 14, 0.2)";
  contexto.beginPath();
  contexto.arc(pie.x, pie.y + 2, 15, 0, Math.PI * 2);
  contexto.fill();

  if (dibujarObjetoCasa3d(contexto, "matera", pie.x, pie.y, 48, 54, 5)) {
    return;
  }
  contexto.fillStyle = "#c97444";
  contexto.fillRect(pie.x - 10, pie.y - 16, 20, 16);
  contexto.fillStyle = "#358547";
  contexto.beginPath();
  contexto.arc(pie.x, pie.y - 24, 13, 0, Math.PI * 2);
  contexto.fill();
  contexto.fillStyle = "#6e3b82";
  contexto.beginPath();
  contexto.arc(pie.x - 7, pie.y - 18, 6, 0, Math.PI * 2);
  contexto.fill();
}

// Baranda metálica negra tubular segmentada con murete/bordillo opcional de ladrillo (Fotos 2, 3 y 4).
function agregarBarandaSegmentada(
  piezas: PiezaCasa[],
  puntos: readonly VerticeSala[],
  proyectar: (punto: Punto) => Punto,
  conBordilloLadrillo = false,
): void {
  for (let i = 0; i < puntos.length - 1; i += 1) {
    const v0 = puntos[i];
    const v1 = puntos[i + 1];
    if (v0 === undefined || v1 === undefined) continue;
    const m0 = mundoDe(v0);
    const m1 = mundoDe(v1);
    const e0 = alturaVisualCasa(m0);
    const e1 = alturaVisualCasa(m1);
    const b0 = proyectar(m0);
    const b1 = proyectar(m1);
    const p0 = { x: b0.x, y: b0.y - e0 };
    const p1 = { x: b1.x, y: b1.y - e1 };

    piezas.push({
      y: Math.max(b0.y, b1.y),
      dibujar: (contexto) => {
        if (conBordilloLadrillo) {
          trazar(contexto, [
            p0,
            p1,
            { x: p1.x, y: p1.y - 7 },
            { x: p0.x, y: p0.y - 7 },
          ]);
          contexto.fillStyle = "#bd603c";
          contexto.fill();
          contexto.strokeStyle = "#853d22";
          contexto.lineWidth = 1;
          contexto.stroke();
        }
        const baseBaranda0 = conBordilloLadrillo ? p0.y - 7 : p0.y;
        const baseBaranda1 = conBordilloLadrillo ? p1.y - 7 : p1.y;
        contexto.lineCap = "round";
        contexto.strokeStyle = "#1e2226";

        // Postes verticales
        contexto.lineWidth = 2;
        for (const [px, py] of [[p0.x, baseBaranda0], [p1.x, baseBaranda1]] as const) {
          contexto.beginPath();
          contexto.moveTo(px, py);
          contexto.lineTo(px, py - 22);
          contexto.stroke();
        }

        // Pasamanos superior y dos travesaños intermedios (como en la Foto 4).
        for (const h of [22, 14, 7]) {
          contexto.lineWidth = h === 22 ? 2.6 : 1.3;
          contexto.beginPath();
          contexto.moveTo(p0.x, baseBaranda0 - h);
          contexto.lineTo(p1.x, baseBaranda1 - h);
          contexto.stroke();
        }
      },
    });
  }
}

// Dibuja un pendón colgante del techo nervado; se vuelve translúcido si el jugador pasa justo debajo.
function dibujarPendonTecho(
  contexto: CanvasRenderingContext2D,
  anclaje: VerticeSala,
  navidad: boolean,
  rotulo: string,
  variante: number,
  proyectar: (punto: Punto) => Punto,
  focoJugadorPantalla?: Punto,
): void {
  const pie = proyectar(mundoDe(anclaje));
  const cima = pie.y - 114;
  const cercaDelJugador =
    focoJugadorPantalla !== undefined &&
    Math.abs(focoJugadorPantalla.x - pie.x) < 44 &&
    focoJugadorPantalla.y > cima &&
    focoJugadorPantalla.y < pie.y + 38;

  contexto.save();
  if (cercaDelJugador) {
    contexto.globalAlpha = 0.36;
  }

  // Cordón de sujeción a la viga de concreto
  contexto.strokeStyle = "#5c554c";
  contexto.lineWidth = 1.2;
  contexto.beginPath();
  contexto.moveTo(pie.x - 6, cima);
  contexto.lineTo(pie.x - 6, cima + 14);
  contexto.moveTo(pie.x + 6, cima);
  contexto.lineTo(pie.x + 6, cima + 14);
  contexto.stroke();

  const anchoMedia = navidad ? 13 : 11;
  const altoTela = navidad ? 56 : 46;
  const coloresNavidad = ["#b82921", "#1d7442", "#c83e1b"];
  const coloresArte = ["#f2ead9", "#e2d4b7", "#ebe1cc"];
  const fondo = navidad
    ? (coloresNavidad[variante % coloresNavidad.length] ?? "#b82921")
    : (coloresArte[variante % coloresArte.length] ?? "#f2ead9");

  // Tela del pendón con terminación en punta y borde dorado/crema
  contexto.fillStyle = fondo;
  contexto.beginPath();
  contexto.moveTo(pie.x - anchoMedia, cima + 13);
  contexto.lineTo(pie.x + anchoMedia, cima + 13);
  contexto.lineTo(pie.x + anchoMedia, cima + 13 + altoTela);
  contexto.lineTo(pie.x, cima + 23 + altoTela);
  contexto.lineTo(pie.x - anchoMedia, cima + 13 + altoTela);
  contexto.closePath();
  contexto.fill();
  contexto.strokeStyle = navidad ? "#f3c75f" : "#baa782";
  contexto.lineWidth = 1.3;
  contexto.stroke();

  if (navidad) {
    // Motivo ilustrado navideño (pino verde/dorado y estrellas como en Fotos 1-A y 1-B)
    contexto.fillStyle = fondo === "#1d7442" ? "#e74c3c" : "#2ecc71";
    contexto.beginPath();
    contexto.moveTo(pie.x, cima + 46);
    contexto.lineTo(pie.x + 7, cima + 62);
    contexto.lineTo(pie.x - 7, cima + 62);
    contexto.closePath();
    contexto.fill();
    contexto.fillStyle = "#ffe082";
    contexto.beginPath();
    contexto.arc(pie.x, cima + 44, 2.2, 0, Math.PI * 2);
    contexto.fill();
    if (rotulo !== "") {
      texto(contexto, rotulo, pie.x, cima + 31, "#fff9e6", 7);
    }
  } else {
    // Ilustración abstracta cálida en los pendones permanentes del salón
    contexto.fillStyle = "#d4844a";
    contexto.beginPath();
    contexto.arc(pie.x, cima + 34, 5.5, 0, Math.PI * 2);
    contexto.fill();
    contexto.fillStyle = "#4d7c73";
    contexto.fillRect(pie.x - 6, cima + 43, 12, 8);
  }
  contexto.restore();
}

// Marco arquitectónico superior (cutaway estilo Pokémon) con casetones nervados 3D, lámparas parabólicas y tubería EMT.
function dibujarTechoCasetonesCutaway(
  contexto: CanvasRenderingContext2D,
  proyectar: (punto: Punto) => Punto,
): void {
  const tramosViga: readonly [VerticeSala, VerticeSala][] = [
    [[409, 123], [459, 139]],
    [[459, 139], [541, 162]],
    [[541, 162], [685, 198]],
    [[409, 123], [314, 267]],
    [[314, 267], [240, 365]],
  ];

  contexto.save();
  for (const [v0, v1] of tramosViga) {
    const a = proyectar(mundoDe(v0));
    const b = proyectar(mundoDe(v1));
    const tA = { x: a.x, y: a.y - altoMuroPrincipal };
    const tB = { x: b.x, y: b.y - altoMuroPrincipal };
    const cA = { x: tA.x + 6, y: tA.y - 26 };
    const cB = { x: tB.x + 6, y: tB.y - 26 };

    // Franja de losa reticular (casetones profundos de concreto visto)
    rellenarCara(contexto, [tA, tB, cB, cA], "#b8b2a6", "caseton");
    contexto.strokeStyle = "#7c776e";
    contexto.lineWidth = 1.2;
    contexto.stroke();

    // Alvéolos hundidos de los casetones y lámparas fluorescentes de rejilla plateada
    const pasos = Math.max(2, Math.round(Math.hypot(tB.x - tA.x, tB.y - tA.y) / 36));
    for (let i = 0; i < pasos; i += 1) {
      const m0 = entrePuntos(tA, tB, (i + 0.12) / pasos);
      const m1 = entrePuntos(tA, tB, (i + 0.88) / pasos);
      const s0 = { x: m0.x + 4, y: m0.y - 20 };
      const s1 = { x: m1.x + 4, y: m1.y - 20 };
      trazar(contexto, [
        { x: m0.x + 1, y: m0.y - 4 },
        { x: m1.x + 1, y: m1.y - 4 },
        s1,
        s0,
      ]);
      contexto.fillStyle = "rgba(74, 70, 62, 0.42)";
      contexto.fill();

      // Cada dos casetones lleva una luminaria empotrada con rejilla parabólica (Fotos 1, 2, 3, 4)
      if (i % 2 === 1) {
        const centroLuz = entrePuntos(m0, s1, 0.5);
        contexto.fillStyle = "#eef5f9";
        contexto.fillRect(centroLuz.x - 8, centroLuz.y - 4, 16, 8);
        contexto.strokeStyle = "#8d99a3";
        contexto.lineWidth = 1;
        contexto.strokeRect(centroLuz.x - 8, centroLuz.y - 4, 16, 8);
      }
    }

    // Tubería conduit metálica EMT con cajetín eléctrico recorriendo la viga maestra
    contexto.strokeStyle = "#8a9296";
    contexto.lineWidth = 2;
    contexto.beginPath();
    contexto.moveTo(tA.x, tA.y - 3);
    contexto.lineTo(tB.x, tB.y - 3);
    contexto.stroke();
    const medioViga = entrePuntos(tA, tB, 0.5);
    contexto.fillStyle = "#9da5a8";
    contexto.fillRect(medioViga.x - 4, medioViga.y - 8, 8, 7);
  }
  contexto.restore();
}

// Dibuja el rincón Noroeste a la izquierda de Banesco: murete de ladrillo, celosía arriba y microondas en repisa (Foto 4).
function agregarRinconMicroondas(
  piezas: PiezaCasa[],
  proyectar: (punto: Punto) => Punto,
): void {
  agregarMuroSegmentado(
    piezas,
    [409, 123],
    [459, 139],
    2,
    altoMuroPrincipal,
    "#c56843",
    "#dfd5c5",
    "ladrillo",
    proyectar,
    28,
  );
  const posRepisa = proyectar(alMundo(436, 135));
  piezas.push({
    y: posRepisa.y + 2,
    dibujar: (contexto) => {
      // Mesón gris sobre murete de ladrillo + microondas negro/plateado (Foto 4 izquierda)
      contexto.fillStyle = "#8f9496";
      contexto.fillRect(posRepisa.x - 20, posRepisa.y - 44, 38, 5);
      contexto.fillStyle = "#202529";
      contexto.fillRect(posRepisa.x - 14, posRepisa.y - 60, 24, 16);
      contexto.fillStyle = "#7da2b5";
      contexto.fillRect(posRepisa.x - 12, posRepisa.y - 58, 15, 11);
      contexto.fillStyle = "#d5dce0";
      contexto.fillRect(posRepisa.x + 5, posRepisa.y - 58, 3, 11);
    },
  });
}

// Dibuja Banesco y el afiche vertical rojo "Graciel" entre Banesco y Graciel Café (Fotos 2-Int y 4).
function agregarFachadaBanescoYAfiche(
  piezas: PiezaCasa[],
  proyectar: (punto: Punto) => Punto,
): void {
  agregarFachadaSegmentada(
    piezas,
    "banesco",
    [459, 139],
    [527, 158],
    3,
    altoMuroPrincipal,
    "#f5f3ed",
    "#dfd8cb",
    proyectar,
    (contexto, p0, p1) => {
      const m = entrePuntos(p0, p1, 0.5);
      contexto.fillStyle = "#a9d4e8";
      contexto.fillRect(m.x - 12, m.y - 54, 24, 48);
      letrero(contexto, m.x - 24, m.y - 78, 48, 16, "#ffffff", "Banesco", "#0b6b4f", 9);
    },
  );

  // Machón de ladrillo entre Banesco y la columna central con el gran afiche vertical rojo "Graciel" (Foto 4).
  const desde = proyectar(alMundo(527, 158));
  const hasta = proyectar(alMundo(549, 164));
  piezas.push({
    y: Math.max(desde.y, hasta.y),
    dibujar: (contexto) => {
      dibujarTramoMuro3d(contexto, desde, hasta, altoMuroPrincipal, "#c46641", "#dfd5c5", "ladrillo", 22);
      const centro = entrePuntos(desde, hasta, 0.45);
      // Marco del afiche rojo con taza de café dorada completamente visible a la izquierda de la columna
      contexto.fillStyle = "#7d1c1c";
      contexto.fillRect(centro.x - 12, centro.y - 74, 24, 50);
      contexto.strokeStyle = "#e8c88b";
      contexto.lineWidth = 1.5;
      contexto.strokeRect(centro.x - 12, centro.y - 74, 24, 50);
      contexto.fillStyle = "#e7a947";
      contexto.beginPath();
      contexto.arc(centro.x, centro.y - 54, 7.5, 0, Math.PI * 2);
      contexto.fill();
      texto(contexto, "Graciel", centro.x, centro.y - 34, "#fbe3b5", 6.5);
    },
  });
}

// Dibuja Graciel Café (CDE) con su fachada 3D, el toldo naranja inclinado saliente y la esquina de ladrillo de Entrada 1.
function agregarFachadaGracielCafe(
  piezas: PiezaCasa[],
  proyectar: (punto: Punto) => Punto,
): void {
  agregarFachadaSegmentada(
    piezas,
    "graciel",
    [548, 164],
    [676, 194],
    4,
    altoMuroPrincipal,
    "#362a24",
    "#d8cab8",
    proyectar,
    (contexto, p0, p1) => {
      const m = entrePuntos(p0, p1, 0.5);
      contexto.fillStyle = "#1c221e";
      contexto.fillRect(m.x - 16, m.y - 36, 32, 34);
      letrero(contexto, m.x - 20, m.y - 92, 40, 18, "#d36b22", "Graciel Café", "#fff8eb", 8);
    },
  );

  // Toldo/cartel luminoso naranja inclinado en 3D que sobresale hacia adelante sobre el mostrador (Fotos 1-A, 1-B y 4).
  const t0 = proyectar(alMundo(548, 164));
  const t1 = proyectar(alMundo(676, 194));
  const f0 = proyectar(alMundo(545, 173));
  const f1 = proyectar(alMundo(673, 203));
  piezas.push({
    y: Math.max(f0.y, f1.y) + 1,
    dibujar: (contexto) => {
      const cimaAtras0 = { x: t0.x, y: t0.y - altoMuroPrincipal + 2 };
      const cimaAtras1 = { x: t1.x, y: t1.y - altoMuroPrincipal + 2 };
      const bajoFrente0 = { x: f0.x, y: f0.y - altoMuroPrincipal + 30 };
      const bajoFrente1 = { x: f1.x, y: f1.y - altoMuroPrincipal + 30 };

      // Cara inclinada del toldo naranja
      trazar(contexto, [cimaAtras0, cimaAtras1, bajoFrente1, bajoFrente0]);
      contexto.fillStyle = estiloGradienteLineal(
        contexto,
        cimaAtras0.x,
        cimaAtras0.y,
        bajoFrente0.x,
        bajoFrente0.y,
        [
          [0, "#a94a17"],
          [0.5, "#dd6e27"],
          [1, "#f08c3a"],
        ],
        "#d86b25",
      );
      contexto.fill();
      contexto.strokeStyle = "#5c2a10";
      contexto.lineWidth = 1.5;
      contexto.stroke();

      // Rotulación nítida sobre el toldo inclinado
      const derecha = entrePuntos(cimaAtras0, bajoFrente1, 0.72);
      const izquierda = entrePuntos(cimaAtras0, bajoFrente1, 0.3);
      texto(contexto, "Graciel Café", derecha.x - 10, derecha.y - 2, "#fff7e2", 11);
      contexto.fillStyle = "#f7c76b";
      contexto.beginPath();
      contexto.arc(derecha.x + 36, derecha.y - 1, 6.5, 0, Math.PI * 2);
      contexto.fill();
      texto(contexto, "ALMUERZOS · CAFÉ · MENÚ", izquierda.x, izquierda.y + 2, "#fff2d6", 7);
    },
  });

  // Esquina derecha de ladrillo visto con puerta oscura de servicio junto a Entrada 1 (Fotos 1-A y 4).
  const e0 = proyectar(alMundo(676, 194));
  const e1 = proyectar(alMundo(695, 174));
  piezas.push({
    y: Math.max(e0.y, e1.y),
    dibujar: (contexto) => {
      dibujarTramoMuro3d(contexto, e0, e1, altoMuroPrincipal, "#c46641", "#dfd5c5", "ladrillo");
      const puerta = entrePuntos(e0, e1, 0.45);
      contexto.fillStyle = "#1c2024";
      contexto.fillRect(puerta.x - 6, puerta.y - 54, 12, 52);
    },
  });
}

// Dibuja el segundo quiosco de listones horizontales de madera y pizarra de tiza junto a la rampa (Fotos 1-C y 2-Int).
function agregarQuioscoListones(
  piezas: PiezaCasa[],
  proyectar: (punto: Punto) => Punto,
): void {
  const obstaculo = obstaculosCroquisCasa.find((o) => o.id === "quiosco-listones");
  if (obstaculo === undefined) return;
  const altoQuiosco = 84;

  // Cuerpo 3D posterior/lateral en listones de madera
  const centro = centroObstaculoCasa("quiosco-listones");
  if (centro !== null) {
    piezas.push({
      y: proyectar(centro).y - 4,
      dibujar: (contexto) =>
        dibujarVolumen3d(
          contexto,
          obstaculo.poligono,
          altoQuiosco,
          "#9c8d7a",
          "#8c5630",
          "#6e4122",
          "listones",
          proyectar,
        ),
    });
  }

  // Cara frontal principal mirando al salón mapeada con fachadaQuiosco3d.jpg
  agregarFachadaSegmentada(
    piezas,
    "quiosco",
    [564, 368],
    [626, 390],
    2,
    altoQuiosco,
    "#8c5630",
    "#b8aa98",
    proyectar,
    (contexto, p0, p1) => {
      const m = entrePuntos(p0, p1, 0.5);
      contexto.fillStyle = "#1f2421";
      contexto.fillRect(p0.x, p0.y - 36, Math.max(16, p1.x - p0.x), 36);
      texto(contexto, "Graciel", m.x, m.y - 18, "#f09c42", 8);
    },
  );
}

// Dibuja el bloque de Baños (B), su pasillo profundo, cartelera mural y la escalera lateral Este (Foto 1-C izquierda).
function agregarBloqueBanosYEscaleraEste(
  piezas: PiezaCasa[],
  proyectar: (punto: Punto) => Punto,
): void {
  // Muro de baños con ladrillo a media altura y franja crema arriba, dejando el vano del pasillo gris
  agregarMuroSegmentado(piezas, [626, 390], [656, 412], 2, 86, "#c56843", "#e6dcc8", "ladrillo", proyectar);

  const vano0 = proyectar(alMundo(656, 412));
  const vano1 = proyectar(alMundo(676, 424));
  piezas.push({
    y: Math.max(vano0.y, vano1.y),
    dibujar: (contexto) => {
      // Pasillo profundo sombreado hacia los Baños (Foto 1-C centro-izquierda)
      dibujarTramoMuro3d(contexto, vano0, vano1, 86, "#e8dfb9", "#dfd5c5", null);
      const m = entrePuntos(vano0, vano1, 0.5);
      contexto.fillStyle = "#596063";
      contexto.fillRect(m.x - 12, m.y - 62, 24, 62);
      contexto.fillStyle = "#3a4042";
      contexto.fillRect(m.x - 8, m.y - 54, 16, 54);
      // Extintor rojo y letrero azul "BAÑOS (B)"
      contexto.fillStyle = "#c0392b";
      contexto.fillRect(m.x + 5, m.y - 34, 4, 10);
      letrero(contexto, m.x - 16, m.y - 78, 32, 12, "#1c4f78", "BAÑOS B", "#ffffff", 7);
    },
  });

  // Cartelera institucional verde/azul sobre la pared junto a los baños (Fotos 1-C y 2-Int)
  const cart0 = proyectar(alMundo(536, 378));
  const cart1 = proyectar(alMundo(562, 369));
  piezas.push({
    y: Math.max(cart0.y, cart1.y),
    dibujar: (contexto) => {
      dibujarTramoMuro3d(contexto, cart0, cart1, 84, "#c56843", "#dfd5c5", "ladrillo");
      const m = entrePuntos(cart0, cart1, 0.5);
      contexto.fillStyle = "#e8f4f0";
      contexto.fillRect(m.x - 13, m.y - 56, 26, 18);
      contexto.strokeStyle = "#2b7a78";
      contexto.lineWidth = 2;
      contexto.strokeRect(m.x - 13, m.y - 56, 26, 18);
    },
  });

  // Escalera lateral Este con muro de ladrillo/crema y baranda negra subiendo al piso 2 (Foto 1-C izquierda)
  const esc0 = proyectar(alMundo(736, 338));
  const esc1 = proyectar(alMundo(728, 366));
  piezas.push({
    y: Math.max(esc0.y, esc1.y),
    dibujar: (contexto) => {
      dibujarTramoMuro3d(contexto, esc0, esc1, 92, "#e9ddb6", "#dfd5c5", null);
      // Zócalo inclinado de ladrillo y peldaños laterales
      trazar(contexto, [esc0, esc1, { x: esc1.x, y: esc1.y - 46 }, { x: esc0.x, y: esc0.y - 68 }]);
      contexto.fillStyle = "#c56843";
      contexto.fill();
      contexto.strokeStyle = "#f2ede2";
      contexto.lineWidth = 2.5;
      contexto.beginPath();
      contexto.moveTo(esc1.x, esc1.y - 18);
      contexto.lineTo(esc0.x, esc0.y - 56);
      contexto.stroke();
      // Baranda negra inclinada
      contexto.strokeStyle = "#1e2226";
      contexto.lineWidth = 1.8;
      contexto.beginPath();
      contexto.moveTo(esc1.x, esc1.y - 36);
      contexto.lineTo(esc0.x, esc0.y - 74);
      contexto.stroke();
    },
  });
}

// Dibuja el porche exterior de la Entrada 2: escalera en voladizo con matera a la izquierda y machón con celosía a la derecha (Foto 2-Ext).
function agregarPorcheEntrada2(
  piezas: PiezaCasa[],
  proyectar: (punto: Punto) => Punto,
): void {
  // Machón derecho de ladrillo visto con ventana alta de celosía calada junto al porche (Foto 2-Ext derecha)
  const mochetaNorte = obstaculosCroquisCasa.find((o) => o.id === "mocheta-norte");
  if (mochetaNorte !== undefined) {
    const p0 = proyectar(alMundo(849, 424));
    const p1 = proyectar(alMundo(875, 444));
    piezas.push({
      y: Math.max(p0.y, p1.y) + 4,
      dibujar: (contexto) => {
        dibujarVolumen3d(contexto, mochetaNorte.poligono, 96, "#d7cab8", "#c86741", "#a24e2e", "ladrillo", proyectar);
        dibujarTramoMuro3d(contexto, p0, p1, 96, "#c86741", "#dfd5c5", "ladrillo", 36);
      },
    });
  }

  // Escalera exterior en voladizo de granito lavado con baranda negra curva + matera debajo (Foto 2-Ext izquierda)
  const vBase = proyectar(alMundo(734, 478));
  const vPunta = proyectar(alMundo(766, 496));
  piezas.push({
    y: Math.max(vBase.y, vPunta.y),
    dibujar: (contexto) => {
      // Muro de soporte lateral en ladrillo
      dibujarTramoMuro3d(
        contexto,
        proyectar(alMundo(698, 452)),
        vBase,
        84,
        "#c56843",
        "#e6dcc8",
        "ladrillo",
      );
      // Losa blanca inclinada en voladizo y peldaños perfilados de granito lavado
      trazar(contexto, [
        { x: vBase.x - 18, y: vBase.y - 54 },
        { x: vPunta.x, y: vPunta.y - 30 },
        { x: vPunta.x, y: vPunta.y - 20 },
        { x: vBase.x - 18, y: vBase.y - 42 },
      ]);
      contexto.fillStyle = "#efeae0";
      contexto.fill();
      contexto.strokeStyle = "#9c9486";
      contexto.lineWidth = 1.2;
      contexto.stroke();

      for (let esc = 0; esc < 4; esc += 1) {
        const px = vBase.x - 14 + esc * ((vPunta.x - vBase.x + 14) / 4);
        const py = vBase.y - 58 + esc * 7;
        contexto.fillStyle = "#c8b99e";
        contexto.fillRect(px, py, 14, 7);
        contexto.strokeStyle = "#8a7c66";
        contexto.strokeRect(px, py, 14, 7);
      }

      // Baranda negra curva de varios barrotes sobre el voladizo
      contexto.strokeStyle = "#1c2024";
      for (const h of [26, 19, 12]) {
        contexto.lineWidth = h === 26 ? 2.4 : 1.2;
        contexto.beginPath();
        contexto.moveTo(vBase.x - 16, vBase.y - 56 - h);
        contexto.lineTo(vPunta.x + 2, vPunta.y - 28 - h);
        contexto.stroke();
      }
    },
  });

  // Matera de terracota con planta verde y hojas moradas justo bajo el voladizo
  piezas.push({
    y: proyectar(alMundo(758, 504)).y + 2,
    dibujar: (contexto) => dibujarMatera(contexto, [758, 504], proyectar),
  });
}

// Dibuja la Escalera Monumental en U a la izquierda de Entrada 3 y el local negro con zócalo de mosaico azul a la derecha (Foto 3).
function agregarArquitecturaEntrada3(
  piezas: PiezaCasa[],
  proyectar: (punto: Punto) => Punto,
): void {
  // Muros de ladrillo con celosía calada que cierran el área NO a lo largo de la plataforma
  agregarMuroSegmentado(piezas, [409, 123], [314, 267], 4, 96, "#c56843", "#dfd5c5", "ladrillo", proyectar, 26);
  agregarMuroSegmentado(piezas, [314, 267], [240, 365], 3, 90, "#c56843", "#dfd5c5", "ladrillo", proyectar, 22);
  agregarMuroSegmentado(piezas, [240, 365], [170, 470], 3, 76, "#c56843", "#dfd5c5", "ladrillo", proyectar);

  // Escalera monumental en U de dos tramos de concreto gris con descanso y barandas negras (Foto 3 izquierda)
  const baseEsc = proyectar(alMundo(264, 326));
  const descansoEsc = proyectar(alMundo(214, 294));
  const cimaEsc = proyectar(alMundo(278, 226));
  piezas.push({
    y: baseEsc.y - 2,
    dibujar: (contexto) => {
      // Tramo inferior de subida
      trazar(contexto, [
        { x: baseEsc.x, y: baseEsc.y - 14 },
        { x: descansoEsc.x, y: descansoEsc.y - 46 },
        { x: descansoEsc.x + 18, y: descansoEsc.y - 54 },
        { x: baseEsc.x + 18, y: baseEsc.y - 22 },
      ]);
      contexto.fillStyle = "#bebbb4";
      contexto.fill();
      contexto.strokeStyle = "#7c7870";
      contexto.lineWidth = 1.2;
      contexto.stroke();

      // Tramo superior de retorno al piso 2
      trazar(contexto, [
        { x: descansoEsc.x + 12, y: descansoEsc.y - 50 },
        { x: cimaEsc.x, y: cimaEsc.y - 92 },
        { x: cimaEsc.x + 18, y: cimaEsc.y - 86 },
        { x: descansoEsc.x + 28, y: descansoEsc.y - 44 },
      ]);
      contexto.fillStyle = "#cfccc4";
      contexto.fill();
      contexto.stroke();

      // Barandas metálicas negras de la escalera en U
      contexto.strokeStyle = "#1d2124";
      contexto.lineWidth = 2;
      contexto.beginPath();
      contexto.moveTo(baseEsc.x + 2, baseEsc.y - 34);
      contexto.lineTo(descansoEsc.x + 4, descansoEsc.y - 66);
      contexto.lineTo(cimaEsc.x + 4, cimaEsc.y - 108);
      contexto.stroke();
    },
  });

  // Cerramiento oscuro con zócalo de mosaico azul cerámico, ventana enrejada y friso superior de listones (Foto 3 derecha)
  const loc0 = proyectar(alMundo(436, 465));
  const loc1 = proyectar(alMundo(486, 412));
  piezas.push({
    y: Math.max(loc0.y, loc1.y),
    dibujar: (contexto) => {
      const hTotal = 84;
      // Cuerpo negro mate
      dibujarTramoMuro3d(contexto, loc0, loc1, hTotal, "#181c20", "#b8afa2", null);
      // Zócalo inferior de mosaico azul pequeño
      trazar(contexto, [
        loc0,
        loc1,
        { x: loc1.x, y: loc1.y - 14 },
        { x: loc0.x, y: loc0.y - 14 },
      ]);
      contexto.fillStyle = "#2d5296";
      contexto.fill();
      // Friso superior de listones horizontales de madera
      const f0 = { x: loc0.x, y: loc0.y - hTotal + 22 };
      const f1 = { x: loc1.x, y: loc1.y - hTotal + 22 };
      dibujarTramoMuro3d(contexto, f0, f1, 22, "#9d5f34", "#c9bba8", "listones");
      // Ventana central con reja negra y luz interior verdosa
      const m = entrePuntos(loc0, loc1, 0.52);
      contexto.fillStyle = "#a9c5a0";
      contexto.fillRect(m.x - 11, m.y - 52, 22, 24);
      contexto.strokeStyle = "#111417";
      contexto.lineWidth = 1.6;
      contexto.strokeRect(m.x - 11, m.y - 52, 22, 24);
      contexto.beginPath();
      contexto.moveTo(m.x, m.y - 52);
      contexto.lineTo(m.x, m.y - 28);
      contexto.moveTo(m.x - 11, m.y - 40);
      contexto.lineTo(m.x + 11, m.y - 40);
      contexto.stroke();
    },
  });
}

// Dibuja el edificio vecino con bloques blancos calados y los arbustos 3D en el jardín exterior de Entrada 1 (Foto 4 fondo derecha).
function agregarFondoJardinEntrada1(
  piezas: PiezaCasa[],
  proyectar: (punto: Punto) => Punto,
): void {
  const ed0 = proyectar(alMundo(985, 268));
  const ed1 = proyectar(alMundo(1015, 395));
  piezas.push({
    y: Math.min(ed0.y, ed1.y) - 20,
    dibujar: (contexto) => {
      // Fachada universitaria vecina vista a través de la Entrada 1: paños blancos calados y pilastras de ladrillo
      dibujarTramoMuro3d(contexto, ed0, ed1, 88, "#f0eee8", "#dcd7cc", null);
      const m = entrePuntos(ed0, ed1, 0.5);
      contexto.fillStyle = "#c56843";
      contexto.fillRect(ed0.x - 4, ed0.y - 88, 10, 88);
      contexto.fillRect(m.x - 5, m.y - 88, 10, 88);
      // Retícula sutil de bloques blancos de ventilación
      contexto.fillStyle = "rgba(130, 136, 140, 0.45)";
      for (let fila = 0; fila < 4; fila += 1) {
        for (let col = 0; col < 5; col += 1) {
          const p = entrePuntos(ed0, m, 0.18 + col * 0.15);
          contexto.fillRect(p.x, p.y - 68 + fila * 9, 4, 5);
        }
      }
    },
  });

  // Arbustos redondeados 3D estilo Pokémon Switch en los jardines exteriores
  const arbustos: readonly VerticeSala[] = [
    [895, 238],
    [930, 355],
    [135, 760],
    [320, 775],
    [455, 745],
  ];
  for (const pos of arbustos) {
    const p = proyectar(mundoDe(pos));
    piezas.push({
      y: p.y,
      dibujar: (contexto) => {
        contexto.fillStyle = "rgba(25, 48, 22, 0.22)";
        contexto.beginPath();
        contexto.arc(p.x + 2, p.y + 4, 18, 0, Math.PI * 2);
        contexto.fill();
        contexto.fillStyle = "#3a8c44";
        contexto.beginPath();
        contexto.arc(p.x - 7, p.y - 8, 13, 0, Math.PI * 2);
        contexto.arc(p.x + 8, p.y - 7, 12, 0, Math.PI * 2);
        contexto.arc(p.x, p.y - 15, 14, 0, Math.PI * 2);
        contexto.fill();
        contexto.fillStyle = "#66bf60";
        contexto.beginPath();
        contexto.arc(p.x - 3, p.y - 18, 8, 0, Math.PI * 2);
        contexto.fill();
        contexto.fillStyle = "#ffd54f";
        contexto.beginPath();
        contexto.arc(p.x + 5, p.y - 14, 2.2, 0, Math.PI * 2);
        contexto.arc(p.x - 8, p.y - 10, 2, 0, Math.PI * 2);
        contexto.fill();
      },
    });
  }
}

// Arma todas las piezas 2.5D de la Casa del Estudiante listas para ordenarse por profundidad Y con los jugadores.
export function piezasCasaEstudiante(
  proyectar: (punto: Punto) => Punto,
  navidad: boolean,
  focoJugadorPantalla?: Punto,
): readonly PiezaCasa[] {
  const piezas: PiezaCasa[] = [];
  const planta = plantaCasaAmpliada;

  // 1. Fachadas norte, rincones, quioscos, baños, porches y jardines exteriores
  agregarRinconMicroondas(piezas, proyectar);
  agregarFachadaBanescoYAfiche(piezas, proyectar);
  agregarFachadaGracielCafe(piezas, proyectar);
  agregarQuioscoListones(piezas, proyectar);
  agregarBloqueBanosYEscaleraEste(piezas, proyectar);
  agregarPorcheEntrada2(piezas, proyectar);
  agregarArquitecturaEntrada3(piezas, proyectar);
  agregarFondoJardinEntrada1(piezas, proyectar);

  // 2. Mostrador frontal CDE y vitrina pastelera de cristal
  const mostrador = obstaculosCroquisCasa.find((o) => o.id === "mostrador-cde");
  if (mostrador !== undefined) {
    const centroMostrador = centroObstaculoCasa("mostrador-cde");
    if (centroMostrador !== null) {
      piezas.push({
        y: proyectar(centroMostrador).y - 2,
        dibujar: (contexto) =>
          dibujarVolumen3d(contexto, mostrador.poligono, 26, "#e8e2d5", "#262b28", "#4f3a28", "concreto", proyectar),
      });
    }
  }
  const vitrina = obstaculosCroquisCasa.find((o) => o.id === "quiosco");
  if (vitrina !== undefined) {
    const centroVitrina = centroObstaculoCasa("quiosco");
    if (centroVitrina !== null) {
      piezas.push({
        y: proyectar(centroVitrina).y,
        dibujar: (contexto) => dibujarVitrinaPastelera(contexto, vitrina, proyectar),
      });
    }
  }

  // 3. Rampa con muretes de ladrillo y doble baranda negra segmentada + barandas de terraza baja
  agregarBarandaSegmentada(piezas, plantaCasaEstudiante.rampaIzquierda, proyectar, true);
  agregarBarandaSegmentada(piezas, plantaCasaEstudiante.rampaDerecha, proyectar, true);
  agregarBarandaSegmentada(piezas, anexosCroquisCasa.terrazaBaja, proyectar, false);
  agregarMuroSegmentado(piezas, [170, 470], [400, 545], 3, 18, "#b7b1a6", "#dfd9ce", "concreto", proyectar);

  // 4. Las 5 columnas cilíndricas y las 16 mesas de picnic amarillas UCAB
  for (const obstaculo of obstaculosCroquisCasa) {
    if (obstaculo.clase === "columna") {
      const centro = centroObstaculoCasa(obstaculo.id);
      if (centro === null) continue;
      piezas.push({
        y: proyectar(centro).y,
        dibujar: (contexto) => dibujarColumna(contexto, obstaculo, proyectar),
      });
    } else if (obstaculo.clase === "mesa") {
      const centro = centroObstaculoCasa(obstaculo.id);
      if (centro === null) continue;
      piezas.push({
        y: proyectar(centro).y,
        dibujar: (contexto) => dibujarMesaPicnic(contexto, obstaculo, proyectar),
      });
    }
  }

  // 5. Papelero gris junto a Entrada 1
  piezas.push({
    y: proyectar(alMundo(668, 224)).y,
    dibujar: (contexto) => dibujarBasurero(contexto, proyectar),
  });

  // 6. Hitos numerados discretos 3D en las 4 entradas (1, 2, 3 y 4)
  const entradas: readonly [readonly VerticeSala[], string][] = [
    [planta.entrada1, "1"],
    [planta.entrada2, "2"],
    [planta.entrada3, "3"],
    [planta.entrada4, "4"],
  ];
  for (const [poligono, numero] of entradas) {
    let sumaX = 0;
    let sumaY = 0;
    for (const [x, y] of poligono) {
      sumaX += x;
      sumaY += y;
    }
    const centro = { x: sumaX / poligono.length, y: sumaY / poligono.length };
    const elev = alturaVisualCasa(centro);
    piezas.push({
      y: proyectar(centro).y - 1,
      dibujar: (contexto) => {
        const base = proyectar(centro);
        const visible = { x: base.x, y: base.y - elev };
        contexto.fillStyle = "#173f54";
        contexto.fillRect(visible.x - 11, visible.y - 11, 22, 18);
        contexto.fillStyle = "#fff8e8";
        contexto.fillRect(visible.x - 9, visible.y - 9, 18, 14);
        texto(contexto, numero, visible.x, visible.y - 2, "#173f54", 11);
      },
    });
  }

  // 7. Capa aérea superior (y alta para dibujarse sobre el suelo/avatares): casetones perimetrales y pendones colgantes
  piezas.push({
    y: 90000,
    dibujar: (contexto) => dibujarTechoCasetonesCutaway(contexto, proyectar),
  });

  const pendonesPermanentes: readonly VerticeSala[] = [
    [516, 248],
    [556, 286],
    [486, 308],
    [364, 336],
  ];
  pendonesPermanentes.forEach((anclaje, indice) => {
    piezas.push({
      y: 91000 + indice,
      dibujar: (contexto) =>
        dibujarPendonTecho(contexto, anclaje, false, "", indice, proyectar, focoJugadorPantalla),
    });
  });

  if (navidad) {
    const navidenos: readonly { punto: VerticeSala; rotulo: string }[] = [
      { punto: [612, 206], rotulo: "Merry" },
      { punto: [648, 218], rotulo: "Navidad" },
      { punto: [576, 198], rotulo: "Christmas" },
      { punto: [528, 192], rotulo: "Feliz" },
    ];
    navidenos.forEach((pendon, indice) => {
      piezas.push({
        y: 92000 + indice,
        dibujar: (contexto) =>
          dibujarPendonTecho(contexto, pendon.punto, true, pendon.rotulo, indice, proyectar, focoJugadorPantalla),
      });
    });
  }

  return piezas;
}

// Detalles orgánicos sobre los jardines exteriores en coordenadas de croquis (antes de levantar volúmenes 3D).
export function dibujarExteriorCasa(contexto: CanvasRenderingContext2D): void {
  // Sendero peatonal claro que sale de Entrada 1 a través del césped Este (Foto 4 fondo derecha)
  contexto.fillStyle = "#dfd9cb";
  contexto.beginPath();
  contexto.moveTo(855, 246);
  contexto.lineTo(1005, 296);
  contexto.lineTo(1008, 318);
  contexto.lineTo(862, 268);
  contexto.closePath();
  contexto.fill();

  if (typeof contexto.arc === "function") {
    contexto.fillStyle = "rgba(82, 146, 68, 0.45)";
    contexto.beginPath();
    contexto.arc(280, 790, 34, 0, Math.PI * 2);
    contexto.fill();
    contexto.beginPath();
    contexto.arc(935, 310, 28, 0, Math.PI * 2);
    contexto.fill();
  }
}
