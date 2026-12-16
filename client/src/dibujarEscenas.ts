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
  contexto.lineWidth = grosor;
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

// Referencia lateral para identificar la función de cada área mientras se prepara el arte definitivo.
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

// Conserva las zonas del croquis y añade acabados provisionales hasta recibir fotografías del interior.
function dibujarPlantaCasaEstudiante(
  contexto: CanvasRenderingContext2D,
  escena: EscenaSala,
  ampliada = false,
): void {
  const p = plantaCasaEstudiante;

  contexto.save();
  try {
    contexto.fillStyle = "#bdd7c0";
    contexto.fillRect(0, 0, escena.ancho, escena.alto);
    contexto.fillStyle = "#172c3d";
    contexto.font = "bold 16px sans-serif";
    contexto.textAlign = "center";
    contexto.textBaseline = "middle";
    contexto.fillText(escena.nombre, escena.ancho / 2, 22);

    // Base general del edificio a nivel de suelo.
    pintarFigura(contexto, p.contorno, "#efe4ca", "#9a896d", 3);

    // La textura se recorta al salón; el color base sigue disponible si falla la descarga.
    contexto.save();
    trazar(contexto, p.poligonoTransitable);
    contexto.clip();
    dibujarTexturaSuelo(contexto);
    contexto.restore();

    // Retícula suave en el salón principal para reforzar la lectura del piso a nivel de suelo.
    contexto.strokeStyle = "#d6c9ae";
    contexto.lineWidth = 1;
    for (let x = 340; x <= 710; x += 36) {
      const corte = corteVertical(p.poligonoTransitable, x, 8);
      if (corte !== null) segmento(contexto, corte[0], corte[1]);
    }
    // Las juntas horizontales se recortan al recinto y sugieren baldosas sin alterar el recorrido.
    contexto.save();
    trazar(contexto, p.poligonoTransitable);
    contexto.clip();
    for (let y = 130; y < 510; y += 28) segmento(contexto, [250, y], [740, y]);
    contexto.restore();

    // Franja izquierda "NO": su rayado distingue la zona restringida del suelo transitable.
    pintarFigura(contexto, p.areaNo, "#b8c9a7", "#718a69", 2.5);
    contexto.strokeStyle = "#a5b99b";
    contexto.lineWidth = 2.2;
    for (let x = 132; x <= 388; x += 28) {
      const corte = corteVertical(p.areaNo, x, 6);
      if (corte !== null) segmento(contexto, corte[0], corte[1]);
    }

    // Bloque superior junto a la puerta 1: anexo, Banesco y Cantina (CDE) con mostrador.
    pintarFigura(contexto, p.anexoSuperior, "#cbd8bc", "#8a9a80", 2);
    pintarFigura(contexto, p.banesco, "#d6e0c9", "#8a9a80", 2);
    pintarFigura(contexto, p.cantina, "#e6d2aa", "#ac9878", 2);
    // Estas fachadas son provisionales hasta disponer de fotografías del interior.
    pintarPared(contexto, [409, 123], [459, 139], 28, "#d7c6a7");
    pintarPared(contexto, [459, 139], [541, 162], 30, "#eee0c3");
    pintarPared(contexto, [541, 162], [637, 185], 32, "#efd3a2");
    contexto.strokeStyle = "#a86b32";
    contexto.lineWidth = 5;
    segmento(contexto, p.mostradorCantina[0], p.mostradorCantina[1]);

    // Plataforma intermedia y tres escalones que suben al nivel de suelo.
    pintarFigura(contexto, p.plataforma, "#ddd2b9", "#9c8c70", 2);
    contexto.strokeStyle = "#b3a58c";
    contexto.lineWidth = 2.5;
    for (const avance of [0.58, 0.75, 0.9]) {
      segmento(
        contexto,
        entre([270, 325], [314, 267], avance),
        entre([418, 395], [498, 343], avance),
      );
    }
    contexto.strokeStyle = "#8c7f69";
    contexto.lineWidth = 4;
    segmento(contexto, p.bordeNivelSuelo[0], p.bordeNivelSuelo[1]);

    // Tres escalones que suben desde las entradas 3 y 4 hacia la plataforma.
    pintarFigura(contexto, p.escaleras, "#d5c3a5", "#9c8c70", 2);
    contexto.strokeStyle = "#aa987c";
    contexto.lineWidth = 2.5;
    for (const avance of [0.46, 0.68, 0.88]) {
      segmento(
        contexto,
        entre([240, 365], [270, 325], avance),
        entre([382, 436], [418, 395], avance),
      );
    }

    // Rampa curva delimitada por líneas interlineadas desde el acceso inferior al nivel de suelo.
    trazar(contexto, p.rampaContorno);
    contexto.fillStyle = "#d8ddcb";
    contexto.fill();
    contexto.strokeStyle = "#96a58c";
    contexto.lineWidth = 2.5;
    polilineaInterlineada(contexto, p.rampaIzquierda, 9, 7);
    polilineaInterlineada(contexto, p.rampaDerecha, 9, 7);

    // Marcas suaves de pendiente ascendente a lo largo de la rampa.
    contexto.strokeStyle = "#6b8a78";
    contexto.lineWidth = 1.8;
    for (let paso = 1; paso <= 4; paso += 1) {
      const izq = p.rampaIzquierda[paso];
      const der = p.rampaDerecha[paso];
      if (izq === undefined || der === undefined) continue;
      const medio = entre(izq, der, 0.5);
      const previoIzq = p.rampaIzquierda[paso - 1];
      const previoDer = p.rampaDerecha[paso - 1];
      if (previoIzq === undefined || previoDer === undefined) continue;
      const base = entre(previoIzq, previoDer, 0.5);
      const punta = entre(base, medio, 0.75);
      segmento(contexto, entre(izq, punta, 0.55), punta);
      segmento(contexto, entre(der, punta, 0.55), punta);
    }

    // Baños (B) en la esquina inferior derecha con su vano de entrada abierto al salón.
    pintarFigura(contexto, p.banos, "#d0d9d0", "#8c9a90", 2);
    contexto.strokeStyle = "#d0d9d0";
    contexto.lineWidth = 4;
    segmento(contexto, p.puertaBanos[0], p.puertaBanos[1]);
    contexto.strokeStyle = "#1b3346";
    contexto.lineWidth = 2.5;
    segmento(contexto, p.jambasBanos[0][0], p.jambasBanos[0][1]);
    segmento(contexto, p.jambasBanos[1][0], p.jambasBanos[1][1]);

    // Las cuatro entradas numeradas en sus fachadas correspondientes.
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
      pintarFigura(contexto, poligono, "#fcf6e8", "#1b3346", 2.2);
      const centro = centroPoligono(poligono);
      contexto.fillStyle = "#172c3d";
      contexto.fillText(numero, centro[0], centro[1]);
    }

    // Refuerzo del contorno exterior para acabado limpio en todas las uniones.
    trazar(contexto, p.contorno);
    contexto.strokeStyle = "#8d8069";
    contexto.lineWidth = 2;
    contexto.stroke();

    // Rótulos de cada sección coherentes con la foto del usuario.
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

    if (!ampliada) dibujarLeyendaCasaEstudiante(contexto);
  } finally {
    contexto.restore();
  }
}

// Dibuja los escritorios de Comunicación Social.
function dibujarDetalle(
  contexto: CanvasRenderingContext2D,
  zona: ZonaEscena,
): void {
  // Objetos ilustrados sobre el plano: conservan la geometría y no bloquean el movimiento.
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
      // La retícula sigue la misma pendiente 2:1 del mobiliario renderizado en tres cuartos.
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
