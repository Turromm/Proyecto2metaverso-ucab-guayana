import {
  aparienciaInicial,
  type AparienciaAvatar,
  type RopaAvatar,
} from "../../shared/src/apariencia.js";
import type { IdSala } from "../../shared/src/catalogoSalas.js";
import type { GestoEmote } from "../../shared/src/contratoServidor.js";
import {
  ajustarDestinoCasaAmpliada,
  contenerPasoCasa,
  altoMundoCasa,
  altoSala,
  anchoMundoCasa,
  anchoSala,
  escenaCasaEstudiante,
  escenaComunicacionSocial,
  factorMundoCasa,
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
import { dibujarEscena, dibujarParedesComunicacion } from "./dibujarEscenas.js";
import { alturaVisualCasa, pendonesNavidadVisibles, piezasCasaEstudiante } from "./escenaCasaDetalle.js";
import { dibujarMobiliario, mueblesDeSala } from "./recursosGraficos.js";
import {
  destinoDesdeClic,
  desproyectarPuntoCasa,
  desproyectarPuntoSala,
  escalaVistaCasa,
  pasoRemoto,
  proyeccionSala,
  proyectarPuntoCasa,
  proyectarPuntoSala,
  siguientePaso,
  type AnimacionRemota,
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
  readonly rutaPatrulla: readonly Punto[];
  readonly indiceRuta: number;
  readonly pasosFrase: number;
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
const radioClicNpc = 88;

/**
- Define cuántos píxeles avanza por pulso un NPC que recorre libremente la sala.
 */
const avancePatrullaNpc = 2.5;

/**
- Cantidad de pulsos ambientales entre cada frase aleatoria de un NPC móvil.
 */
const cicloFraseAleatoriaNpc = 32;

/**
- Define la distancia en píxeles para mostrar saludo al pasar cerca sin detener el paso.
 */
const rangoProximidadComunicacion = 58;
const rangoProximidadCasa = 84;
const pasoCasa = 3.4;

function rangoProximidad(salaId: IdSala): number {
  return salaId === "casaEstudiante" ? rangoProximidadCasa : rangoProximidadComunicacion;
}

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
  rutaPatrulla: [],
  indiceRuta: 0,
  pasosFrase: 0,
};

/**
- Locutora móvil entre cabina y estudio. Cambia de sitio y comparte frases al azar sin cortar el paso.
 */
const npcCabinaComunicacion: NpcSala = {
  id: "npc-lucia",
  nombre: "Lucía",
  posicion: { x: 582, y: 158 },
  dialogos: [
    "Soy Lucía, de la cabina. Acércate: el paso sigue libre.",
    "Puedes cruzar entre nosotros. Ningún NPC detiene al avatar.",
    "Valeria, en redacción, es la guía del contraste de la noticia.",
    "Revisamos cada fuente antes de transmitir desde el estudio.",
  ],
  indiceDialogo: 0,
  dialogoVisible: false,
  dentroDeRango: false,
  esGuia: false,
  rutaPatrulla: [
    { x: 642, y: 158 },
    { x: 642, y: 348 },
    { x: 548, y: 348 },
    { x: 582, y: 158 },
  ],
  indiceRuta: 0,
  pasosFrase: 12,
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
  posicion: { x: 586 * factorMundoCasa, y: 204 * factorMundoCasa },
  dialogos: guiaCasaEstudiante.dialogos,
  indiceDialogo: 0,
  dialogoVisible: false,
  dentroDeRango: false,
  esGuia: true,
  rutaPatrulla: [],
  indiceRuta: 0,
  pasosFrase: 0,
};

/**
 * Habitante móvil de planta baja: recorre el salón y comenta al azar sobre el edificio y el ODS 12.
 */
const npcPlantaCasa: NpcSala = {
  id: "npc-sofia",
  nombre: "Sofía",
  posicion: { x: 626 * factorMundoCasa, y: 318 * factorMundoCasa },
  dialogos: [
    "Soy Sofía. Por las puertas 3 y 4 subes tres escalones, una plataforma y otros tres.",
    "También llegas por la rampa interlineada; desde allí todo está a nivel de suelo.",
    "Junto a Banesco y la puerta 1 está la cantina CDE; allí te espera Mateo.",
    "Traer tu termo reutilizable y separar residuos cuida la Casa del Estudiante.",
  ],
  indiceDialogo: 0,
  dialogoVisible: false,
  dentroDeRango: false,
  esGuia: false,
  rutaPatrulla: [
    { x: 668 * factorMundoCasa, y: 292 * factorMundoCasa },
    { x: 608 * factorMundoCasa, y: 360 * factorMundoCasa },
    { x: 540 * factorMundoCasa, y: 342 * factorMundoCasa },
    { x: 626 * factorMundoCasa, y: 318 * factorMundoCasa },
  ],
  indiceRuta: 0,
  pasosFrase: 10,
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

  const posicionInicial: Punto = salaId === "casaEstudiante"
    ? { x: (anchoSala / 2) * factorMundoCasa, y: (altoSala / 2) * factorMundoCasa }
    : { x: anchoSala / 2, y: altoSala / 2 };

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
      ? ajustarDestinoCasaAmpliada(destino)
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
  const pasoLibre = siguientePaso(
    estado.posicion,
    estado.destino,
    // La Casa se dibuja más cerca; el paso lógico baja para que la pantalla no se acelere.
    estado.salaId === "casaEstudiante" ? pasoCasa : avanceAvatar,
  );
  const nuevaPosicion = estado.salaId === "casaEstudiante" ? contenerPasoCasa(pasoLibre) : pasoLibre;
  let cambio = false;
  const npcs = estado.npcs.map((npc) => {
    const cerca =
      distanciaEntrePuntos(npc.posicion, nuevaPosicion) <= rangoProximidad(estado.salaId);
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
- Elige un índice válido al azar dentro del repertorio de frases de un NPC móvil.
 */
function elegirIndiceFraseAzar(totalFrases: number, elegirAzar: () => number): number {
  if (totalFrases <= 1) {
    return 0;
  }
  const muestra = Math.max(0, Math.min(0.999999, elegirAzar()));
  return Math.floor(muestra * totalFrases);
}

/**
- Desplaza a los NPC no guías por su ruta y rota sus frases al azar sin mutar el estado.
 */
export function avanzarAmbientacionSala(
  estado: EstadoSalaLocal,
  elegirAzar: () => number = Math.random,
): EstadoSalaLocal {
  const npcsActualizados = estado.npcs.map((npc) => {
    if (npc.esGuia || npc.rutaPatrulla.length === 0) {
      return npc;
    }
    const indiceActual = npc.indiceRuta % npc.rutaPatrulla.length;
    const objetivo = npc.rutaPatrulla[indiceActual] ?? npc.posicion;
    const pasoBruto = siguientePaso(npc.posicion, objetivo, avancePatrullaNpc);
    const nuevaPosicion =
      estado.salaId === "casaEstudiante"
        ? ajustarDestinoCasaAmpliada(pasoBruto)
        : pasoBruto;
    const llegoAObjetivo =
      distanciaEntrePuntos(nuevaPosicion, objetivo) <= 1;
    const siguienteIndiceRuta = llegoAObjetivo
      ? (indiceActual + 1) % npc.rutaPatrulla.length
      : indiceActual;
    const cerca =
      distanciaEntrePuntos(nuevaPosicion, estado.posicion) <= rangoProximidad(estado.salaId);
    const cuentaRegresiva = npc.pasosFrase - 1;
    const tocaNuevaFrase = cuentaRegresiva <= 0 || (cerca && !npc.dentroDeRango);
    const siguienteIndiceDialogo = tocaNuevaFrase
      ? elegirIndiceFraseAzar(npc.dialogos.length, elegirAzar)
      : npc.indiceDialogo;
    const siguientesPasos = tocaNuevaFrase ? cicloFraseAleatoriaNpc : cuentaRegresiva;
    const mostrarFrase = cerca || siguientesPasos > Math.floor(cicloFraseAleatoriaNpc / 2);
    return {
      ...npc,
      posicion: nuevaPosicion,
      indiceRuta: siguienteIndiceRuta,
      dentroDeRango: cerca,
      indiceDialogo: siguienteIndiceDialogo,
      dialogoVisible: mostrarFrase,
      pasosFrase: siguientesPasos,
    };
  });
  return {
    ...estado,
    npcs: npcsActualizados,
  };
}

/**
- Convierte un clic visible del canvas en un destino interior de la sala.
 */
export function obtenerDestinoSalaDesdeEvento(
  evento: MouseEvent,
  canvas: HTMLCanvasElement,
  salaId?: IdSala,
  camara: Punto = { x: anchoSala / 2, y: altoSala / 2 },
): Punto {
  const punto = destinoDesdeClic(
    evento.clientX,
    evento.clientY,
    canvas.getBoundingClientRect(),
  );
  if (salaId !== "comunicacionSocial" && salaId !== "casaEstudiante") return punto;
  const destino = salaId === "casaEstudiante"
    ? desproyectarPuntoCasa(punto, camara)
    : desproyectarPuntoSala(punto);
  const topeX = salaId === "casaEstudiante" ? anchoMundoCasa : anchoSala;
  const topeY = salaId === "casaEstudiante" ? altoMundoCasa : altoSala;
  return { x: Math.max(0, Math.min(topeX, destino.x)), y: Math.max(0, Math.min(topeY, destino.y)) };
}

/**
- Dibuja un NPC, el aro que marca la cercanía y el globo con su instrucción.
 */
function dibujarNpc(
  contexto: CanvasRenderingContext2D,
  npc: NpcSala,
  animacion?: AnimacionRemota,
  instante = 0,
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

  // Los habitantes comparten la silueta del jugador y conservan su zona de interacción.
  dibujarAvatar(contexto, npc.posicion, {
    color: npc.esGuia ? "#f1c27d" : "#c68642",
    ropa: npc.esGuia ? "uniforme" : "camiseta",
    accesorio: "ninguno",
  }, undefined, 0, pasoRemoto(animacion, instante), animacion?.direccion);
  if (npc.esGuia && !npc.dialogoVisible) {
    contexto.fillStyle = "#ffcf64";
    contexto.fillRect(npc.posicion.x - 8, npc.posicion.y - 37, 16, 19);
    contexto.strokeStyle = "#93591e";
    contexto.lineWidth = 2;
    contexto.strokeRect(npc.posicion.x - 8, npc.posicion.y - 37, 16, 19);
    contexto.fillStyle = "#70451e";
    contexto.font = "bold 15px sans-serif";
    contexto.textAlign = "center";
    contexto.textBaseline = "middle";
    contexto.fillText("!", npc.posicion.x, npc.posicion.y - 27);
  }

  contexto.font = "bold 13px sans-serif";
  contexto.textAlign = "center";
  contexto.textBaseline = "top";
  contexto.fillStyle = "#172c3d";
  contexto.fillText(npc.nombre, npc.posicion.x, npc.posicion.y + radioNpc + 4);

  contexto.restore();
}

/**
- Dibuja piel, ropa, accesorio y postura animada del estudiante sobre la escena actual.
 */
function dibujarAvatar(
  contexto: CanvasRenderingContext2D,
  posicion: Punto,
  apariencia: AparienciaAvatar,
  gesto?: GestoEmote,
  faseAnimacion = 0,
  paso = 0,
  direccion: Punto = { x: 0, y: 1 },
): void {
  const balanceoX = gesto === "bailar" ? Math.sin(faseAnimacion) * 3.5 : 0;
  const saltoY =
    gesto === "bailar"
      ? -Math.abs(Math.cos(faseAnimacion)) * 4
      : gesto === "sentarse"
        ? 3
        : 0;
  const centroX = posicion.x + balanceoX;
  const centroY = posicion.y + saltoY;

  contexto.save();

  // La sombra y las piernas completan la silueta sin modificar la posición del jugador.
  contexto.fillStyle = "rgba(29, 52, 52, 0.22)";
  contexto.beginPath();
  contexto.arc(posicion.x, posicion.y + 12, 10, 0, Math.PI * 2);
  contexto.fill();
  contexto.fillStyle = "#314d62";
  contexto.fillRect(centroX - 8, centroY + 4, 6, 12 + paso);
  contexto.fillRect(centroX + 2, centroY + 4, 6, 12 - paso);
  contexto.fillStyle = "#243946";
  contexto.fillRect(centroX - 9, centroY + 13 + paso, 8, 4);
  contexto.fillRect(centroX + 1, centroY + 13 - paso, 8, 4);
  if (gesto === "sentarse") {
    contexto.fillStyle = "#64748b";
    contexto.fillRect(centroX - 11, centroY + 10, 22, 5);
  }

  if (apariencia.accesorio === "mochila") {
    contexto.fillStyle = "#7c4a2d";
    contexto.fillRect(centroX - radioAvatar - 6, centroY - 4, 8, 16);
  }

  // Mangas y manos amplían la silueta y mantienen visible la personalización del tono de piel.
  contexto.fillStyle = colorRopa[apariencia.ropa];
  contexto.beginPath();
  contexto.arc(centroX - 11, centroY + 3, 5, 0, Math.PI * 2);
  contexto.fill();
  contexto.beginPath();
  contexto.arc(centroX + 11, centroY + 3, 5, 0, Math.PI * 2);
  contexto.fill();
  if (gesto !== "saludar" && gesto !== "bailar") {
    contexto.fillStyle = apariencia.color;
    contexto.beginPath();
    contexto.arc(centroX - 13, centroY + 7, 3.5, 0, Math.PI * 2);
    contexto.fill();
    contexto.beginPath();
    contexto.arc(centroX + 13, centroY + 7, 3.5, 0, Math.PI * 2);
    contexto.fill();
  }

  contexto.beginPath();
  contexto.arc(centroX, centroY + 4, radioAvatar - 2, 0, Math.PI * 2);
  contexto.fillStyle = colorRopa[apariencia.ropa];
  contexto.fill();
  contexto.strokeStyle = bordeAvatar;
  contexto.lineWidth = 2;
  contexto.stroke();
  // Un brillo discreto separa el torso de los brazos sin introducir otra textura por color.
  contexto.fillStyle = "rgba(255, 255, 255, 0.17)";
  contexto.beginPath();
  contexto.arc(centroX - 3, centroY + 1, 5, 0, Math.PI * 2);
  contexto.fill();

  if (gesto === "saludar") {
    const manoY = centroY - 7 + Math.sin(faseAnimacion * 1.6) * 3;
    contexto.beginPath();
    contexto.arc(centroX + radioAvatar + 2, manoY, 3.8, 0, Math.PI * 2);
    contexto.fillStyle = apariencia.color;
    contexto.fill();
    contexto.stroke();
  } else if (gesto === "bailar") {
    const onda = Math.sin(faseAnimacion * 1.4) * 3;
    contexto.beginPath();
    contexto.arc(centroX - radioAvatar - 1, centroY - 3 + onda, 3.4, 0, Math.PI * 2);
    contexto.fillStyle = apariencia.color;
    contexto.fill();
    contexto.stroke();
    contexto.beginPath();
    contexto.arc(centroX + radioAvatar + 1, centroY - 3 - onda, 3.4, 0, Math.PI * 2);
    contexto.fill();
    contexto.stroke();
  }

  contexto.beginPath();
  contexto.arc(centroX, centroY - 10, 10, 0, Math.PI * 2);
  contexto.fillStyle = apariencia.color;
  contexto.fill();
  contexto.stroke();

  // La parte posterior y el cabello hacen legible la orientación sin cambiar el color elegido.
  const miraAlFrente = direccion.y >= 0 || Math.abs(direccion.x) > Math.abs(direccion.y);
  contexto.fillStyle = "#44342d";
  contexto.beginPath();
  contexto.arc(centroX, centroY - 14, 7, Math.PI, 0);
  contexto.fill();
  if (!miraAlFrente) {
    contexto.beginPath();
    contexto.arc(centroX, centroY - 10, 8, 0, Math.PI * 2);
    contexto.fill();
  } else {
    contexto.fillStyle = "rgba(255, 255, 255, 0.18)";
    contexto.beginPath();
    contexto.arc(centroX - 4, centroY - 12, 3, 0, Math.PI * 2);
    contexto.fill();
  }

  contexto.fillStyle = "#253d44";
  if (miraAlFrente) {
    const desplazamiento = direccion.x > 0 ? 2 : direccion.x < 0 ? -2 : 0;
    contexto.fillRect(centroX - 4 + desplazamiento, centroY - 11, 2, 3);
    contexto.fillRect(centroX + 2 + desplazamiento, centroY - 11, 2, 3);
    contexto.fillStyle = "#85584b";
    contexto.fillRect(centroX - 1 + desplazamiento, centroY - 5, 3, 1);
  }

  if (apariencia.accesorio === "gorra") {
    contexto.fillStyle = "#1e293b";
    contexto.beginPath();
    contexto.arc(centroX, centroY - 13, 10, Math.PI, 0);
    contexto.fill();
  }

  if (apariencia.accesorio === "gafas" && miraAlFrente) {
    contexto.strokeStyle = "#172c3d";
    contexto.lineWidth = 1.5;
    contexto.beginPath();
    contexto.arc(centroX - 3, centroY - 10, 2.8, 0, Math.PI * 2);
    contexto.stroke();
    contexto.beginPath();
    contexto.arc(centroX + 3, centroY - 10, 2.8, 0, Math.PI * 2);
    contexto.stroke();
  }

  contexto.restore();
}

// Palabra visible bajo el avatar cuando la sala recibe un gesto o estado de ánimo.
const rotuloGesto: Record<GestoEmote, string> = {
  saludar: "Saluda",
  bailar: "Baila",
  sentarse: "Sentado",
  alegre: "Alegre",
  celebrar: "Celebra",
  pensar: "Pensando",
};

// Icono visual que flota sobre la cabeza del avatar para expresar gestos y estados de ánimo.
const emojiSobreCabeza: Record<GestoEmote, string> = {
  saludar: "👋",
  bailar: "🎵",
  sentarse: "🪑",
  alegre: "😊",
  celebrar: "🎉",
  pensar: "🤔",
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

// Pinta la medalla flotante con el emoji de ánimo o expresión sobre la cabeza del avatar.
function dibujarAnimoSobreCabeza(
  contexto: CanvasRenderingContext2D,
  posicion: Punto,
  gesto: GestoEmote,
  conBurbujaChat: boolean,
  faseAnimacion = 0,
): void {
  const flotacion = Math.sin(faseAnimacion) * 2;
  const desplazamientoChat = conBurbujaChat ? 38 : 0;
  const centroY = Math.max(16, posicion.y - radioAvatar - 18 - desplazamientoChat + flotacion);
  contexto.save();
  contexto.beginPath();
  contexto.arc(posicion.x, centroY, 12, 0, Math.PI * 2);
  contexto.fillStyle = "#fffef9";
  contexto.fill();
  contexto.strokeStyle = "#30465a";
  contexto.lineWidth = 1.5;
  contexto.stroke();
  contexto.font = "14px sans-serif";
  contexto.fillStyle = "#172c3d";
  contexto.textAlign = "center";
  contexto.textBaseline = "middle";
  contexto.fillText(emojiSobreCabeza[gesto], posicion.x, centroY);
  contexto.restore();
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

// Mantiene el texto junto al avatar respetando palabras completas y dentro del lienzo aun cerca de sus bordes.
function dibujarBurbuja(contexto: CanvasRenderingContext2D, posicion: Punto, texto: string, borde = "#30465a"): void {
  contexto.save();
  contexto.font = "14px sans-serif";
  const lineas: string[] = [];
  const palabras = texto.trim().split(/\s+/).filter((palabra) => palabra.length > 0);
  let linea = "";
  for (const palabra of palabras) {
    const candidata = linea === "" ? palabra : `${linea} ${palabra}`;
    if (linea !== "" && contexto.measureText(candidata).width > 264) {
      lineas.push(linea);
      linea = "";
    }
    if (contexto.measureText(palabra).width > 264) {
      let trozo = "";
      for (const caracter of palabra) {
        if (trozo !== "" && contexto.measureText(trozo + caracter).width > 264) {
          lineas.push(trozo);
          trozo = "";
        }
        trozo += caracter;
      }
      linea = trozo;
    } else {
      linea = linea === "" ? palabra : `${linea} ${palabra}`;
    }
  }
  if (linea !== "") lineas.push(linea);
  const ancho = Math.max(60, ...lineas.map((contenido) => contexto.measureText(contenido).width + 20));
  const alto = lineas.length * 18 + 12;
  const x = Math.max(4, Math.min(anchoSala - ancho - 4, posicion.x - ancho / 2));
  const y = Math.max(4, posicion.y - radioAvatar - alto - 8);
  contexto.fillStyle = "#ffffff";
  contexto.fillRect(x, y, ancho, alto);
  contexto.strokeStyle = borde;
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
  animacionLocal?: { readonly paso: number; readonly direccion: Punto },
  instante = 0,
  animacionesRemotas: Readonly<Record<string, AnimacionRemota>> = {},
  animacionesNpcs: Readonly<Record<string, AnimacionRemota>> = {},
  proyectar = false,
): void {
  const faseAnimacion = instante / 140;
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

  const vistaInclinada = proyectar && estado.salaId === "comunicacionSocial";
  const casaAmpliada = proyectar && estado.salaId === "casaEstudiante";
  const camaraCasa = estado.posicion;
  const puntoVisible = (punto: Punto): Punto => vistaInclinada
    ? proyectarPuntoSala(punto)
    : casaAmpliada
      ? proyectarPuntoCasa(punto, camaraCasa)
      : punto;
  if (vistaInclinada) {
    contexto.save();
    const matriz = proyeccionSala;
    contexto.transform(matriz.a, matriz.b, matriz.c, matriz.d, matriz.x, matriz.y);
    dibujarEscena(contexto, escena, true);
    contexto.restore();
    dibujarParedesComunicacion(contexto, escena);
  } else if (casaAmpliada) {
    contexto.fillStyle = "#8fbf86";
    contexto.fillRect(0, 0, escena.ancho, escena.alto);
    contexto.save();
    const matriz = proyeccionSala;
    const camaraX = matriz.a * camaraCasa.x + matriz.c * camaraCasa.y;
    const camaraY = matriz.b * camaraCasa.x + matriz.d * camaraCasa.y;
    contexto.transform(
      matriz.a * escalaVistaCasa,
      matriz.b * escalaVistaCasa,
      matriz.c * escalaVistaCasa,
      matriz.d * escalaVistaCasa,
      escena.ancho / 2 - escalaVistaCasa * camaraX,
      escena.alto / 2 - escalaVistaCasa * camaraY,
    );
    dibujarEscena(contexto, escena, false, true);
    contexto.restore();
  } else {
    dibujarEscena(contexto, escena);
  }
  if (estado.minijuegoAbierto !== null) {
    dibujarAvisoMinijuego(contexto, estado.minijuegoAbierto.aviso);
  }
  const aspectoLocal = aspectoDe(aspectos, jugadorLocalId);
  const gestoLocalActivo = jugadorLocalId === undefined ? undefined : gestos[jugadorLocalId];
  const puntoElevado = (punto: Punto): Punto => {
    const base = puntoVisible(punto);
    if (!casaAmpliada) return base;
    return { x: base.x, y: base.y - alturaVisualCasa(punto) };
  };
  const posicionLocalSuelo = puntoVisible(estado.posicion);
  const posicionLocal = puntoElevado(estado.posicion);

  // Ordenar por el punto de apoyo en el suelo permite pasar tanto delante como detrás del mobiliario y barandas.
  const elementos: Array<{ y: number; dibujar: () => void }> = [];
  for (const mueble of mueblesDeSala(estado.salaId)) {
    const punto = puntoVisible(mueble);
    elementos.push({ y: punto.y, dibujar: () => dibujarMobiliario(contexto, mueble.pieza, punto.x, punto.y) });
  }
  if (estado.salaId === "casaEstudiante") {
    const identidad = (punto: Punto): Punto => punto;
    for (const pieza of piezasCasaEstudiante(
      casaAmpliada ? puntoVisible : identidad,
      pendonesNavidadVisibles(new Date()),
      casaAmpliada ? posicionLocal : undefined,
    )) {
      elementos.push({ y: pieza.y, dibujar: () => pieza.dibujar(contexto) });
    }
  }
  for (const npc of estado.npcs) {
    const apoyoNpc = puntoVisible(npc.posicion);
    const visible = { ...npc, posicion: puntoElevado(npc.posicion) };
    elementos.push({ y: apoyoNpc.y, dibujar: () => dibujarNpc(contexto, visible, animacionesNpcs[npc.id], instante) });
  }
  elementos.push({ y: posicionLocalSuelo.y, dibujar: () => {
    dibujarAvatar(contexto, posicionLocal, aspectoLocal?.apariencia ?? aparienciaInicial,
      gestoLocalActivo, faseAnimacion, animacionLocal?.paso, animacionLocal?.direccion);
    if (aspectoLocal !== undefined) dibujarRotuloJugador(contexto, posicionLocal, aspectoLocal);
  } });

  for (const [jugadorId, posicion] of Object.entries(posicionesRemotas)) {
    if (jugadorId === jugadorLocalId) continue;
    const aspectoRemoto = aspectoDe(aspectos, jugadorId);
    const apoyoRemoto = puntoVisible(posicion);
    const visible = puntoElevado(posicion);
    elementos.push({ y: apoyoRemoto.y, dibujar: () => {
      const animacion = animacionesRemotas[jugadorId];
      dibujarAvatar(contexto, visible, aspectoRemoto?.apariencia ?? aparienciaInicial, gestos[jugadorId], faseAnimacion,
        pasoRemoto(animacion, instante), animacion?.direccion);
      if (aspectoRemoto !== undefined) dibujarRotuloJugador(contexto, visible, aspectoRemoto);
    } });
  }
  elementos.sort((primero, segundo) => primero.y - segundo.y);
  for (const elemento of elementos) elemento.dibujar();

  // Los globos de diálogo de los NPC se dibujan siempre por encima de pendones y mobiliario.
  for (const npc of estado.npcs) {
    if (!npc.dialogoVisible) continue;
    const texto = npc.dialogos[npc.indiceDialogo] ?? "";
    dibujarBurbuja(contexto, puntoElevado(npc.posicion), texto, npc.esGuia ? colorGuia : colorHabitante);
  }

  if (jugadorLocalId !== undefined && burbujas[jugadorLocalId] !== undefined) {
    dibujarBurbuja(contexto, posicionLocal, burbujas[jugadorLocalId]);
  }
  for (const [jugadorId, posicion] of Object.entries(posicionesRemotas)) {
    const texto = burbujas[jugadorId];
    if (jugadorId !== jugadorLocalId && texto !== undefined) dibujarBurbuja(contexto, puntoElevado(posicion), texto);
  }

  if (jugadorLocalId !== undefined) {
    const gestoLocal = gestos[jugadorLocalId];
    if (gestoLocal !== undefined) {
      dibujarAnimoSobreCabeza(
        contexto,
        posicionLocal,
        gestoLocal,
        burbujas[jugadorLocalId] !== undefined,
        faseAnimacion,
      );
      dibujarGesto(contexto, posicionLocal, gestoLocal, aspectoLocal !== undefined);
    }
  }
  for (const [jugadorId, posicion] of Object.entries(posicionesRemotas)) {
    const gesto = gestos[jugadorId];
    if (jugadorId !== jugadorLocalId && gesto !== undefined) {
      const visible = puntoElevado(posicion);
      dibujarAnimoSobreCabeza(
        contexto,
        visible,
        gesto,
        burbujas[jugadorId] !== undefined,
        faseAnimacion,
      );
      dibujarGesto(contexto, visible, gesto, aspectoDe(aspectos, jugadorId) !== undefined);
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
