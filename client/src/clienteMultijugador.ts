import {
  aparienciaInicial,
  validarApariencia,
  type AparienciaAvatar,
} from "../../shared/src/apariencia.js";
import type { IdSala } from "../../shared/src/catalogoSalas.js";
import {
  esGestoEmote,
  rutaSocket,
  type GestoEmote,
} from "../../shared/src/contratoServidor.js";
import {
  crearMensaje,
  mensajeATexto,
  textoAMensaje,
} from "../../shared/src/mensaje.js";
import type { Punto } from "../../shared/src/movimiento.js";
import type { SesionCliente } from "./acceso.js";
import { origenServidor } from "./acceso.js";
import { actualizarPosiciones } from "./movimiento.js";
import type { AspectoConectado } from "./salaCliente.js";

export interface ControlMultijugador {
  enviarPosicion(posicion: Punto, forzar?: boolean): void;
  enviarChat(texto: string): boolean;
  enviarEmote(gesto: GestoEmote): boolean;
  cerrar(): void;
}

type AlActualizarPosiciones = (
  posiciones: Readonly<Record<string, Punto>>,
) => void;

type AlCambiarEstado = (mensaje: string) => void;

// La sala necesita la identidad del emisor para colocar su propia burbuja.
type AlRecibirChat = (jugadorId: string, texto: string) => void;

// La sala necesita el emisor para mostrar saludar, bailar o sentarse junto a su avatar.
type AlRecibirEmote = (jugadorId: string, gesto: GestoEmote) => void;

// La sala pinta el usuario y el aspecto de cada avatar que entra, se mueve o sale.
type AlConocerAspectos = (aspectos: Readonly<Record<string, AspectoConectado>>) => void;

// Reconoce el usuario y el aspecto anunciados al entrar o actualizar apariencia en la sala.
function leerAspecto(carga: unknown): AspectoConectado | null {
  if (carga === null || typeof carga !== "object") {
    return null;
  }

  const registro = carga as Record<string, unknown>;
  const nombre = registro["nombre"];
  if (typeof nombre !== "string" || nombre.trim().length === 0) {
    return null;
  }

  const candidata = registro["apariencia"] ?? registro;
  const validada = validarApariencia(candidata);
  return {
    nombre: nombre.trim(),
    apariencia: validada.ok ? validada.apariencia : aparienciaInicial,
  };
}

// Compara usuario, color, ropa y accesorio para no redibujar el mismo aspecto.
function mismoAspecto(primero: AspectoConectado, segundo: AspectoConectado): boolean {
  return primero.nombre === segundo.nombre
    && primero.apariencia.color === segundo.apariencia.color
    && primero.apariencia.ropa === segundo.apariencia.ropa
    && primero.apariencia.accesorio === segundo.apariencia.accesorio;
}

// Conserva el aspecto anunciado al entrar y lo retira al salir, sin borrar al estudiante local.
function actualizarAspectos(
  aspectos: Readonly<Record<string, AspectoConectado>>,
  texto: string,
  salaId: string,
  jugadorLocalId: string,
): Readonly<Record<string, AspectoConectado>> {
  const mensaje = textoAMensaje(texto);
  if (mensaje === null || mensaje.salaId !== salaId) {
    return aspectos;
  }

  if (mensaje.tipo === "salirSala") {
    if (mensaje.origen === jugadorLocalId || aspectos[mensaje.origen] === undefined) {
      return aspectos;
    }
    const copia = { ...aspectos };
    delete copia[mensaje.origen];
    return copia;
  }

  if (mensaje.tipo !== "entrarSala") {
    return aspectos;
  }

  const aspecto = leerAspecto(mensaje.carga);
  const anterior = aspectos[mensaje.origen];
  if (aspecto === null || (anterior !== undefined && mismoAspecto(anterior, aspecto))) {
    return aspectos;
  }

  return { ...aspectos, [mensaje.origen]: aspecto };
}

const intervaloEnvioMs = 50;

function mismaPosicion(
  primera: Punto | null,
  segunda: Punto,
): boolean {
  return (
    primera !== null &&
    primera.x === segunda.x &&
    primera.y === segunda.y
  );
}

function obtenerUrlSocket(): string {
  const url = new URL(rutaSocket, origenServidor);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
}

export function conectarSala(
  sesion: SesionCliente,
  salaId: IdSala,
  obtenerPosicionActual: () => Punto,
  alActualizar: AlActualizarPosiciones,
  alCambiarEstado: AlCambiarEstado,
  alRecibirChat: AlRecibirChat,
  alRecibirEmote: AlRecibirEmote = () => {},
  alConocerAspectos: AlConocerAspectos = () => {},
  aparienciaLocalInicial: AparienciaAvatar = aparienciaInicial,
): ControlMultijugador {
  const socket = new WebSocket(obtenerUrlSocket());
  const jugadorLocalId = String(sesion.usuarioId);
  const aspectoLocal: AspectoConectado = {
    nombre: sesion.nombre,
    apariencia: aparienciaLocalInicial,
  };

  let posiciones: Readonly<Record<string, Punto>> = {};
  let aspectos: Readonly<Record<string, AspectoConectado>> = {
    [jugadorLocalId]: aspectoLocal,
  };
  let ultimaPosicionEnviada: Punto | null = null;
  let ultimoEnvio = 0;
  let cerradoManualmente = false;
  let errorDeConexion = false;

  socket.addEventListener("open", () => {
    if (cerradoManualmente) return;

    const entrada = crearMensaje(
      "entrarSala",
      String(sesion.usuarioId),
      salaId,
      { ficha: sesion.ficha },
    );

    socket.send(mensajeATexto(entrada));

    const posicionInicial = obtenerPosicionActual();
    const movimientoInicial = crearMensaje(
      "mover",
      String(sesion.usuarioId),
      salaId,
      { x: posicionInicial.x, y: posicionInicial.y },
    );

    socket.send(mensajeATexto(movimientoInicial));
    ultimaPosicionEnviada = {
      x: posicionInicial.x,
      y: posicionInicial.y,
    };
    ultimoEnvio = Date.now();

    alCambiarEstado("Conectado. Esperando a otros estudiantes.");
  });

  alConocerAspectos(aspectos);

  socket.addEventListener("message", (evento: MessageEvent) => {
    if (cerradoManualmente || typeof evento.data !== "string") return;

    const siguientesAspectos = actualizarAspectos(
      aspectos,
      evento.data,
      salaId,
      jugadorLocalId,
    );
    if (siguientesAspectos !== aspectos) {
      aspectos = siguientesAspectos;
      alConocerAspectos(aspectos);
    }

    const mensaje = textoAMensaje(evento.data);
    if (mensaje?.tipo === "chat" && mensaje.salaId === salaId &&
        mensaje.carga !== null && typeof mensaje.carga === "object") {
      const texto = (mensaje.carga as Record<string, unknown>).texto;
      if (typeof texto === "string" && texto.trim().length > 0) {
        alRecibirChat(mensaje.origen, texto);
      }
      return;
    }

    if (mensaje?.tipo === "emote" && mensaje.salaId === salaId &&
        mensaje.carga !== null && typeof mensaje.carga === "object") {
      const gesto = (mensaje.carga as Record<string, unknown>).gesto;
      if (typeof gesto === "string" && esGestoEmote(gesto)) {
        alRecibirEmote(mensaje.origen, gesto);
      }
      return;
    }

    posiciones = actualizarPosiciones(
      posiciones,
      evento.data,
      salaId,
    );

    alActualizar(posiciones);
  });

  socket.addEventListener("error", () => {
    if (cerradoManualmente) return;

    errorDeConexion = true;
    alCambiarEstado("No se pudo conectar con el servidor multijugador.");
  });

  socket.addEventListener("close", () => {
    posiciones = {};
    aspectos = { [jugadorLocalId]: aspectoLocal };
    alActualizar(posiciones);
    alConocerAspectos(aspectos);

    if (cerradoManualmente) return;

    alCambiarEstado(
      errorDeConexion
        ? "No se pudo mantener la conexion multijugador."
        : "La conexion multijugador se cerro.",
    );
  });

  return {
    // Envía saludar, bailar o sentarse por la conexión de esta sala y espera el eco.
    enviarEmote(gesto: GestoEmote): boolean {
      if (cerradoManualmente || socket.readyState !== WebSocket.OPEN || !esGestoEmote(gesto)) {
        return false;
      }
      try {
        socket.send(mensajeATexto(crearMensaje("emote", String(sesion.usuarioId), salaId, { gesto })));
        return true;
      } catch {
        alCambiarEstado("No se pudo enviar el gesto al servidor.");
        return false;
      }
    },

    // Envía el texto a través de la conexión autenticada y espera el eco del servidor.
    enviarChat(texto: string): boolean {
      if (cerradoManualmente || socket.readyState !== WebSocket.OPEN || texto.trim().length === 0) return false;
      try {
        socket.send(mensajeATexto(crearMensaje("chat", String(sesion.usuarioId), salaId, { texto })));
        return true;
      } catch {
        alCambiarEstado("No se pudo enviar el mensaje al servidor.");
        return false;
      }
    },

    enviarPosicion(posicion: Punto, forzar = false): void {
      if (
        cerradoManualmente ||
        socket.readyState !== WebSocket.OPEN ||
        mismaPosicion(ultimaPosicionEnviada, posicion)
      ) {
        return;
      }

      const ahora = Date.now();

      if (
        !forzar &&
        ultimoEnvio > 0 &&
        ahora - ultimoEnvio < intervaloEnvioMs
      ) {
        return;
      }

      const movimiento = crearMensaje(
        "mover",
        String(sesion.usuarioId),
        salaId,
        { x: posicion.x, y: posicion.y },
      );

      try {
        socket.send(mensajeATexto(movimiento));
        ultimaPosicionEnviada = {
          x: posicion.x,
          y: posicion.y,
        };
        ultimoEnvio = ahora;
      } catch {
        alCambiarEstado("No se pudo enviar el movimiento al servidor.");
      }
    },

    cerrar(): void {
      if (cerradoManualmente) return;

      cerradoManualmente = true;

      if (
        socket.readyState === WebSocket.CONNECTING ||
        socket.readyState === WebSocket.OPEN
      ) {
        socket.close(1000, "Salida de sala");
      }
    },
  };
}
