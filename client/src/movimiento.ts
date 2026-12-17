import { altoMundoCasa, altoSala, anchoMundoCasa, anchoSala } from "../../shared/src/dimensionesSalas.js";
import type { Punto } from "../../shared/src/movimiento.js";
import { textoAMensaje } from "../../shared/src/mensaje.js";
export { siguientePaso } from "../../shared/src/movimiento.js";

// Guarda únicamente información visual de un estudiante remoto, sin modificar su posición en red.
export interface AnimacionRemota {
  readonly direccion: Punto;
  readonly ultimoMovimiento: number;
}

// Margen visual para tolerar retrasos entre mensajes de movimiento enviados cada 50 ms.
const margenMovimientoMs = 350;

// Matriz compartida por el lienzo y los clics; su encuadre mantiene los extremos dentro de 960 × 540.
export const proyeccionSala = { a: 0.82, b: 0.123, c: -0.205, d: 0.615, x: 115, y: 30 } as const;

// Acerca la Casa en la misma inclinación 3/4. Con factorMundoCasa = 5 ofrece amplitud visual sin perder detalle.
export const escalaVistaCasa = 0.88;

// Proyecta un punto de la Casa alrededor de la cámara, en píxeles del lienzo.
export function proyectarPuntoCasa(punto: Punto, camara: Punto): Punto {
  const matriz = proyeccionSala;
  const sueloX = matriz.a * punto.x + matriz.c * punto.y;
  const sueloY = matriz.b * punto.x + matriz.d * punto.y;
  const camaraX = matriz.a * camara.x + matriz.c * camara.y;
  const camaraY = matriz.b * camara.x + matriz.d * camara.y;
  return {
    x: (sueloX - camaraX) * escalaVistaCasa + anchoSala / 2,
    y: (sueloY - camaraY) * escalaVistaCasa + altoSala / 2,
  };
}

// Deshace la cámara y la inclinación para que el clic vuelva al plano que usa el servidor.
export function desproyectarPuntoCasa(punto: Punto, camara: Punto): Punto {
  const matriz = proyeccionSala;
  const sueloX = (punto.x - anchoSala / 2) / escalaVistaCasa + matriz.a * camara.x + matriz.c * camara.y;
  const sueloY = (punto.y - altoSala / 2) / escalaVistaCasa + matriz.b * camara.x + matriz.d * camara.y;
  const determinante = matriz.a * matriz.d - matriz.b * matriz.c;
  return {
    x: (matriz.d * sueloX - matriz.c * sueloY) / determinante,
    y: (matriz.a * sueloY - matriz.b * sueloX) / determinante,
  };
}

// Proyecta las coordenadas de Comunicación Social a una vista inclinada, manteniendo el suelo lógico.
export function proyectarPuntoSala(punto: Punto): Punto {
  const matriz = proyeccionSala;
  return { x: matriz.a * punto.x + matriz.c * punto.y + matriz.x, y: matriz.b * punto.x + matriz.d * punto.y + matriz.y };
}

// Deshace la proyección para que los clics lleguen a las reglas existentes de movimiento.
export function desproyectarPuntoSala(punto: Punto): Punto {
  const matriz = proyeccionSala;
  const x = punto.x - matriz.x;
  const y = punto.y - matriz.y;
  const determinante = matriz.a * matriz.d - matriz.b * matriz.c;
  return { x: (matriz.d * x - matriz.c * y) / determinante, y: (matriz.a * y - matriz.b * x) / determinante };
}

// Conserva la última orientación y olvida a quienes ya no están en la sala.
export function actualizarAnimacionesRemotas(
  anteriores: Readonly<Record<string, Punto>>,
  actuales: Readonly<Record<string, Punto>>,
  animaciones: Readonly<Record<string, AnimacionRemota>>,
  instante: number,
): Readonly<Record<string, AnimacionRemota>> {
  const resultado: Record<string, AnimacionRemota> = {};
  for (const [jugadorId, posicion] of Object.entries(actuales)) {
    const anterior = anteriores[jugadorId];
    const existente = animaciones[jugadorId];
    if (anterior !== undefined && (posicion.x !== anterior.x || posicion.y !== anterior.y)) {
      resultado[jugadorId] = {
        direccion: { x: posicion.x - anterior.x, y: posicion.y - anterior.y },
        ultimoMovimiento: instante,
      };
    } else {
      resultado[jugadorId] = existente ?? { direccion: { x: 0, y: 1 }, ultimoMovimiento: Number.NEGATIVE_INFINITY };
    }
  }
  return resultado;
}

// Transcurrido el margen entre mensajes, detiene los pies sin perder la orientación.
export function pasoRemoto(animacion: AnimacionRemota | undefined, instante: number): number {
  if (animacion === undefined || instante - animacion.ultimoMovimiento > margenMovimientoMs || instante < animacion.ultimoMovimiento) return 0;
  return Math.sin(instante / 100) * 3;
}

// Convierte un clic visible en destino interior, limitado al lienzo de cualquiera de las salas.
export function destinoDesdeClic(clientX: number, clientY: number, rectangulo: DOMRect): Punto {
  if (rectangulo.width <= 0 || rectangulo.height <= 0 || ![clientX, clientY, rectangulo.left, rectangulo.top, rectangulo.width, rectangulo.height].every(Number.isFinite)) {
    throw new RangeError("El rectángulo y el clic deben tener medidas válidas.");
  }
  return {
    x: Math.max(0, Math.min(anchoSala, (clientX - rectangulo.left) * anchoSala / rectangulo.width)),
    y: Math.max(0, Math.min(altoSala, (clientY - rectangulo.top) * altoSala / rectangulo.height)),
  };
}

// Conserva los avisos de una sala para que la integración pueda dibujar a sus ocupantes.
export function actualizarPosiciones(posiciones: Readonly<Record<string, Punto>>, texto: string, salaId: string): Readonly<Record<string, Punto>> {
  const mensaje = textoAMensaje(texto);
  if (mensaje === null || mensaje.salaId !== salaId) return posiciones;
  if (mensaje.tipo === "salirSala") {
    const copia = { ...posiciones };
    delete copia[mensaje.origen];
    return copia;
  }
  if (mensaje.tipo !== "mover" || mensaje.carga === null || typeof mensaje.carga !== "object") return posiciones;
  const punto = mensaje.carga as Record<string, unknown>;
  if (typeof punto.x !== "number" || typeof punto.y !== "number" || !Number.isFinite(punto.x) || !Number.isFinite(punto.y) || punto.x < 0 || punto.x > anchoMundoCasa || punto.y < 0 || punto.y > altoMundoCasa) return posiciones;
  return { ...posiciones, [mensaje.origen]: { x: punto.x, y: punto.y } };
}
