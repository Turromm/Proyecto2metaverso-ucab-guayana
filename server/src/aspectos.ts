import { textoAMensaje, type Mensaje, type NombreMensaje } from "../../shared/src/mensaje.js";
import type { RelojActividad } from "./actividad.js";
import type { JugadorEnSala } from "./presencia.js";
import type { SesionCampus } from "./sesion.js";

// Identifica el transporte interceptado por la capa transversal del servidor.
export type CanalAspecto = "http" | "socket";

// Resume el desenlace de acceso o ciclo de vida registrado en la bitácora.
export type ResultadoAspecto = "permitido" | "denegado" | "cerrado";

// Registro inmutable de auditoría, autenticación y tiempo de una operación del campus.
export interface EntradaBitacora {
  readonly canal: CanalAspecto;
  readonly operacion: string;
  readonly usuarioId: string | null;
  readonly salaId: string | null;
  readonly resultado: ResultadoAspecto;
  readonly duracionMs: number;
  readonly instanteIso: string;
}

// Datos verificados que recibe una ruta HTTP protegida tras superar el interceptor.
export interface ContextoHttpAutenticado {
  readonly ficha: string;
  readonly sesion: SesionCampus;
  readonly mensaje: Mensaje<unknown>;
}

// Datos verificados que recibe un comando de sala por WebSocket tras superar el interceptor.
export interface ContextoSocketAutenticado {
  readonly ficha: string;
  readonly sesion: SesionCampus;
  readonly jugador: JugadorEnSala;
}

// Contrato mínimo de sesiones requerido por el interceptor de autenticación.
export interface ValidadorSesionAspecto {
  consultar(ficha: string): SesionCampus | null;
}

// Contrato mínimo de permanencia requerido para medir entradas y salidas de sala.
export interface MedidorPermanenciaAspecto {
  registrarEntrada(conexionId: string, usuarioId: number, salaId: string): number;
  registrarSalida(conexionId: string): unknown;
}

// Dependencias inyectadas al wrapper transversal para mantenerlo desacoplado del juego.
export interface DependenciasAspectos {
  readonly sesiones: ValidadorSesionAspecto;
  readonly actividad: MedidorPermanenciaAspecto;
  readonly reloj?: RelojActividad | undefined;
}

// Límite máximo de entradas retenidas en memoria para evitar crecimiento indefinido.
const limiteEntradasBitacora = 250;

// Reloj por defecto para medir tiempos monotónicos y sellos ISO en los interceptores.
const relojAspectosPorDefecto: RelojActividad = {
  ahoraMonotono: () => performance.now(),
  ahoraIso: () => new Date().toISOString(),
};

// Extrae la ficha opaca desde una carga desconocida sin mutar el mensaje entrante.
export function extraerFichaCarga(carga: unknown): string | null {
  if (carga === null || typeof carga !== "object") {
    return null;
  }
  const ficha = (carga as Record<string, unknown>)["ficha"];
  if (typeof ficha !== "string" || ficha.length === 0) {
    return null;
  }
  return ficha;
}

// Construye los interceptores transversales de acceso, medición de tiempos y bitácora.
export function crearEnvoltorioAspectos(dependencias: DependenciasAspectos) {
  const reloj = dependencias.reloj ?? relojAspectosPorDefecto;
  let bitacora: readonly EntradaBitacora[] = [];

  // Añade una entrada inmutable a la bitácora respetando el tope configurado.
  function anotarBitacora(
    canal: CanalAspecto,
    operacion: string,
    usuarioId: string | null,
    salaId: string | null,
    resultado: ResultadoAspecto,
    inicioMonotono: number,
  ): void {
    const duracionMs = Math.max(0, Math.floor(reloj.ahoraMonotono() - inicioMonotono));
    const nuevaEntrada: EntradaBitacora = {
      canal,
      operacion,
      usuarioId,
      salaId,
      resultado,
      duracionMs,
      instanteIso: reloj.ahoraIso(),
    };
    const recortada =
      bitacora.length >= limiteEntradasBitacora
        ? bitacora.slice(bitacora.length - limiteEntradasBitacora + 1)
        : bitacora;
    bitacora = [...recortada, nuevaEntrada];
  }

  // Intercepta una ruta HTTP protegida verificando ficha, sesión, origen opcional y duración.
  function interceptarHttpProtegido(
    operacion: string,
    tipoEsperado: NombreMensaje,
    textoCuerpo: string | null,
    exigirOrigenSesion: boolean,
    alDenegar: () => void,
    ejecutar: (contexto: ContextoHttpAutenticado) => void,
  ): void {
    const inicio = reloj.ahoraMonotono();
    const mensaje = textoCuerpo === null ? null : textoAMensaje(textoCuerpo);
    const ficha = mensaje?.tipo === tipoEsperado ? extraerFichaCarga(mensaje.carga) : null;
    const sesion = ficha === null ? null : dependencias.sesiones.consultar(ficha);
    const origenValido = !exigirOrigenSesion || (mensaje !== null && sesion !== null && mensaje.origen === sesion.usuarioId);
    if (mensaje === null || ficha === null || sesion === null || !origenValido) {
      anotarBitacora("http", operacion, sesion?.usuarioId ?? null, mensaje?.salaId ?? null, "denegado", inicio);
      alDenegar();
      return;
    }
    ejecutar({ ficha, sesion, mensaje });
    anotarBitacora("http", operacion, sesion.usuarioId, mensaje.salaId, "permitido", inicio);
  }

  // Intercepta un evento WebSocket de sala verificando sesión viva, pertenencia y tiempo de proceso.
  function interceptarEventoSala(
    operacion: string,
    ficha: string | undefined,
    jugador: JugadorEnSala | undefined,
    alSesionInvalida: () => void,
    ejecutar: (contexto: ContextoSocketAutenticado) => void,
  ): void {
    const inicio = reloj.ahoraMonotono();
    const sesion = ficha === undefined ? null : dependencias.sesiones.consultar(ficha);
    if (ficha === undefined || ficha.trim().length === 0 || sesion === null) {
      anotarBitacora("socket", operacion, jugador?.jugadorId ?? null, jugador?.salaId ?? null, "denegado", inicio);
      alSesionInvalida();
      return;
    }
    if (jugador === undefined || jugador.jugadorId !== sesion.usuarioId) {
      anotarBitacora("socket", operacion, sesion.usuarioId, jugador?.salaId ?? null, "denegado", inicio);
      return;
    }
    ejecutar({ ficha, sesion, jugador });
    anotarBitacora("socket", operacion, sesion.usuarioId, jugador.salaId, "permitido", inicio);
  }

  // Registra en actividad y bitácora la entrada o cambio de sala de una conexión autenticada.
  function registrarEntradaConexion(
    conexionId: string,
    anterior: JugadorEnSala | undefined,
    actual: JugadorEnSala,
  ): void {
    const inicio = reloj.ahoraMonotono();
    if (anterior?.salaId !== actual.salaId || anterior.jugadorId !== actual.jugadorId) {
      dependencias.actividad.registrarSalida(conexionId);
      dependencias.actividad.registrarEntrada(conexionId, Number(actual.jugadorId), actual.salaId);
    }
    anotarBitacora("socket", "entrarSala", actual.jugadorId, actual.salaId, "permitido", inicio);
  }

  // Registra la desconexión o expulsión de un socket cerrando su tramo de permanencia.
  function registrarSalidaConexion(
    conexionId: string,
    jugador: JugadorEnSala | undefined,
    operacion = "cerrarConexion",
  ): void {
    const inicio = reloj.ahoraMonotono();
    dependencias.actividad.registrarSalida(conexionId);
    anotarBitacora("socket", operacion, jugador?.jugadorId ?? null, jugador?.salaId ?? null, "cerrado", inicio);
  }

  // Devuelve una copia inmutable de la bitácora acumulada hasta el momento.
  function consultarBitacora(): readonly EntradaBitacora[] {
    return [...bitacora];
  }

  return {
    interceptarHttpProtegido,
    interceptarEventoSala,
    registrarEntradaConexion,
    registrarSalidaConexion,
    consultarBitacora,
  };
}
