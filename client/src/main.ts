import { buscarSalaPorId, catalogoSalas } from "../../shared/src/catalogoSalas.js";
import type { IdSala } from "../../shared/src/catalogoSalas.js";
import { dibujarMapa } from "./dibujarMapa.js";
import { actualizarAnimacionesRemotas, type AnimacionRemota } from "./movimiento.js";
import { cargarMaterialesCasa, cargarRecursosGraficos, cargarTexturaSuelo } from "./recursosGraficos.js";
import { elegirDestino } from "./elegirSala.js";
import type { PuntoMapa } from "./elegirSala.js";
import {
  iniciarInterfazAcceso,
  type ControlAcceso,
} from "./interfazAcceso.js";
import {
  avanzarAmbientacionSala,
  avanzarSalaLocal,
  avatarEnDestino,
  buscarEscenaSala,
  crearEstadoSalaLocal,
  dibujarSalaLocal,
  entregarResultadoDeLaGuia,
  establecerDestinoSala,
  obtenerDestinoSalaDesdeEvento,
  type AspectoConectado,
  type EstadoSalaLocal,
} from "./salaCliente.js";
import { altoMapa, anchoMapa, buscarZonaEnPunto } from "./zonasMapa.js";
import { iniciarInventario } from "./inventario.js";
import { aparienciaInicial, type AparienciaAvatar } from "../../shared/src/apariencia.js";
import { iniciarMinijuegoComunicacion } from "./minijuegoComunicacion.js";
import { iniciarMinijuegoCasaEstudiante } from "./minijuegoCasaEstudiante.js";
import { acreditarRecorridoCafetin } from "./recorridoCafetin.js";
import { acreditarRecompensaPartida, crearPartidaId } from "./recompensaCliente.js";
import { origenServidor } from "./acceso.js";
import { rondaComunicacionSocial } from "../../shared/src/comunicacionSocial.js";
import {
  ajustarDestinoCasaAmpliada,
  factorMundoCasa,
  seccionCasaAmpliadaEnPunto,
} from "../../shared/src/dimensionesSalas.js";
import type { Punto } from "../../shared/src/movimiento.js";
import {
  esGestoEmote,
  type GestoEmote,
} from "../../shared/src/contratoServidor.js";
import {
  conectarSala,
  type ControlMultijugador,
} from "./clienteMultijugador.js";

// Tiempo que saludar, bailar o sentarse permanece visible junto al avatar.
const duracionGestoMs = 4000;

/**
 * Describe la posición y el tamaño visible del canvas dentro del navegador.
 */
export interface RectanguloCanvasVisible {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Conserva el destino seleccionado para una futura conexión a una sala jugable.
 */
let destinoSala: IdSala | null = null;

/**
 * Convierte un clic visible del navegador a las coordenadas internas del mapa.
 */
export function convertirPuntoVisibleAMapa(
  clientX: number,
  clientY: number,
  rectangulo: RectanguloCanvasVisible,
  anchoInterno: number,
  altoInterno: number,
): PuntoMapa {
  const escalaX = anchoInterno / rectangulo.width;
  const escalaY = altoInterno / rectangulo.height;

  return {
    x: (clientX - rectangulo.left) * escalaX,
    y: (clientY - rectangulo.top) * escalaY,
  };
}

/**
 * Activa el mismo destino desde una huella del mapa o desde el directorio.
 */
function seleccionarDestinoMapa(
  salaId: IdSala | undefined,
  estado: HTMLElement,
  alSeleccionarSala?: (salaId: IdSala) => boolean,
): void {
  const resultado = elegirDestino(salaId);

  if (
    resultado.tipo === "entrar"
  ) {
    const entradaPermitida =
      alSeleccionarSala === undefined ||
      alSeleccionarSala(
        resultado.salaId,
      );

    if (!entradaPermitida) {
      estado.textContent =
        "Debes iniciar sesión para entrar a una sala.";
      return;
    }

    destinoSala =
      resultado.salaId;

    estado.textContent =
      `Destino preparado: ${resultado.salaId}`;

    estado.dataset.salaId =
      resultado.salaId;

    return;
  }

  if (salaId === undefined) {
    estado.textContent =
      "Punto fuera de las zonas del campus.";

    return;
  }

  const sala =
    buscarSalaPorId(salaId);

  if (sala === undefined) {
    estado.textContent =
      "Zona no registrada.";

    return;
  }

  estado.textContent =
    `En construcción: ${sala.nombre}`;
}

/**
 * Inicializa el canvas del mapa y permite integrar una acción al elegir una sala.
 */
export function iniciarMapa(
  alSeleccionarSala?: (
    salaId: IdSala,
  ) => boolean,
): void {
  const canvas =
    document.querySelector<HTMLCanvasElement>(
      "#mapaCampus",
    );

  const estado =
    document.querySelector<HTMLElement>(
      "#estadoSeleccion",
    );

  const visor = document.querySelector<HTMLElement>("#visorMapa");
  const indicador = document.querySelector<HTMLElement>("#zonaBajoCursor");
  const acercar = document.querySelector<HTMLButtonElement>("#acercarMapa");
  const alejar = document.querySelector<HTMLButtonElement>("#alejarMapa");
  const centrar = document.querySelector<HTMLButtonElement>("#centrarMapa");
  const nivel = document.querySelector<HTMLOutputElement>("#nivelMapa");
  if (!canvas || !estado || !visor || !indicador || !acercar || !alejar || !centrar || !nivel) {
    return;
  }

  const contexto =
    canvas.getContext("2d");

  if (contexto === null) {
    return;
  }

  canvas.width = anchoMapa;
  canvas.height = altoMapa;
  dibujarMapa(contexto);

  // La cámara usa píxeles visibles y no depende del tamaño de un área con scroll.
  let escala = 1;
  let escalaMinima = 1;
  let izquierdaMapa = 0;
  let arribaMapa = 0;
  let escalaMaxima = 3.5;

  // Permite llevar cualquier borde del plano al centro sin perder el mapa de vista.
  const moverCamara = (izquierda: number, arriba: number): void => {
    const centroX = visor.clientWidth / 2;
    const centroY = visor.clientHeight / 2;
    izquierdaMapa = Math.max(centroX - anchoMapa * escala, Math.min(izquierda, centroX));
    arribaMapa = Math.max(centroY - altoMapa * escala, Math.min(arriba, centroY));
    canvas.style.transform = `translate(${izquierdaMapa}px, ${arribaMapa}px) scale(${escala})`;
  };

  // Conserva bajo el puntero el punto del campus que se está ampliando.
  const cambiarZoom = (factor: number, x = visor.clientWidth / 2, y = visor.clientHeight / 2): void => {
    const anterior = escala;
    escala = Math.max(escalaMinima, Math.min(escalaMaxima, anterior * factor));
    moverCamara(x - (x - izquierdaMapa) * escala / anterior, y - (y - arribaMapa) * escala / anterior);
    nivel.value = `${Math.round(escala * 100)} %`;
    alejar.disabled = escala <= escalaMinima;
    acercar.disabled = escala >= escalaMaxima;
    enfocar();
  };

  // La vista general conserva las proporciones y muestra el campus de borde a borde vertical.
  const encuadrarCampus = (): void => {
    escalaMinima = Math.min((visor.clientWidth - 24) / anchoMapa, (visor.clientHeight - 24) / altoMapa, 1);
    cambiarZoom(escalaMinima / escala);
    moverCamara((visor.clientWidth - anchoMapa * escala) / 2, (visor.clientHeight - altoMapa * escala) / 2);
  };
  centrar.addEventListener("click", encuadrarCampus);
  acercar.addEventListener("click", () => cambiarZoom(1.3));
  alejar.addEventListener("click", () => cambiarZoom(1 / 1.3));
  visor.addEventListener("wheel", (evento) => {
    if ((!evento.ctrlKey && !evento.metaKey) || evento.deltaY === 0) return;
    evento.preventDefault();
    const rectangulo = visor.getBoundingClientRect();
    const salto = evento.deltaMode === 1 ? 16 : evento.deltaMode === 2 ? visor.clientHeight : 1;
    const factor = Math.exp(-Math.max(-200, Math.min(200, evento.deltaY * salto)) * 0.002);
    cambiarZoom(factor, evento.clientX - rectangulo.left, evento.clientY - rectangulo.top);
  }, { passive: false });

  // Las teclas de dirección y zoom también funcionan al enfocar el área del plano.
  visor.addEventListener("keydown", (evento) => {
    if (evento.key === "+" || evento.key === "=") cambiarZoom(1.3);
    else if (evento.key === "-") cambiarZoom(1 / 1.3);
    else if (evento.key === "Home") encuadrarCampus();
    else if (evento.key.startsWith("Arrow")) {
      const horizontal = evento.key === "ArrowRight" ? -70 : evento.key === "ArrowLeft" ? 70 : 0;
      const vertical = evento.key === "ArrowDown" ? -70 : evento.key === "ArrowUp" ? 70 : 0;
      moverCamara(izquierdaMapa + horizontal, arribaMapa + vertical);
      enfocar();
    } else return;
    evento.preventDefault();
  });

  // La posición visible del lienzo incorpora la escala y el desplazamiento de la cámara.
  function localizarZona(evento: PointerEvent): IdSala | undefined {
    if (canvas === null) return undefined;
    const punto = convertirPuntoVisibleAMapa(
      evento.clientX, evento.clientY, canvas.getBoundingClientRect(), canvas.width, canvas.height,
    );
    return buscarZonaEnPunto(punto.x, punto.y)?.id;
  }

  let enfocada: IdSala | undefined;
  // Redibuja solo al cambiar de recinto para evitar recalcular el plano en cada píxel.
  function enfocar(id?: IdSala): void {
    if (id === enfocada || contexto === null || visor === null || indicador === null) return;
    enfocada = id;
    indicador.hidden = id === undefined;
    indicador.textContent = id === undefined ? "" : buscarSalaPorId(id)?.nombre ?? id;
    visor.toggleAttribute("data-zona", id !== undefined);
    dibujarMapa(contexto, id);
  }

  // Mantiene la etiqueta cerca del cursor y dentro del visor al llegar a sus bordes.
  function ubicarIndicador(evento: PointerEvent): void {
    if (visor === null || indicador === null || indicador.hidden) return;
    const limites = visor.getBoundingClientRect();
    const margen = 8;
    const izquierda = Math.min(evento.clientX - limites.left + 14, visor.clientWidth - indicador.offsetWidth - margen);
    const arriba = Math.min(evento.clientY - limites.top + 14, visor.clientHeight - indicador.offsetHeight - margen);
    indicador.style.left = `${Math.max(margen, izquierda)}px`;
    indicador.style.top = `${Math.max(margen, arriba)}px`;
  }

  // Captura el puntero para que soltarlo fuera del visor también termine el arrastre.
  let gesto: { id: number; x: number; y: number; izquierda: number; arriba: number; arrastra: boolean } | null = null;
  visor.addEventListener("pointerdown", (evento) => {
    if (!evento.isPrimary || evento.button !== 0) return;
    gesto = { id: evento.pointerId, x: evento.clientX, y: evento.clientY,
      izquierda: izquierdaMapa, arriba: arribaMapa, arrastra: false };
    visor.setPointerCapture(evento.pointerId);
  });
  visor.addEventListener("pointermove", (evento) => {
    if (gesto === null) {
      if (evento.pointerType !== "touch") {
        enfocar(localizarZona(evento));
        ubicarIndicador(evento);
      }
      return;
    }
    if (gesto.id !== evento.pointerId) return;
    const diferenciaX = evento.clientX - gesto.x;
    const diferenciaY = evento.clientY - gesto.y;
    if (!gesto.arrastra && Math.hypot(diferenciaX, diferenciaY) < 5) return;
    gesto.arrastra = true;
    visor.toggleAttribute("data-arrastrando", true);
    enfocar();
    moverCamara(gesto.izquierda + diferenciaX, gesto.arriba + diferenciaY);
  });
  visor.addEventListener("pointerleave", () => enfocar());
  visor.addEventListener("pointerup", (evento) => {
    if (gesto?.id !== evento.pointerId) return;
    const arrastro = gesto.arrastra;
    gesto = null;
    visor.removeAttribute("data-arrastrando");
    const limites = visor.getBoundingClientRect();
    if (arrastro || evento.clientX < limites.left || evento.clientX >= limites.right ||
        evento.clientY < limites.top || evento.clientY >= limites.bottom) return;
    const id = localizarZona(evento);
    enfocar(id);
    seleccionarDestinoMapa(id, estado, alSeleccionarSala);
    if (id !== undefined && elegirDestino(id).tipo === "construccion") {
      indicador.textContent = estado.textContent;
    }
    ubicarIndicador(evento);
  });
  visor.addEventListener("lostpointercapture", () => {
    gesto = null;
    visor.removeAttribute("data-arrastrando");
  });

  // Reencuadra si cambia la ventana, pero no al volver de una sala con el mismo tamaño.
  let dimensiones = "";
  const observarVisor = new ResizeObserver(() => {
    if (visor.clientWidth <= 24 || visor.clientHeight <= 24) return;
    const nuevasDimensiones = `${visor.clientWidth}x${visor.clientHeight}`;
    if (dimensiones === nuevasDimensiones) return;
    dimensiones = nuevasDimensiones;
    encuadrarCampus();
    // La apertura llena el visor sin deformar el plano. La vista general conserva el encuadre completo.
    const escalaExploracion = Math.max(visor.clientWidth / anchoMapa, visor.clientHeight / altoMapa);
    escalaMaxima = Math.max(3.5, escalaExploracion * 1.8);
    cambiarZoom(escalaExploracion / escala);
    const arriba = Math.max(visor.clientHeight - altoMapa * escala,
      Math.min(0, visor.clientHeight / 2 - 800 * escala));
    moverCamara((visor.clientWidth - anchoMapa * escala) / 2, arriba);
  });
  observarVisor.observe(visor);

  for (const sala of catalogoSalas) {
    const selector = sala.estado === "Jugable" ? "#salasAbiertas" : "#otrasZonas";
    const lista = document.querySelector(selector);
    if (lista === null) continue;

    const boton = document.createElement("button");
    boton.type = "button";
    boton.textContent = sala.nombre;
    boton.addEventListener("click", () => {
      enfocar(sala.id);
      document.querySelector<HTMLElement>("#menuDestinos:popover-open")?.hidePopover();
      seleccionarDestinoMapa(sala.id, estado, alSeleccionarSala);
    });
    lista.append(boton);
  }
}

/**
 * Devuelve el destino actual sin permitir modificarlo desde fuera del módulo.
 */
export function obtenerDestinoSala():
  IdSala | null {
  return destinoSala;
}

/**
 * Busca un elemento obligatorio de la interfaz integrada del cliente.
 */
function obtenerElemento<
  T extends Element,
>(
  selector: string,
): T {
  const elemento =
    document.querySelector<T>(
      selector,
    );

  if (elemento === null) {
    throw new Error(
      `No se encontró ${selector}.`,
    );
  }

  return elemento;
}

/**
 * Inicia el cliente completo con acceso, mapa, escenas y movimiento del avatar.
 */
export function iniciarAplicacion():
  void {
  const panelAcceso = obtenerElemento<HTMLElement>("#panelAcceso");
  const mundoCampus = obtenerElemento<HTMLElement>("#mundoCampus");
  const vistaMapa =
    obtenerElemento<HTMLElement>(
      "#vistaMapa",
    );

  const vistaSala =
    obtenerElemento<HTMLElement>(
      "#vistaSala",
    );

  const canvasSala =
    obtenerElemento<HTMLCanvasElement>(
      "#salaCampus",
    );

  const tituloSala =
    obtenerElemento<HTMLElement>(
      "#tituloSala",
    );

  const estadoSala =
    obtenerElemento<HTMLElement>(
      "#estadoSala",
    );

  const estadoSeleccion =
    obtenerElemento<HTMLElement>(
      "#estadoSeleccion",
    );

  const botonVolver =
    obtenerElemento<HTMLButtonElement>(
      "#volverMapa",
    );

  const formularioChat = obtenerElemento<HTMLFormElement>("#formChat");
  const panelMinijuego = obtenerElemento<HTMLElement>("#minijuegoComunicacion");
  const reiniciarMinijuego = iniciarMinijuegoComunicacion(async (resultado, respuestas) => {
    const sesion = controlAcceso?.exigirSesionActual();
    if (sesion === undefined || estadoSalaActual === null || partidaComunicacionId === null) {
      throw new Error("La partida o la sesión no están disponibles.");
    }
    const conexion = entregarResultadoDeLaGuia(
      estadoSalaActual, resultado, partidaComunicacionId,
      (evidencia) => acreditarRecompensaPartida({
        urlBase: origenServidor,
        usuarioId: sesion.usuarioId,
        ficha: sesion.ficha,
        partidaId: evidencia.partidaId,
        salaId: evidencia.salaId,
        rondaId: rondaComunicacionSocial.id,
        respuestas,
      }),
    );
    if (!conexion.conectado) throw new Error("La guía no abrió esta partida.");
    const acreditacion = await conexion.respuesta;
    if (acreditacion.ok || acreditacion.error === "partidaDuplicada") {
      if (controlAcceso?.obtenerSesion()?.ficha === sesion.ficha) actualizarSesionInventario(sesion);
      return acreditacion.ok
        ? `¡Reto completado! Ganaste ${acreditacion.monedasGanadas} monedas. Saldo: ${acreditacion.monedasTotales}.`
        : "Esta partida ya fue acreditada. Consulta tu saldo en el inventario.";
    }
    throw new Error(`No se pudo acreditar la partida: ${acreditacion.error}`);
  });
  const panelMinijuegoCasa = obtenerElemento<HTMLElement>("#minijuegoCasaEstudiante");
  const reiniciarMinijuegoCasa = iniciarMinijuegoCasaEstudiante(async (resultado, respuestas) => {
    const sesion = controlAcceso?.exigirSesionActual();
    if (sesion === undefined || estadoSalaActual === null || partidaCafetinId === null) {
      throw new Error("La partida o la sesión no están disponibles.");
    }
    const acreditacion = await acreditarRecorridoCafetin(
      estadoSalaActual, resultado, partidaCafetinId, sesion, respuestas, origenServidor,
    );
    if (acreditacion.ok || acreditacion.error === "partidaDuplicada") {
      if (controlAcceso?.obtenerSesion()?.ficha === sesion.ficha) actualizarSesionInventario(sesion);
      return acreditacion.ok
        ? `¡Bandeja completada! Ganaste ${acreditacion.monedasGanadas} monedas. Saldo: ${acreditacion.monedasTotales}.`
        : "Esta partida ya fue acreditada. Consulta tu saldo en el inventario.";
    }
    throw new Error(`No se pudo acreditar la partida: ${acreditacion.error}`);
  });
  const textoChat = obtenerElemento<HTMLInputElement>("#textoChat");
  const botonesEmote = [
    obtenerElemento<HTMLButtonElement>("#emoteSaludar"),
    obtenerElemento<HTMLButtonElement>("#emoteBailar"),
    obtenerElemento<HTMLButtonElement>("#emoteSentarse"),
  ];

  const contextoSala =
  canvasSala.getContext("2d");

if (contextoSala === null) {
  return;
}

const contextoSalaActivo: CanvasRenderingContext2D =
  contextoSala;

  let estadoSalaActual:
    EstadoSalaLocal | null = null;

  let animacionActual:
    number | null = null;

  let controlAcceso:
    ControlAcceso | null = null;

  let conexionMultijugador:
    ControlMultijugador | null = null;

  let posicionesRemotas:
    Readonly<Record<string, Punto>> = {};
  // La orientación remota se deriva de los cambios de posición, no modifica el protocolo.
  let animacionesRemotas: Readonly<Record<string, AnimacionRemota>> = {};
  // Los NPC comparten la misma animación visual sin intervenir en sus reglas de patrulla.
  let animacionesNpcs: Readonly<Record<string, AnimacionRemota>> = {};

  // Cada emisor conserva su mensaje y vencimiento sin afectar a los demás.
  let burbujas: Readonly<Record<string, string>> = {};
  const vencimientosBurbuja = new Map<string, ReturnType<typeof setTimeout>>();
  let gestos: Readonly<Record<string, GestoEmote>> = {};
  const vencimientosGesto = new Map<string, ReturnType<typeof setTimeout>>();
  let animacionGestos: number | null = null;

  let jugadorLocalId: string | null = null;
  let aparienciaLocal: AparienciaAvatar = aparienciaInicial;
  // El paso es visual y no altera la posición que se transmite al servidor.
  let animacionLocal: { paso: number; direccion: Punto } = { paso: 0, direccion: { x: 0, y: 1 } };
  let aspectosJugadores: Readonly<Record<string, AspectoConectado>> = {};
  let generacionConexion = 0;
  let partidaComunicacionId: string | null = null;
  let partidaCafetinId: string | null = null;

  /**
   * Detiene cualquier animación activa del avatar.
   */
  function detenerAnimacion():
    void {
    if (
      animacionActual !== null
    ) {
      cancelAnimationFrame(
        animacionActual,
      );

      animacionActual = null;
    }
  }

  function redibujarSalaActual(): void {
    if (estadoSalaActual === null) return;

    dibujarSalaLocal(
      contextoSalaActivo,
      estadoSalaActual,
      posicionesRemotas,
      jugadorLocalId ?? undefined,
      burbujas,
      gestos,
      aspectosJugadores,
      animacionLocal,
      performance.now(),
      animacionesRemotas,
      animacionesNpcs,
      true,
    );
  }

  // Pulso ambiental: mueve a los NPC no guías y anima gestos aunque el avatar esté quieto.
  setInterval(() => {
    if (estadoSalaActual === null) return;
    const antes = estadoSalaActual;
    estadoSalaActual = avanzarAmbientacionSala(antes);
    const posicionesAnteriores = Object.fromEntries(antes.npcs.map((npc) => [npc.id, npc.posicion]));
    const posicionesActuales = Object.fromEntries(estadoSalaActual.npcs.map((npc) => [npc.id, npc.posicion]));
    animacionesNpcs = actualizarAnimacionesRemotas(posicionesAnteriores, posicionesActuales, animacionesNpcs, performance.now());
    redibujarSalaActual();
  }, 120);
  // Solo mantiene cuadros activos mientras haya un gesto visible en la sala.
  function animarGestos(): void {
    if (estadoSalaActual === null || Object.keys(gestos).length === 0) {
      animacionGestos = null;
      return;
    }
    redibujarSalaActual();
    animacionGestos = requestAnimationFrame(animarGestos);
  }

  function cerrarConexionMultijugador(): void {
    generacionConexion += 1;

    const conexion = conexionMultijugador;
    conexionMultijugador = null;
    conexion?.cerrar();

    posicionesRemotas = {};
    animacionesRemotas = {};
    animacionesNpcs = {};
    jugadorLocalId = null;
    aspectosJugadores = {};
    for (const vencimiento of vencimientosBurbuja.values()) clearTimeout(vencimiento);
    vencimientosBurbuja.clear();
    burbujas = {};
    for (const vencimiento of vencimientosGesto.values()) clearTimeout(vencimiento);
    vencimientosGesto.clear();
    gestos = {};
    if (animacionGestos !== null) cancelAnimationFrame(animacionGestos);
    animacionGestos = null;
    textoChat.value = "";
  }

  /**
   * Devuelve al estudiante al mapa y limpia el estado de la sala actual.
   */
  function volverAlMapa():
    void {
    detenerAnimacion();
    cerrarConexionMultijugador();

    estadoSalaActual = null;
    partidaComunicacionId = null;
    partidaCafetinId = null;
    destinoSala = null;

    delete estadoSeleccion.dataset
      .salaId;

    vistaSala.hidden = true;
    panelMinijuego.hidden = true;
    panelMinijuegoCasa.hidden = true;
    reiniciarMinijuegoCasa();
    reiniciarMinijuego();
    vistaMapa.hidden = false;
    const sesion = controlAcceso?.obtenerSesion();
    if (sesion !== null && sesion !== undefined) actualizarSesionInventario(sesion);

    estadoSeleccion.textContent =
      "Selecciona una zona del campus.";
  }

  /**
   * Avanza el avatar cuadro a cuadro hasta alcanzar el destino seleccionado.
   */
  function animarAvatar():
    void {
    if (
      estadoSalaActual === null
    ) {
      animacionActual = null;
      return;
    }

    const posicionAnterior = estadoSalaActual.posicion;
    estadoSalaActual =
      avanzarSalaLocal(
        estadoSalaActual,
      );

    const alcanzado = avatarEnDestino(estadoSalaActual);
    const direccion = {
      x: estadoSalaActual.posicion.x - posicionAnterior.x,
      y: estadoSalaActual.posicion.y - posicionAnterior.y,
    };
    animacionLocal = {
      direccion: direccion.x === 0 && direccion.y === 0 ? animacionLocal.direccion : direccion,
      paso: alcanzado ? 0 : Math.sin(performance.now() / 100) * 3,
    };
    conexionMultijugador?.enviarPosicion(
      estadoSalaActual.posicion,
      alcanzado,
    );
    redibujarSalaActual();

    if (alcanzado) {
      animacionActual = null;

      estadoSala.textContent =
        estadoSalaActual.salaId === "casaEstudiante"
          ? `Destino alcanzado · ${seccionCasaAmpliadaEnPunto(estadoSalaActual.posicion)}.`
          : "Destino alcanzado.";

      return;
    }

    animacionActual =
      requestAnimationFrame(
        animarAvatar,
      );
  }

  /**
   * Abre una de las dos escenas asignadas después de comprobar la sesión.
   */
  function abrirSala(
    salaId: IdSala,
  ): boolean {
    if (
      controlAcceso === null
    ) {
      return false;
    }

    let sesion: ReturnType<ControlAcceso["exigirSesionActual"]>;

    try {
      sesion = controlAcceso.exigirSesionActual();
    } catch {
      return false;
    }

    const escena =
      buscarEscenaSala(
        salaId,
      );

    if (escena === null) {
      return false;
    }

    detenerAnimacion();
    cerrarConexionMultijugador();

    const generacionActual = generacionConexion;
    jugadorLocalId = String(sesion.usuarioId);
    aspectosJugadores = {
      [jugadorLocalId]: { nombre: sesion.nombre, apariencia: aparienciaLocal },
    };

    const estadoInicial = crearEstadoSalaLocal(salaId);
    const columnaSpawn = sesion.usuarioId % 4;
    const filaSpawn = Math.floor(sesion.usuarioId / 4) % 4;
    const puntoBase: Punto = salaId === "casaEstudiante"
      ? {
          x: (escena.ancho / 2) * factorMundoCasa + (columnaSpawn - 1.5) * 28,
          y: (escena.alto / 2) * factorMundoCasa + (filaSpawn - 1.5) * 28,
        }
      : {
          x: Math.max(14, Math.min(escena.ancho - 14, escena.ancho / 2 + (columnaSpawn - 1.5) * 28)),
          y: Math.max(14, Math.min(escena.alto - 14, escena.alto / 2 + (filaSpawn - 1.5) * 28)),
        };
    const posicionInicial: Punto =
      salaId === "casaEstudiante"
        ? ajustarDestinoCasaAmpliada(puntoBase)
        : puntoBase;

    estadoSalaActual = {
      ...estadoInicial,
      posicion: posicionInicial,
      destino: posicionInicial,
    };

    canvasSala.width =
      escena.ancho;

    canvasSala.height =
      escena.alto;

    tituloSala.textContent =
      escena.nombre;

    estadoSala.textContent =
      "Haz clic dentro de la sala para mover el avatar.";

    vistaMapa.hidden = true;
    vistaSala.hidden = false;
    panelMinijuego.hidden = true;
    partidaComunicacionId = salaId === "comunicacionSocial" ? crearPartidaId("comunicacionSocial") : null;
    panelMinijuegoCasa.hidden = true;
    partidaCafetinId = null;
    reiniciarMinijuegoCasa();
    reiniciarMinijuego();

    redibujarSalaActual();
    void cargarRecursosGraficos().then((cargado) => {
      if (cargado && estadoSalaActual?.salaId === salaId) redibujarSalaActual();
    });
    if (salaId === "casaEstudiante") {
      void cargarTexturaSuelo().then((cargado) => {
        if (cargado && estadoSalaActual?.salaId === salaId) redibujarSalaActual();
      });
      void cargarMaterialesCasa().then((cargado) => {
        if (cargado && estadoSalaActual?.salaId === salaId) redibujarSalaActual();
      });
    }
    estadoSala.textContent = "Conectando al servidor multijugador...";

    try {
      conexionMultijugador = conectarSala(
        sesion,
        salaId,
        () => estadoSalaActual?.posicion ?? posicionInicial,
        (posiciones) => {
          if (
            generacionActual !== generacionConexion ||
            estadoSalaActual?.salaId !== salaId
          ) {
            return;
          }

          animacionesRemotas = actualizarAnimacionesRemotas(posicionesRemotas, posiciones, animacionesRemotas, performance.now());
          posicionesRemotas = posiciones;
          redibujarSalaActual();
        },
        (mensaje) => {
          if (
            generacionActual !== generacionConexion ||
            estadoSalaActual?.salaId !== salaId
          ) {
            return;
          }

          estadoSala.textContent = mensaje;
        },
        (jugadorId, texto) => {
          if (generacionActual !== generacionConexion || estadoSalaActual?.salaId !== salaId) return;
          const anterior = vencimientosBurbuja.get(jugadorId);
          if (anterior !== undefined) clearTimeout(anterior);
          burbujas = { ...burbujas, [jugadorId]: texto };
          vencimientosBurbuja.set(jugadorId, setTimeout(() => {
            const siguientes = { ...burbujas };
            delete siguientes[jugadorId];
            burbujas = siguientes;
            vencimientosBurbuja.delete(jugadorId);
            redibujarSalaActual();
          }, 5000));
          redibujarSalaActual();
        },
        (jugadorId, gesto) => {
          if (generacionActual !== generacionConexion || estadoSalaActual?.salaId !== salaId) return;
          const anterior = vencimientosGesto.get(jugadorId);
          if (anterior !== undefined) clearTimeout(anterior);
          gestos = { ...gestos, [jugadorId]: gesto };
          if (animacionGestos === null) animacionGestos = requestAnimationFrame(animarGestos);
          vencimientosGesto.set(jugadorId, setTimeout(() => {
            const siguientes = { ...gestos };
            delete siguientes[jugadorId];
            gestos = siguientes;
            vencimientosGesto.delete(jugadorId);
            redibujarSalaActual();
          }, duracionGestoMs));
          redibujarSalaActual();
        },
        (aspectos) => {
          if (generacionActual !== generacionConexion || estadoSalaActual?.salaId !== salaId) return;
          aspectosJugadores = aspectos;
          redibujarSalaActual();
        },
        aparienciaLocal,
      );
    } catch {
      estadoSala.textContent =
        "No se pudo iniciar la conexion multijugador.";
    }

    return true;
  }

  /**
   * Convierte el clic dentro de una sala en un nuevo destino del avatar.
   */
  function procesarClicSala(
    evento: MouseEvent,
  ): void {
    if (
      estadoSalaActual === null
    ) {
      return;
    }

    if (
      controlAcceso === null
    ) {
      volverAlMapa();
      return;
    }

    try {
      controlAcceso
        .exigirSesionActual();
    } catch {
      estadoSala.textContent =
        "La sesión ya no es válida.";

      volverAlMapa();
      return;
    }

    const destino =
      obtenerDestinoSalaDesdeEvento(
        evento,
        canvasSala,
        estadoSalaActual.salaId,
        estadoSalaActual.posicion,
      );

    const minijuegoAntes =
      estadoSalaActual.minijuegoAbierto;

    estadoSalaActual =
      establecerDestinoSala(
        estadoSalaActual,
        destino,
      );

    const minijuegoAbierto =
      estadoSalaActual.minijuegoAbierto;

    if (minijuegoAbierto?.minijuegoId === "contrastarNoticia") {
      panelMinijuego.hidden = false;
    }
    if (estadoSalaActual.salaId === "casaEstudiante" &&
        minijuegoAbierto?.minijuegoId === "bandejaSinDesperdicio") {
      if (partidaCafetinId === null) partidaCafetinId = crearPartidaId("casaEstudiante");
      panelMinijuegoCasa.hidden = false;
    }

    estadoSala.textContent =
      minijuegoAntes === null &&
      minijuegoAbierto !== null
        ? minijuegoAbierto.aviso
        : estadoSalaActual.salaId === "casaEstudiante"
          ? `Moviendo hacia ${seccionCasaAmpliadaEnPunto(estadoSalaActual.destino)}...`
          : "Moviendo avatar...";

    if (
      animacionActual === null
    ) {
      animacionActual =
        requestAnimationFrame(
          animarAvatar,
        );
    }
  }

  canvasSala.addEventListener(
    "click",
    procesarClicSala,
  );

  const alternarBarra = obtenerElemento<HTMLButtonElement>("#alternarBarra");
  alternarBarra.addEventListener("click", () => {
    const visible = document.body.classList.toggle("menuSalaVisible");
    alternarBarra.setAttribute("aria-expanded", String(visible));
    alternarBarra.textContent = visible ? "✕ Ocultar menú" : "☰ Menú";
    if (!visible) document.querySelector<HTMLElement>(".panelCampus:popover-open")?.hidePopover();
  });

  // Cada reto se cierra sin abandonar la sala ni perder las respuestas seleccionadas.
  for (const boton of document.querySelectorAll<HTMLButtonElement>(".cerrarReto")) {
    boton.addEventListener("click", () => {
      const panel = boton.closest<HTMLElement>("section");
      if (panel !== null) panel.hidden = true;
    });
  }

  // Conserva el texto si la conexión no está disponible para que pueda reenviarse.
  formularioChat.addEventListener("submit", (evento) => {
    evento.preventDefault();
    if (conexionMultijugador?.enviarChat(textoChat.value)) {
      textoChat.value = "";
    } else {
      estadoSala.textContent = "Escribe un mensaje y espera la conexión a la sala.";
    }
  });

  for (const boton of botonesEmote) {
    boton.addEventListener("click", () => {
      const gesto = boton.dataset.gesto;
      if (gesto === undefined || !esGestoEmote(gesto)) return;
      if (!conexionMultijugador?.enviarEmote(gesto)) {
        estadoSala.textContent = "Espera la conexión a la sala para usar un gesto.";
      }
    });
  }

  botonVolver.addEventListener(
    "click",
    volverAlMapa,
  );

  const actualizarSesionInventario = iniciarInventario(() => {
    controlAcceso?.soltarSesion();
  }, (apariencia) => {
    aparienciaLocal = apariencia ?? aparienciaInicial;
    if (jugadorLocalId === null) return;
    const actual = aspectosJugadores[jugadorLocalId];
    aspectosJugadores = {
      ...aspectosJugadores,
      [jugadorLocalId]: {
        nombre: actual?.nombre ?? controlAcceso?.obtenerSesion()?.nombre ?? "",
        apariencia: aparienciaLocal,
      },
    };
    redibujarSalaActual();
  });

  controlAcceso =
    iniciarInterfazAcceso(
      (sesion) => {
        panelAcceso.hidden = sesion !== null;
        mundoCampus.hidden = sesion === null;
        if (sesion === null) {
          document.querySelector<HTMLElement>(".panelCampus:popover-open")?.hidePopover();
        }
        actualizarSesionInventario(sesion);
        if (
          sesion === null &&
          estadoSalaActual !== null
        ) {
          volverAlMapa();
        }
      },
    );

  iniciarMapa(
    abrirSala,
  );
}

/**
 * Arranca automáticamente el cliente completo únicamente dentro del navegador.
 */
function iniciarEnNavegador():
  void {
  if (
    typeof document !==
    "undefined"
  ) {
    iniciarAplicacion();
  }
}

iniciarEnNavegador();
