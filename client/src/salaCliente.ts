import {
  aparienciaInicial,
  type AparienciaAvatar,
  type RopaAvatar,
} from "../../shared/src/apariencia.js";
import type { IdSala } from "../../shared/src/catalogoSalas.js";
import type { GestoEmote } from "../../shared/src/contratoServidor.js";
import {
  ajustarDestinoCasaEstudiante,
  altoSala,
  anchoSala,
  escenaCasaEstudiante,
  escenaComunicacionSocial,
  type EscenaSala,
} from "../../shared/src/dimensionesSalas.js";
import {
  abrirMinijuegoDesdeGuia,
  conectarResultadoVerificable,
  guiaCasaEstudiante,
  guiaComunicacionSocial,
  type AperturaMinijuego,
  type ConexionAcreditacion,
  type EvidenciaAcreditacion,
} from "../../shared/src/guias.js";
import type { ResultadoRonda } from "../../shared/src/motorDecisiones.js";
import type { Punto } from "../../shared/src/movimiento.js";
import { dibujarEscena } from "./dibujarEscenas.js";
import {
  destinoDesdeClic,
  siguientePaso,
} from "./movimiento.js";

/**
- Habitante de una sala jugable. El guía abre el minijuego; el resto solo orienta y nadie corta el paso.
 */
export interface NpcSala {
  readonly id: string;
  readonly nombre: string;
  readonly posicion: Punto;
  readonly dialogos: readonly string[];
  readonly indiceDialogo: number;
  readonly dialogoVisible: boolean;
  readonly dentroDeRango: boolean;
  readonly esGuia: boolean;
}

/**
- Conserva el estado inmutable del avatar, de los NPC de la sala y del minijuego que el guía abrió.
 */
export interface EstadoSalaLocal {
  readonly salaId: IdSala;
  readonly posicion: Punto;
  readonly destino: Punto;
  readonly npcs: readonly NpcSala[];
  readonly minijuegoAbierto: AperturaMinijuego | null;
}

/**
- Define cuántos píxeles avanza el avatar en cada actualización visual.
 */
const avanceAvatar = 6;

/**
- Define el radio visible del avatar local sobre Canvas 2D.
 */
const radioAvatar = 14;

/**
- Define el radio visible del NPC en Canvas 2D.
 */
const radioNpc = 15;

/**
- Define la distancia en píxeles para activar el diálogo al hacer clic sobre el NPC.
 */
const radioClicNpc = 28;

/**
- Define la distancia en píxeles para mostrar saludo al pasar cerca sin detener el paso.
 */
const rangoProximidadNpc = 58;

/**
- Usuario y aspecto con los que la sala reconoce a un estudiante conectado.
 */
export interface AspectoConectado {
  readonly nombre: string;
  readonly apariencia: AparienciaAvatar;
}

/**
- Color de la prenda, distinto de la paleta de piel, para que la ropa se lea en el avatar.
 */
const colorRopa: Record<RopaAvatar, string> = {
  camiseta: "#2563eb",
  camisa: "#f8fafc",
  uniforme: "#166534",
};

/**
- Define el borde del avatar y del NPC para mantener contraste con las escenas.
 */
const bordeAvatar = "#ffffff";

/**
- Color del guía, para distinguirlo de quien solo da indicaciones en la misma sala.
 */
const colorGuia = "#0f766e";

/**
- Color de un NPC que orienta al visitante y no abre el minijuego de la sala.
 */
const colorHabitante = "#b45309";

/**
- Guía de Comunicación Social, en redacción y fuera del punto de aparición.
 */
const npcComunicacionSocial: NpcSala = {
  id: guiaComunicacionSocial.id,
  nombre: guiaComunicacionSocial.nombre,
  posicion: { x: 230, y: 150 },
  dialogos: guiaComunicacionSocial.dialogos,
  indiceDialogo: 0,
  dialogoVisible: false,
  dentroDeRango: false,
  esGuia: true,
};

/**
- Locutora de la cabina. Da instrucciones al acercarse y deja cruzar hacia el estudio.
 */
const npcCabinaComunicacion: NpcSala = {
  id: "npc-lucia",
  nombre: "Lucía",
  posicion: { x: 582, y: 158 },
  dialogos: [
    "Soy Lucía, de la cabina. Acércate: el paso sigue libre.",
    "Puedes cruzar entre nosotros. Ningún NPC detiene al avatar.",
    "Valeria, en redacción, es la guía del contraste de la noticia.",
  ],
  indiceDialogo: 0,
  dialogoVisible: false,
  dentroDeRango: false,
  esGuia: false,
};

/**
- Habitantes de Comunicación Social: la guía en redacción y la locutora en la cabina.
 */
const npcsComunicacionSocial: readonly NpcSala[] = [
  npcComunicacionSocial,
  npcCabinaComunicacion,
];

/**
- Guía de la Casa del Estudiante, frente al mostrador de la cantina CDE y junto a la entrada 1.
 */
const npcCasaEstudiante: NpcSala = {
  id: guiaCasaEstudiante.id,
  nombre: guiaCasaEstudiante.nombre,
  posicion: { x: 582, y: 188 },
  dialogos: guiaCasaEstudiante.dialogos,
  indiceDialogo: 0,
  dialogoVisible: false,
  dentroDeRango: false,
  esGuia: true,
};

/**
 * Habitante de planta baja: orienta sobre escaleras, plataforma, rampa y cantina CDE sin abrir el reto.
 */
const npcPlantaCasa: NpcSala = {
  id: "npc-sofia",
  nombre: "Sofía",
  posicion: { x: 626, y: 318 },
  dialogos: [
    "Soy Sofía. Por puertas 3 y 4 subes 3 escalones rojos, plataforma azul y otros 3.",
    "También llegas por la rampa interlineada; desde allí todo está a nivel de suelo.",
    "Junto a Banesco y la puerta 1 está la cantina CDE; allí te espera Mateo.",
  ],
  indiceDialogo: 0,
  dialogoVisible: false,
  dentroDeRango: false,
  esGuia: false,
};

/**
 * Habitantes de la Casa del Estudiante: el guía en la cantina y Sofía en la planta baja.
 */
const npcsCasaEstudiante: readonly NpcSala[] = [
  npcCasaEstudiante,
  npcPlantaCasa,
];

/**
- Calcula la distancia euclidiana entre dos puntos de la sala.
 */
function distanciaEntrePuntos(origen: Punto, destino: Punto): number {
  return Math.hypot(destino.x - origen.x, destino.y - origen.y);
}

/**
- Localiza la escena correspondiente a una de las dos salas habilitadas.
 */
export function buscarEscenaSala(
  salaId: IdSala,
): EscenaSala | null {
  if (salaId === "comunicacionSocial") {
    return escenaComunicacionSocial;
  }

  if (salaId === "casaEstudiante") {
    return escenaCasaEstudiante;
  }

  return null;
}

/**
- Comprueba si una zona dispone de una escena jugable implementada.
 */
export function salaTieneEscena(
  salaId: IdSala,
): boolean {
  return buscarEscenaSala(salaId) !== null;
}

/**
- Crea el estado inicial del jugador y de los NPC, con el avatar en el centro de la sala.
 */
export function crearEstadoSalaLocal(
  salaId: IdSala,
): EstadoSalaLocal {
  if (!salaTieneEscena(salaId)) {
    throw new Error("La sala indicada no tiene una escena disponible.");
  }

  const posicionInicial: Punto = {
    x: anchoSala / 2,
    y: altoSala / 2,
  };

  const npcsIniciales =
    salaId === "comunicacionSocial"
      ? npcsComunicacionSocial
      : npcsCasaEstudiante;

  return {
    salaId,
    posicion: posicionInicial,
    destino: posicionInicial,
    npcs: npcsIniciales,
    minijuegoAbierto: null,
  };
}

/**
- Localiza al NPC bajo el clic. Si no hay nadie, el avatar sigue hacia ese punto del suelo.
 */
function npcAlcanzadoPorClic(
  npcs: readonly NpcSala[],
  destino: Punto,
): NpcSala | null {
  let elegido: NpcSala | null = null;
  let mejorDistancia = radioClicNpc;
  for (const npc of npcs) {
    const distancia = distanciaEntrePuntos(npc.posicion, destino);
    if (distancia <= mejorDistancia) {
      mejorDistancia = distancia;
      elegido = npc;
    }
  }
  return elegido;
}

/**
- Muestra el diálogo al pulsar un NPC y avanza sus instrucciones sin abrir el juego de otro.
 */
function dialogoTrasClic(
  npc: NpcSala,
  abrioMinijuego: boolean,
): NpcSala {
  const ultimoDialogo = npc.dialogos.length - 1;
  const siguienteIndice =
    npc.dialogoVisible && !abrioMinijuego
      ? Math.min(npc.indiceDialogo + 1, ultimoDialogo)
      : npc.indiceDialogo;
  return {
    ...npc,
    indiceDialogo: siguienteIndice,
    dialogoVisible: true,
  };
}

/**
- Reemplaza el destino del avatar. El clic habla con un NPC y el suelo sigue transitable.
 */
export function establecerDestinoSala(
  estado: EstadoSalaLocal,
  destino: Punto,
): EstadoSalaLocal {
  const pulsado = npcAlcanzadoPorClic(estado.npcs, destino);
  const apertura = abrirMinijuegoDesdeGuia(
    estado.salaId,
    pulsado?.esGuia === true,
    pulsado?.dialogoVisible === true,
    pulsado?.indiceDialogo ?? 0,
  );
  const npcs =
    pulsado === null
      ? estado.npcs
      : estado.npcs.map((npc) =>
          npc.id === pulsado.id ? dialogoTrasClic(pulsado, apertura !== null) : npc,
        );

  const destinoAjustado =
    estado.salaId === "casaEstudiante"
      ? ajustarDestinoCasaEstudiante(destino)
      : { x: destino.x, y: destino.y };

  return {
    ...estado,
    destino: destinoAjustado,
    minijuegoAbierto: apertura ?? estado.minijuegoAbierto,
    npcs,
  };
}

/**
- Entrega el resultado del minijuego abierto a la acreditación. No suma monedas en la sala.
 */
export function entregarResultadoDeLaGuia<Respuesta>(
  estado: EstadoSalaLocal,
  resultado: ResultadoRonda,
  partidaId: string,
  acreditar: (evidencia: EvidenciaAcreditacion) => Respuesta,
): ConexionAcreditacion<Respuesta> {
  if (estado.minijuegoAbierto === null) {
    return { conectado: false, motivo: "noVerificable" };
  }
  return conectarResultadoVerificable(
    estado.minijuegoAbierto,
    resultado,
    partidaId,
    acreditar,
  );
}

/**
- Avanza al avatar y hace que cada NPC muestre sus instrucciones al acercarse, sin frenar el paso.
 */
export function avanzarSalaLocal(
  estado: EstadoSalaLocal,
): EstadoSalaLocal {
  const nuevaPosicion = siguientePaso(
    estado.posicion,
    estado.destino,
    avanceAvatar,
  );
  let cambio = false;
  const npcs = estado.npcs.map((npc) => {
    const cerca =
      distanciaEntrePuntos(npc.posicion, nuevaPosicion) <= rangoProximidadNpc;
    if (cerca === npc.dentroDeRango) {
      return npc;
    }
    cambio = true;
    return {
      ...npc,
      dentroDeRango: cerca,
      dialogoVisible: cerca,
    };
  });

  return {
    ...estado,
    posicion: nuevaPosicion,
    npcs: cambio ? npcs : estado.npcs,
  };
}

/**
- Convierte un clic visible del canvas en un destino interior de la sala.
 */
export function obtenerDestinoSalaDesdeEvento(
  evento: MouseEvent,
  canvas: HTMLCanvasElement,
): Punto {
  return destinoDesdeClic(
    evento.clientX,
    evento.clientY,
    canvas.getBoundingClientRect(),
  );
}

/**
- Dibuja un NPC, el aro que marca la cercanía y el globo con su instrucción.
 */
function dibujarNpc(
  contexto: CanvasRenderingContext2D,
  npc: NpcSala,
): void {
  const color = npc.esGuia ? colorGuia : colorHabitante;
  contexto.save();

  if (npc.dentroDeRango) {
    contexto.beginPath();
    contexto.arc(npc.posicion.x, npc.posicion.y, radioNpc + 8, 0, Math.PI * 2);
    contexto.strokeStyle = color;
    contexto.lineWidth = 2;
    contexto.stroke();
  }

  contexto.beginPath();
  contexto.arc(npc.posicion.x, npc.posicion.y, radioNpc, 0, Math.PI * 2);
  contexto.fillStyle = color;
  contexto.fill();
  contexto.strokeStyle = bordeAvatar;
  contexto.lineWidth = 3;
  contexto.stroke();

  contexto.font = "12px sans-serif";
  contexto.textAlign = "center";
  contexto.textBaseline = "top";
  contexto.fillStyle = "#172c3d";
  contexto.fillText(npc.nombre, npc.posicion.x, npc.posicion.y + radioNpc + 4);

  if (npc.dialogoVisible) {
    const texto = npc.dialogos[npc.indiceDialogo] ?? "";
    const anchoGlobo = Math.min(460, Math.max(220, texto.length * 6.2));
    const altoGlobo = 34;
    const xGlobo = Math.max(12, Math.min(anchoSala - anchoGlobo - 12, npc.posicion.x - anchoGlobo / 2));
    const yGlobo = Math.max(8, npc.posicion.y - radioNpc - altoGlobo - 10);

    contexto.fillStyle = "#ffffff";
    contexto.fillRect(xGlobo, yGlobo, anchoGlobo, altoGlobo);
    contexto.strokeStyle = color;
    contexto.lineWidth = 2;
    contexto.strokeRect(xGlobo, yGlobo, anchoGlobo, altoGlobo);

    contexto.fillStyle = "#172c3d";
    contexto.textBaseline = "middle";
    contexto.fillText(texto, xGlobo + anchoGlobo / 2, yGlobo + altoGlobo / 2);
  }

  contexto.restore();
}

/**
- Dibuja piel, ropa y accesorio del estudiante sobre la escena actual.
 */
function dibujarAvatar(
  contexto: CanvasRenderingContext2D,
  posicion: Punto,
  apariencia: AparienciaAvatar,
): void {
  contexto.save();

  if (apariencia.accesorio === "mochila") {
    contexto.fillStyle = "#7c4a2d";
    contexto.fillRect(posicion.x - radioAvatar - 6, posicion.y - 4, 8, 16);
  }

  contexto.beginPath();
  contexto.arc(posicion.x, posicion.y + 4, radioAvatar - 2, 0, Math.PI * 2);
  contexto.fillStyle = colorRopa[apariencia.ropa];
  contexto.fill();
  contexto.strokeStyle = bordeAvatar;
  contexto.lineWidth = 2;
  contexto.stroke();

  contexto.beginPath();
  contexto.arc(posicion.x, posicion.y - 6, 8, 0, Math.PI * 2);
  contexto.fillStyle = apariencia.color;
  contexto.fill();
  contexto.stroke();

  if (apariencia.accesorio === "gorra") {
    contexto.fillStyle = "#1e293b";
    contexto.beginPath();
    contexto.arc(posicion.x, posicion.y - 8, 8, Math.PI, 0);
    contexto.fill();
  }

  if (apariencia.accesorio === "gafas") {
    contexto.strokeStyle = "#172c3d";
    contexto.lineWidth = 1.5;
    contexto.beginPath();
    contexto.arc(posicion.x - 3, posicion.y - 6, 2.2, 0, Math.PI * 2);
    contexto.stroke();
    contexto.beginPath();
    contexto.arc(posicion.x + 3, posicion.y - 6, 2.2, 0, Math.PI * 2);
    contexto.stroke();
  }

  contexto.restore();
}

// Palabra visible bajo el avatar cuando la sala recibe saludar, bailar o sentarse.
const rotuloGesto: Record<GestoEmote, string> = {
  saludar: "Saluda",
  bailar: "Baila",
  sentarse: "Sentado",
};

// Separa el gesto del usuario y de la línea de ropa para que no se pisen.
const separacionRotulo = 32;

// Resume ropa y accesorio en una línea legible bajo el usuario.
function textoEspecificaciones(apariencia: AparienciaAvatar): string {
  if (apariencia.accesorio === "ninguno") {
    return apariencia.ropa;
  }
  return `${apariencia.ropa}, ${apariencia.accesorio}`;
}

// Escribe el usuario y su aspecto bajo el avatar mientras se desplaza por la sala.
function dibujarRotuloJugador(
  contexto: CanvasRenderingContext2D,
  posicion: Punto,
  aspecto: AspectoConectado,
): void {
  const visible = aspecto.nombre.trim();
  if (visible.length === 0) {
    return;
  }

  contexto.save();
  contexto.font = "12px sans-serif";
  contexto.fillStyle = "#172c3d";
  contexto.textAlign = "center";
  contexto.textBaseline = "top";
  contexto.fillText(visible, posicion.x, posicion.y + radioAvatar + 4);
  contexto.fillText(
    textoEspecificaciones(aspecto.apariencia),
    posicion.x,
    posicion.y + radioAvatar + 18,
  );
  contexto.restore();
}

// Devuelve el aspecto conocido de un estudiante conectado, si la sala ya lo recibió.
function aspectoDe(
  aspectos: Readonly<Record<string, AspectoConectado>>,
  jugadorId: string | undefined,
): AspectoConectado | undefined {
  if (jugadorId === undefined) {
    return undefined;
  }

  const aspecto = aspectos[jugadorId];
  if (aspecto === undefined || aspecto.nombre.trim().length === 0) {
    return undefined;
  }

  return aspecto;
}

// Escribe el gesto bajo el avatar para que no tape la burbuja del chat ni el nombre.
function dibujarGesto(
  contexto: CanvasRenderingContext2D,
  posicion: Punto,
  gesto: GestoEmote,
  bajoNombre = false,
): void {
  const desplazar = bajoNombre ? separacionRotulo : 0;
  contexto.save();
  contexto.font = "12px sans-serif";
  contexto.fillStyle = "#172c3d";
  contexto.textAlign = "center";
  contexto.textBaseline = "top";
  contexto.fillText(
    rotuloGesto[gesto],
    posicion.x,
    posicion.y + radioAvatar + 4 + desplazar,
  );
  contexto.restore();
}

// Mantiene el texto junto al avatar y dentro del lienzo aun cerca de sus bordes.
function dibujarBurbuja(contexto: CanvasRenderingContext2D, posicion: Punto, texto: string): void {
  contexto.save();
  contexto.font = "14px sans-serif";
  const lineas: string[] = [];
  let linea = "";
  for (const caracter of texto) {
    if (linea !== "" && contexto.measureText(linea + caracter).width > 264) {
      lineas.push(linea);
      linea = "";
    }
    linea += caracter;
  }
  if (linea !== "") lineas.push(linea);
  const ancho = Math.max(60, ...lineas.map((contenido) => contexto.measureText(contenido).width + 20));
  const alto = lineas.length * 18 + 12;
  const x = Math.max(4, Math.min(anchoSala - ancho - 4, posicion.x - ancho / 2));
  const y = Math.max(4, posicion.y - radioAvatar - alto - 8);
  contexto.fillStyle = "#ffffff";
  contexto.fillRect(x, y, ancho, alto);
  contexto.strokeStyle = "#30465a";
  contexto.lineWidth = 1;
  contexto.strokeRect(x, y, ancho, alto);
  contexto.fillStyle = "#172c3d";
  contexto.textAlign = "center";
  contexto.textBaseline = "middle";
  lineas.forEach((contenido, indice) => contexto.fillText(contenido, x + ancho / 2, y + 15 + indice * 18));
  contexto.restore();
}

/**
- Muestra en el lienzo que el guía ya abrió el minijuego de esta sala.
 */
function dibujarAvisoMinijuego(
  contexto: CanvasRenderingContext2D,
  aviso: string,
): void {
  contexto.save();
  contexto.font = "14px sans-serif";
  contexto.textAlign = "left";
  contexto.textBaseline = "middle";
  const ancho = Math.min(anchoSala - 24, contexto.measureText(aviso).width + 16);
  const y = altoSala - 36;
  contexto.fillStyle = "#ffffff";
  contexto.fillRect(12, y, ancho, 24);
  contexto.strokeStyle = colorGuia;
  contexto.lineWidth = 2;
  contexto.strokeRect(12, y, ancho, 24);
  contexto.fillStyle = "#172c3d";
  contexto.fillText(aviso, 20, y + 12);
  contexto.restore();
}

/**
- Redibuja la escena, los NPC, los avatares con su usuario, el chat y el gesto activo.
 */
export function dibujarSalaLocal(
  contexto: CanvasRenderingContext2D,
  estado: EstadoSalaLocal,
  posicionesRemotas: Readonly<Record<string, Punto>> = {},
  jugadorLocalId?: string,
  burbujas: Readonly<Record<string, string>> = {},
  gestos: Readonly<Record<string, GestoEmote>> = {},
  aspectos: Readonly<Record<string, AspectoConectado>> = {},
): void {
  const escena = buscarEscenaSala(estado.salaId);

  if (escena === null) {
    throw new Error("No existe una escena para la sala seleccionada.");
  }

  contexto.clearRect(
    0,
    0,
    escena.ancho,
    escena.alto,
  );

  dibujarEscena(contexto, escena);
  for (const npc of estado.npcs) {
    dibujarNpc(contexto, npc);
  }
  if (estado.minijuegoAbierto !== null) {
    dibujarAvisoMinijuego(contexto, estado.minijuegoAbierto.aviso);
  }
  const aspectoLocal = aspectoDe(aspectos, jugadorLocalId);
  dibujarAvatar(contexto, estado.posicion, aspectoLocal?.apariencia ?? aparienciaInicial);
  if (aspectoLocal !== undefined) {
    dibujarRotuloJugador(contexto, estado.posicion, aspectoLocal);
  }

  for (const [jugadorId, posicion] of Object.entries(posicionesRemotas)) {
    if (jugadorId === jugadorLocalId) continue;
    const aspectoRemoto = aspectoDe(aspectos, jugadorId);
    dibujarAvatar(contexto, posicion, aspectoRemoto?.apariencia ?? aparienciaInicial);
    if (aspectoRemoto !== undefined) {
      dibujarRotuloJugador(contexto, posicion, aspectoRemoto);
    }
  }

  if (jugadorLocalId !== undefined && burbujas[jugadorLocalId] !== undefined) {
    dibujarBurbuja(contexto, estado.posicion, burbujas[jugadorLocalId]);
  }
  for (const [jugadorId, posicion] of Object.entries(posicionesRemotas)) {
    const texto = burbujas[jugadorId];
    if (jugadorId !== jugadorLocalId && texto !== undefined) dibujarBurbuja(contexto, posicion, texto);
  }

  if (jugadorLocalId !== undefined) {
    const gestoLocal = gestos[jugadorLocalId];
    if (gestoLocal !== undefined) {
      dibujarGesto(contexto, estado.posicion, gestoLocal, aspectoLocal !== undefined);
    }
  }
  for (const [jugadorId, posicion] of Object.entries(posicionesRemotas)) {
    const gesto = gestos[jugadorId];
    if (jugadorId !== jugadorLocalId && gesto !== undefined) {
      dibujarGesto(contexto, posicion, gesto, aspectoDe(aspectos, jugadorId) !== undefined);
    }
  }
}

/**
- Comprueba si el avatar ya alcanzó el destino seleccionado.
 */
export function avatarEnDestino(
  estado: EstadoSalaLocal,
): boolean {
  return (
    estado.posicion.x === estado.destino.x &&
    estado.posicion.y === estado.destino.y
  );
}
