import type { IdSala } from "../../shared/src/catalogoSalas.js";

// Mobiliario de Grab3D, CC0 1.0: https://grab3d.com/sprites/cozy-isometric-furniture/.
// El atlas guarda recortes de modelos 3D proyectados con una cámara común.
let mobiliario: HTMLImageElement | null = null;
let cargaPendiente: Promise<boolean> | null = null;
// Terrazo provisional de Grab3D, CC0: https://grab3d.com/textures/concrete-tiles/cozy-terrazzo/.
let texturaSuelo: HTMLImageElement | null = null;
let cargaSuelo: Promise<boolean> | null = null;

// Descarga el color base del suelo una vez y permite reintentar tras un fallo.
export function cargarTexturaSuelo(): Promise<boolean> {
  if (texturaSuelo !== null) return Promise.resolve(true);
  if (cargaSuelo !== null) return cargaSuelo;
  cargaSuelo = new Promise<boolean>((resolver) => {
    const imagen = new Image();
    imagen.onload = () => { texturaSuelo = imagen; resolver(true); };
    imagen.onerror = () => { cargaSuelo = null; resolver(false); };
    imagen.src = "/client/assets/sueloTerrazo.png";
  });
  return cargaSuelo;
}

// Añade textura a la región ya recortada del salón sin modificar su geometría transitable.
export function dibujarTexturaSuelo(contexto: CanvasRenderingContext2D): void {
  if (texturaSuelo !== null) contexto.drawImage(texturaSuelo, 250, 90, 490, 420);
}

// Permite mantener el mobiliario dibujado de respaldo mientras se descarga el atlas.
export function recursosGraficosListos(): boolean {
  return mobiliario !== null;
}

// Comparte la descarga entre salas y permite reintentar si falla la conexión.
export function cargarRecursosGraficos(): Promise<boolean> {
  if (mobiliario !== null) return Promise.resolve(true);
  if (cargaPendiente !== null) return cargaPendiente;
  cargaPendiente = new Promise<boolean>((resolver) => {
    const imagen = new Image();
    imagen.onload = () => { mobiliario = imagen; resolver(true); };
    imagen.onerror = () => { cargaPendiente = null; resolver(false); };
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

// Cada apoyo usa las coordenadas del suelo para ordenar los muebles con los habitantes.
export interface MuebleSala {
  readonly pieza: keyof typeof piezas;
  readonly x: number;
  readonly y: number;
}

// La ubicación es provisional hasta contrastarla con fotos de las salas reales.
export function mueblesDeSala(salaId: IdSala): readonly MuebleSala[] {
  if (salaId === "casaEstudiante") return [
    { pieza: "mesa", x: 625, y: 321 },
    { pieza: "silla", x: 584, y: 323 },
    { pieza: "planta", x: 690, y: 260 },
    { pieza: "sofa", x: 455, y: 235 },
    { pieza: "estante", x: 410, y: 200 },
    { pieza: "asiento", x: 507, y: 250 },
    { pieza: "silla", x: 665, y: 342 },
  ];
  if (salaId === "comunicacionSocial") return [
    { pieza: "escritorio", x: 100, y: 202 },
    { pieza: "escritorio", x: 330, y: 202 },
    { pieza: "escritorio", x: 100, y: 380 },
    { pieza: "escritorio", x: 330, y: 380 },
    { pieza: "silla", x: 135, y: 223 },
    { pieza: "silla", x: 365, y: 223 },
    { pieza: "silla", x: 135, y: 401 },
    { pieza: "silla", x: 365, y: 401 },
    { pieza: "planta", x: 434, y: 102 },
    { pieza: "mesa", x: 780, y: 405 },
    { pieza: "silla", x: 733, y: 424 },
    { pieza: "planta", x: 914, y: 333 },
  ];
  return [];
}

// Dibuja una pieza en su punto de apoyo; si la imagen no cargó conserva la escena base.
export function dibujarMobiliario(
  contexto: CanvasRenderingContext2D,
  pieza: keyof typeof piezas,
  x: number,
  y: number,
): void {
  if (mobiliario === null) return;
  const [origenX, origenY, ancho, alto, ajusteX, ajusteY] = piezas[pieza];
  contexto.drawImage(mobiliario, origenX, origenY, ancho, alto, x + ajusteX, y + ajusteY, ancho, alto);
}
