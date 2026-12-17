import type { IdSala } from "../../shared/src/catalogoSalas.js";
import type { Punto } from "../../shared/src/movimiento.js";

// Mobiliario de Grab3D, CC0 1.0: https://grab3d.com/sprites/cozy-isometric-furniture/.
// El atlas guarda recortes de modelos 3D proyectados con una cámara común.
let mobiliario: HTMLImageElement | null = null;
let cargaPendiente: Promise<boolean> | null = null;
// Terrazo provisional de Grab3D, CC0: https://grab3d.com/textures/concrete-tiles/cozy-terrazzo/.
let texturaSuelo: HTMLImageElement | null = null;
let cargaSuelo: Promise<boolean> | null = null;

// Materiales seamless estilizados 3D y base CC0 para la Casa del Estudiante.
const materialesCasa = {
  terrazo: null as HTMLImageElement | null,
  terrazoOscuro: null as HTMLImageElement | null,
  ladrillo: null as HTMLImageElement | null,
  celosia: null as HTMLImageElement | null,
  concreto: null as HTMLImageElement | null,
  caseton: null as HTMLImageElement | null,
  madera: null as HTMLImageElement | null,
  listones: null as HTMLImageElement | null,
  cesped: null as HTMLImageElement | null,
  tela: null as HTMLImageElement | null,
};

const fachadasCasa = {
  graciel: null as HTMLImageElement | null,
  banesco: null as HTMLImageElement | null,
  quiosco: null as HTMLImageElement | null,
};

let atlasObjetosCasa: HTMLImageElement | null = null;
let cargaMateriales: Promise<boolean> | null = null;

export type NombreMaterialCasa = keyof typeof materialesCasa;
export type NombreFachadaCasa = keyof typeof fachadasCasa;

const archivoMaterial: Record<NombreMaterialCasa, string> = {
  terrazo: "/client/assets/terrazo3d.jpg",
  terrazoOscuro: "/client/assets/terrazoOscuro3d.jpg",
  ladrillo: "/client/assets/ladrillo3d.jpg",
  celosia: "/client/assets/celosia3d.jpg",
  concreto: "/client/assets/concreto3d.jpg",
  caseton: "/client/assets/concreto3d.jpg",
  madera: "/client/assets/madera.jpg",
  listones: "/client/assets/listones3d.jpg",
  cesped: "/client/assets/cesped3d.jpg",
  tela: "/client/assets/tela.jpg",
};

const archivoFachada: Record<NombreFachadaCasa, string> = {
  graciel: "/client/assets/fachadaGraciel3d.jpg",
  banesco: "/client/assets/fachadaBanesco3d.jpg",
  quiosco: "/client/assets/fachadaQuiosco3d.jpg",
};

// Recortes [x, y, ancho, alto] del atlas transparente objetosCasa3d.png.
const recortesObjetosCasa = {
  mesa: [8, 8, 220, 150],
  vitrina: [236, 8, 106, 120],
  papelero: [350, 8, 73, 96],
  matera: [431, 8, 106, 120],
} as const;

export type NombreObjetoCasa3d = keyof typeof recortesObjetosCasa;

// En el plano el contexto ya está escalado por factorMundoCasa; en pantalla se dibuja en píxeles visibles.
const escalaPlano: Record<NombreMaterialCasa, number> = {
  terrazo: 0.16,
  terrazoOscuro: 0.16,
  ladrillo: 0.09,
  celosia: 0.12,
  concreto: 0.16,
  caseton: 0.12,
  madera: 0.1,
  listones: 0.11,
  cesped: 0.18,
  tela: 0.08,
};

const escalaPantalla: Record<NombreMaterialCasa, number> = {
  terrazo: 0.24,
  terrazoOscuro: 0.24,
  ladrillo: 0.16,
  celosia: 0.17,
  concreto: 0.28,
  caseton: 0.22,
  madera: 0.22,
  listones: 0.25,
  cesped: 0.24,
  tela: 0.3,
};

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

function cargarImagen(ruta: string, alCargar: (imagen: HTMLImageElement) => void): Promise<boolean> {
  return new Promise<boolean>((resolver) => {
    const imagen = new Image();
    imagen.onload = () => {
      alCargar(imagen);
      resolver(true);
    };
    imagen.onerror = () => resolver(false);
    imagen.src = ruta;
  });
}

// Descarga texturas 3D, fachadas ilustradas y el atlas de objetos 3D de la Casa del Estudiante.
export function cargarMaterialesCasa(): Promise<boolean> {
  const nombresMat = Object.keys(archivoMaterial) as NombreMaterialCasa[];
  const nombresFac = Object.keys(archivoFachada) as NombreFachadaCasa[];
  const todoCargado =
    nombresMat.every((nombre) => materialesCasa[nombre] !== null) &&
    nombresFac.every((nombre) => fachadasCasa[nombre] !== null) &&
    atlasObjetosCasa !== null;
  if (todoCargado) return Promise.resolve(true);
  if (cargaMateriales !== null) return cargaMateriales;

  const tareas: Promise<boolean>[] = [
    ...nombresMat.map((nombre) =>
      materialesCasa[nombre] !== null
        ? Promise.resolve(true)
        : cargarImagen(archivoMaterial[nombre], (img) => { materialesCasa[nombre] = img; }),
    ),
    ...nombresFac.map((nombre) =>
      fachadasCasa[nombre] !== null
        ? Promise.resolve(true)
        : cargarImagen(archivoFachada[nombre], (img) => { fachadasCasa[nombre] = img; }),
    ),
    atlasObjetosCasa !== null
      ? Promise.resolve(true)
      : cargarImagen("/client/assets/objetosCasa3d.png", (img) => { atlasObjetosCasa = img; }),
  ];

  cargaMateriales = Promise.all(tareas).then((resultados) => {
    const listo = resultados.every(Boolean);
    if (!listo) cargaMateriales = null;
    return listo;
  });
  return cargaMateriales;
}

// Rellena el rectángulo con el material repetido. Devuelve false si la imagen aún no llegó.
export function rellenarMaterial(
  contexto: CanvasRenderingContext2D,
  nombre: NombreMaterialCasa,
  x: number,
  y: number,
  ancho: number,
  alto: number,
  espacio: "plano" | "pantalla" = "plano",
): boolean {
  const imagen = materialesCasa[nombre];
  if (imagen === null || typeof contexto.createPattern !== "function" || ancho <= 0 || alto <= 0) return false;
  const patron = contexto.createPattern(imagen, "repeat");
  if (patron === null) return false;
  const escala = espacio === "pantalla" ? escalaPantalla[nombre] : escalaPlano[nombre];
  if (typeof patron.setTransform === "function" && typeof DOMMatrix === "function") {
    patron.setTransform(new DOMMatrix().scale(escala, escala));
  }
  contexto.save();
  contexto.fillStyle = patron;
  contexto.fillRect(x, y, ancho, alto);
  contexto.restore();
  return true;
}

// Proyecta un tramo [u0, u1] de una fachada 3D ortogonal sobre la cara inclinada de un muro en pantalla.
export function dibujarTramoFachadaCasa(
  contexto: CanvasRenderingContext2D,
  fachada: NombreFachadaCasa,
  sueloDesde: Punto,
  sueloHasta: Punto,
  altura: number,
  u0 = 0,
  u1 = 1,
): boolean {
  const imagen = fachadasCasa[fachada];
  if (
    imagen === null ||
    typeof contexto.transform !== "function" ||
    typeof contexto.drawImage !== "function" ||
    altura <= 0 ||
    u1 <= u0
  ) {
    return false;
  }
  const anchoImagen = imagen.naturalWidth || imagen.width || 640;
  const altoImagen = imagen.naturalHeight || imagen.height || 480;
  const sx = anchoImagen * u0;
  const sw = Math.max(1, anchoImagen * (u1 - u0));
  const dx = sueloHasta.x - sueloDesde.x;
  const dy = sueloHasta.y - sueloDesde.y;
  if (Math.hypot(dx, dy) < 0.5) return false;

  contexto.save();
  contexto.transform(dx / sw, dy / sw, 0, altura / altoImagen, sueloDesde.x, sueloDesde.y - altura);
  contexto.drawImage(imagen, sx, 0, sw, altoImagen, 0, 0, sw, altoImagen);
  contexto.restore();
  return true;
}

// Proyecta un material repetido con inclinación paralela al muro 3/4 para que ladrillos y celosías sigan la perspectiva.
export function rellenarMuroInclinado(
  contexto: CanvasRenderingContext2D,
  material: NombreMaterialCasa,
  sueloDesde: Punto,
  sueloHasta: Punto,
  altura: number,
): boolean {
  const imagen = materialesCasa[material];
  if (
    imagen === null ||
    typeof contexto.createPattern !== "function" ||
    typeof contexto.transform !== "function" ||
    altura <= 0
  ) {
    return false;
  }
  const largo = Math.hypot(sueloHasta.x - sueloDesde.x, sueloHasta.y - sueloDesde.y);
  if (largo < 1) return false;
  const patron = contexto.createPattern(imagen, "repeat");
  if (patron === null) return false;
  const escala = escalaPantalla[material];
  if (typeof patron.setTransform === "function" && typeof DOMMatrix === "function") {
    patron.setTransform(new DOMMatrix().scale(escala, escala));
  }
  contexto.save();
  contexto.transform(
    (sueloHasta.x - sueloDesde.x) / largo,
    (sueloHasta.y - sueloDesde.y) / largo,
    0,
    1,
    sueloDesde.x,
    sueloDesde.y - altura,
  );
  contexto.fillStyle = patron;
  contexto.fillRect(0, 0, largo, altura);
  contexto.restore();
  return true;
}

// Dibuja un objeto 3D recortado del atlas transparente de Casa del Estudiante centrado sobre su apoyo.
export function dibujarObjetoCasa3d(
  contexto: CanvasRenderingContext2D,
  objeto: NombreObjetoCasa3d,
  x: number,
  y: number,
  anchoDestino: number,
  altoDestino: number,
  desplazarY = 0,
): boolean {
  if (atlasObjetosCasa === null || typeof contexto.drawImage !== "function") return false;
  const [sx, sy, sw, sh] = recortesObjetosCasa[objeto];
  contexto.drawImage(
    atlasObjetosCasa,
    sx,
    sy,
    sw,
    sh,
    x - anchoDestino / 2,
    y - altoDestino + desplazarY,
    anchoDestino,
    altoDestino,
  );
  return true;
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

// La Casa del Estudiante dibuja su propio catálogo 3D; este atlas es de Comunicación Social.
export function mueblesDeSala(salaId: IdSala): readonly MuebleSala[] {
  if (salaId === "casaEstudiante") return [];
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
