import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { pathToFileURL } from "node:url";
import { mkdirSync, readFileSync } from "node:fs";
import { aparienciaInicial } from "../../shared/src/apariencia.js";
import { crearMensaje, mensajeATexto, textoAMensaje } from "../../shared/src/mensaje.js";
import { altoMundoCasa, altoSala, anchoMundoCasa, anchoSala, factorMundoCasa } from "../../shared/src/dimensionesSalas.js";
import type { Punto } from "../../shared/src/movimiento.js";
import {
  puertoServidor,
  rutaRegistro,
  rutaInicioSesion,
  rutaCerrarSesion,
  rutaPerfil,rutaApariencia,rutaRecompensa,
  rutaSalud,
  rutaSocket,
  type SolicitudRegistro,
} from "../../shared/src/contratoServidor.js";
import {
  abrirPersistencia,
  type RepositorioPersistencia,
} from "./persistencia.js";
import { registrarUsuario } from "./registro.js";
import { crearGestorSesiones } from "./sesion.js";
import { crearGestorActividad, type RelojActividad } from "./actividad.js";
import {
  actualizarAparienciaJugador,
  entrarJugador,
  estadoVacio,
  salirJugador,
  ocupantesDeSala,
  type EstadoPresencia,
  type ResultadoPresencia,
} from "./presencia.js";
import { abrirSocketTexto, type SocketTexto } from "./marcoSocket.js";
import { aceptarMensajeChat } from "./chat.js";
import { aceptarMensajeEmote } from "./emote.js";
import {
  crearEnvoltorioAspectos,
  extraerFichaCarga,
  type EntradaBitacora,
} from "./aspectos.js";
import {
  palabrasProhibidasBase,
  type PalabrasProhibidas,
} from "../../shared/src/reglasPuras.js";

// Tope del JSON de alta, para no leer un cuerpo enorme en el proceso del campus.
const limiteCuerpo = 4096;

// Dependencias con las que se arma el proceso HTTP del campus.
export interface OpcionesServidor {
  persistencia: RepositorioPersistencia;
  relojActividad?: RelojActividad;
  // Sin términos configurados, el chat conserva el texto original.
  palabrasProhibidas?: PalabrasProhibidas;
}

// Servidor ya creado, todavía sin puerto hasta que se le pide escuchar.
export interface ServidorCampus {
  escuchar(puerto: number): Promise<number>;
  cerrar(): Promise<void>;
  consultarBitacora(): readonly EntradaBitacora[];
}

// Separa la ruta del query para comparar /registro y /campus.
function rutaDe(url: string | undefined): string {
  if (url === undefined) {
    return "";
  }

  const corte = url.indexOf("?");
  return corte === -1 ? url : url.slice(0, corte);
}

/**
- Habilita únicamente los orígenes locales utilizados por el cliente
- durante la integración del metaverso sin permitir orígenes arbitrarios.
 */
function prepararCors(
  pedido: IncomingMessage,
  respuesta: ServerResponse,
): void {
  const origen = pedido.headers.origin;

  if (
    origen !== "http://localhost:4173" &&
    origen !== "http://127.0.0.1:4173"
  ) {
    return;
  }

  respuesta.setHeader(
    "access-control-allow-origin",
    origen,
  );

  respuesta.setHeader(
    "access-control-allow-methods",
    "GET, POST, OPTIONS",
  );

  respuesta.setHeader(
    "access-control-allow-headers",
    "content-type",
  );

  respuesta.setHeader(
    "vary",
    "Origin",
  );
}

// Lee un archivo estático relativo a la raíz del proyecto en ejecución.
function leerArchivoProyecto(rutaRelativa: string): string | null {
  const rutasCandidatas = [
    new URL(`../../../${rutaRelativa}`, import.meta.url),
    new URL(`../../${rutaRelativa}`, import.meta.url),
  ];

  for (const ubicacion of rutasCandidatas) {
    try {
      const bytes = readFileSync(ubicacion);
      return new TextDecoder().decode(bytes);
    } catch {
      // Prueba la siguiente ruta si cambia la profundidad entre src y dist.
    }
  }

  return null;
}

// Envía HTML o JavaScript compilado para que el cliente cargue desde Railway.
function responderArchivo(
  respuesta: ServerResponse,
  tipoContenido: string,
  contenido: string,
): void {
  respuesta.writeHead(200, {
    "content-type": `${tipoContenido}; charset=utf-8`,
    "cache-control": "no-store",
    connection: "close",
  });

  respuesta.end(contenido);
}

// Escribe JSON y evita que el navegador guarde un alta o una ficha.
function responder(
  respuesta: ServerResponse,
  estadoHttp: number,
  cuerpo: unknown,
): void {
  respuesta.writeHead(estadoHttp, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    connection: "close",
  });

  respuesta.end(JSON.stringify(cuerpo));
}

// Junta el cuerpo del alta y corta si pasa el tope.
function leerCuerpo(
  pedido: IncomingMessage,
): Promise<string | null> {
  return new Promise((resolver) => {
    const trozos: Uint8Array[] = [];
    let total = 0;
    let descartado = false;

    pedido.on("data", (trozo) => {
      total += trozo.length;

      if (total > limiteCuerpo) {
        descartado = true;
        resolver(null);
        return;
      }

      trozos.push(trozo);
    });

    pedido.on("end", () => {
      if (descartado) {
        return;
      }

      const junto = new Uint8Array(total);
      let cursor = 0;

      for (const trozo of trozos) {
        junto.set(trozo, cursor);
        cursor += trozo.length;
      }

      resolver(new TextDecoder().decode(junto));
    });

    pedido.on("error", () => resolver(null));
  });
}

// Acepta solo un objeto con nombre y clave en texto.
function leerSolicitud(
  texto: string,
): SolicitudRegistro | null {
  try {
    const valor: unknown = JSON.parse(texto);

    if (valor === null || typeof valor !== "object") {
      return null;
    }

    const campos = valor as Record<string, unknown>;

    if (
      typeof campos.nombre !== "string" ||
      typeof campos.clave !== "string"
    ) {
      return null;
    }

    return {
      nombre: campos.nombre,
      clave: campos.clave,
    };
  } catch {
    return null;
  }
}

// Lee la ficha que la conexión presenta al entrar a una sala.
function leerFicha(
  carga: unknown,
): string | null {
  if (
    carga === null ||
    typeof carga !== "object"
  ) {
    return null;
  }

  const ficha =
    (carga as Record<string, unknown>).ficha;

  if (
    typeof ficha !== "string" ||
    ficha.length === 0
  ) {
    return null;
  }

  return ficha;
}

// Levanta HTTP y WebSocket en un mismo proceso y ata cada socket a un estudiante.
export function crearServidor(
  opciones: OpcionesServidor,
): ServidorCampus {
  const sesiones =
    crearGestorSesiones(opciones.persistencia);
  const actividad =
    crearGestorActividad(opciones.persistencia, opciones.relojActividad);
  const aspectos =
    crearEnvoltorioAspectos({
      sesiones,
      actividad,
      reloj: opciones.relojActividad,
    });
  const catalogoModeracion =
    opciones.palabrasProhibidas ?? palabrasProhibidasBase;

  const conexiones =
    new Map<string, SocketTexto>();

  const fichasConexion =
    new Map<string, string>();

  const posiciones =
    new Map<string, Punto>();

  let estado: EstadoPresencia =
    estadoVacio;

  let siguienteConexion = 0;

  // Aplica un cambio de presencia y reparte los avisos a las conexiones vivas.
  function aplicar(
    resultado: ResultadoPresencia,
  ): void {
    estado = resultado.estado;

    for (
      const conexionId
      of resultado.conexionesACerrar
    ) {
      aspectos.registrarSalidaConexion(conexionId, estado[conexionId], "reemplazarConexion");
      const conexion =
        conexiones.get(conexionId);

      conexiones.delete(conexionId);
      fichasConexion.delete(conexionId);
      posiciones.delete(conexionId);

      conexion?.cerrar();
    }

    for (
      const aviso
      of resultado.avisos
    ) {
      if (
        resultado.conexionesACerrar.includes(
          aviso.conexionId,
        )
      ) {
        continue;
      }

      conexiones
        .get(aviso.conexionId)
        ?.enviarTexto(
          mensajeATexto(aviso.mensaje),
        );
    }
  }

  // Al caer el socket, saca al estudiante de la sala y avisa a los que quedan.
  function alCerrar(
    conexionId: string,
  ): void {
    if (
      !conexiones.has(conexionId) &&
      estado[conexionId] === undefined
    ) {
      return;
    }

    aspectos.registrarSalidaConexion(conexionId, estado[conexionId]);
    conexiones.delete(conexionId);
    fichasConexion.delete(conexionId);
    posiciones.delete(conexionId);

    aplicar(
      salirJugador(
        estado,
        conexionId,
      ),
    );
  }

  // Entra a la sala solo si la ficha corresponde al estudiante que dice ser.
  function alTexto(
    conexionId: string,
    texto: string,
  ): void {
    const mensaje =
      textoAMensaje(texto);

    if (mensaje === null) {
      return;
    }

    if (mensaje.tipo === "chat") {
      aspectos.interceptarEventoSala(
        "chat",
        fichasConexion.get(conexionId),
        estado[conexionId],
        () => {
          conexiones.get(conexionId)?.cerrar();
          alCerrar(conexionId);
        },
        (contexto) => {
          const aceptado = aceptarMensajeChat(mensaje, contexto, catalogoModeracion);
          if (aceptado === null) return;
          const aviso = mensajeATexto(aceptado);
          for (const ocupante of ocupantesDeSala(estado, aceptado.salaId)) {
            conexiones.get(ocupante.conexionId)?.enviarTexto(aviso);
          }
        },
      );
      return;
    }

    if (mensaje.tipo === "emote") {
      aspectos.interceptarEventoSala(
        "emote",
        fichasConexion.get(conexionId),
        estado[conexionId],
        () => {
          conexiones.get(conexionId)?.cerrar();
          alCerrar(conexionId);
        },
        (contexto) => {
          const aceptado = aceptarMensajeEmote(mensaje, contexto);
          if (aceptado === null) return;
          const aviso = mensajeATexto(aceptado);
          for (const ocupante of ocupantesDeSala(estado, aceptado.salaId)) {
            conexiones.get(ocupante.conexionId)?.enviarTexto(aviso);
          }
        },
      );
      return;
    }

    if (mensaje.tipo === "mover") {
      aspectos.interceptarEventoSala(
        "mover",
        fichasConexion.get(conexionId),
        estado[conexionId],
        () => {
          conexiones.get(conexionId)?.cerrar();
          alCerrar(conexionId);
        },
        ({ jugador }) => {
          if (
            mensaje.origen !== jugador.jugadorId ||
            mensaje.salaId !== jugador.salaId ||
            mensaje.carga === null ||
            typeof mensaje.carga !== "object"
          ) {
            return;
          }
          const punto = mensaje.carga as Record<string, unknown>;
          if (
            typeof punto.x !== "number" ||
            typeof punto.y !== "number" ||
            !Number.isFinite(punto.x) ||
            !Number.isFinite(punto.y) ||
            punto.x < 0 ||
            punto.y < 0 ||
            punto.x > (mensaje.salaId === "casaEstudiante" ? anchoMundoCasa : anchoSala) ||
            punto.y > (mensaje.salaId === "casaEstudiante" ? altoMundoCasa : altoSala)
          ) {
            return;
          }
          const posicion = { x: punto.x, y: punto.y };
          posiciones.set(conexionId, posicion);
          const aviso = mensajeATexto(
            crearMensaje("mover", jugador.jugadorId, jugador.salaId, posicion),
          );
          for (const ocupante of ocupantesDeSala(estado, jugador.salaId)) {
            conexiones.get(ocupante.conexionId)?.enviarTexto(aviso);
          }
        },
      );
      return;
    }

    if (
      mensaje.tipo !== "entrarSala"
    ) {
      return;
    }

const ficha =
  extraerFichaCarga(mensaje.carga);

if (ficha === null) {
  conexiones
    .get(conexionId)
    ?.cerrar();

  return;
}

const sesion =
  sesiones.consultar(ficha);

if (
  sesion === null ||
  sesion.usuarioId !== mensaje.origen
) {
  conexiones
    .get(conexionId)
    ?.cerrar();

  return;
}

    const anterior =
      estado[conexionId];

    const aspecto = opciones.persistencia.recuperarApariencia(
      Number(sesion.usuarioId),
    );

    aplicar(
      entrarJugador(
        estado,
        {
          conexionId,
          jugadorId:
            sesion.usuarioId,
          nombre:
            sesion.nombre,
          apariencia: aspecto.ok ? aspecto.apariencia : aparienciaInicial,
          salaId:
            mensaje.salaId,
        },
      ),
    );

    const actual =
      estado[conexionId];

    if (
      actual === undefined ||
      actual.jugadorId !==
        sesion.usuarioId ||
      actual.salaId !==
        mensaje.salaId
    ) {
      return;
    }

    fichasConexion.set(
      conexionId,
      ficha,
    );

    aspectos.registrarEntradaConexion(conexionId, anterior, actual);
    if (
      anterior?.salaId !==
        actual.salaId ||
      anterior.jugadorId !==
        actual.jugadorId
    ) {
      const casa = actual.salaId === "casaEstudiante";
      posiciones.set(
        conexionId,
        {
          x: (anchoSala / 2) * (casa ? factorMundoCasa : 1),
          y: (altoSala / 2) * (casa ? factorMundoCasa : 1),
        },
      );
    }

    for (
      const ocupante
      of ocupantesDeSala(
        estado,
        actual.salaId,
      )
    ) {
      const posicion =
        posiciones.get(
          ocupante.conexionId,
        );

      if (
        posicion !== undefined
      ) {
        conexiones
          .get(conexionId)
          ?.enviarTexto(
            mensajeATexto(
              crearMensaje(
                "mover",
                ocupante.jugadorId,
                actual.salaId,
                posicion,
              ),
            ),
          );
      }
    }

    const propia =
      posiciones.get(conexionId);

    if (
      propia !== undefined
    ) {
      for (
        const ocupante
        of ocupantesDeSala(
          estado,
          actual.salaId,
        )
      ) {
        if (
          ocupante.conexionId ===
          conexionId
        ) {
          continue;
        }

        conexiones
          .get(ocupante.conexionId)
          ?.enviarTexto(
            mensajeATexto(
              crearMensaje(
                "mover",
                actual.jugadorId,
                actual.salaId,
                propia,
              ),
            ),
          );
      }
    }
  }

  const http =
    createServer(
      (
        pedido,
        respuesta,
      ) => {
        void atenderHttp(
          pedido,
          respuesta,
        );
      },
    );

  // Atiende las rutas HTTP del campus; el socket sigue su propio flujo.
  async function atenderHttp(
    pedido: IncomingMessage,
    respuesta: ServerResponse,
  ): Promise<void> {
    prepararCors(
      pedido,
      respuesta,
    );

    if (
      pedido.method === "OPTIONS"
    ) {
      respuesta.writeHead(204);
      respuesta.end();
      return;
    }

    const ruta =
      rutaDe(pedido.url);

    if (
      pedido.method === "GET" &&
      ruta === rutaSalud
    ) {
      responder(
        respuesta,
        200,
        {
          estado: "ok",
        },
      );

      return;
    }

    if (pedido.method === "GET") {
      // Ruta cerrada para no convertir las imágenes del campus en acceso arbitrario al disco.
      const imagenSala: Readonly<Record<string, { readonly archivo: string; readonly tipo: string }>> = {
        "/client/assets/mobiliario.png": { archivo: "mobiliario.png", tipo: "image/png" },
        "/client/assets/sueloTerrazo.png": { archivo: "sueloTerrazo.png", tipo: "image/png" },
        "/client/assets/terrazoGris.jpg": { archivo: "terrazoGris.jpg", tipo: "image/jpeg" },
        "/client/assets/ladrillo.jpg": { archivo: "ladrillo.jpg", tipo: "image/jpeg" },
        "/client/assets/concreto.jpg": { archivo: "concreto.jpg", tipo: "image/jpeg" },
        "/client/assets/madera.jpg": { archivo: "madera.jpg", tipo: "image/jpeg" },
        "/client/assets/listones.jpg": { archivo: "listones.jpg", tipo: "image/jpeg" },
        "/client/assets/terrazoCasa.jpg": { archivo: "terrazoCasa.jpg", tipo: "image/jpeg" },
        "/client/assets/ladrilloCasa.jpg": { archivo: "ladrilloCasa.jpg", tipo: "image/jpeg" },
        "/client/assets/concretoCasa.jpg": { archivo: "concretoCasa.jpg", tipo: "image/jpeg" },
        "/client/assets/casetonCasa.jpg": { archivo: "casetonCasa.jpg", tipo: "image/jpeg" },
        "/client/assets/maderaCasa.jpg": { archivo: "maderaCasa.jpg", tipo: "image/jpeg" },
        "/client/assets/listonesCasa.jpg": { archivo: "listonesCasa.jpg", tipo: "image/jpeg" },
        "/client/assets/terrazoLimpio.jpg": { archivo: "terrazoLimpio.jpg", tipo: "image/jpeg" },
        "/client/assets/ladrilloLimpio.jpg": { archivo: "ladrilloLimpio.jpg", tipo: "image/jpeg" },
        "/client/assets/concretoLimpio.jpg": { archivo: "concretoLimpio.jpg", tipo: "image/jpeg" },
        "/client/assets/casetonLimpio.jpg": { archivo: "casetonLimpio.jpg", tipo: "image/jpeg" },
        "/client/assets/maderaLimpia.jpg": { archivo: "maderaLimpia.jpg", tipo: "image/jpeg" },
        "/client/assets/listonesLimpio.jpg": { archivo: "listonesLimpio.jpg", tipo: "image/jpeg" },
        "/client/assets/cespedLimpio.jpg": { archivo: "cespedLimpio.jpg", tipo: "image/jpeg" },
        "/client/assets/cesped.jpg": { archivo: "cesped.jpg", tipo: "image/jpeg" },
        "/client/assets/tela.jpg": { archivo: "tela.jpg", tipo: "image/jpeg" },
        "/client/assets/terrazo3d.jpg": { archivo: "terrazo3d.jpg", tipo: "image/jpeg" },
        "/client/assets/terrazoOscuro3d.jpg": { archivo: "terrazoOscuro3d.jpg", tipo: "image/jpeg" },
        "/client/assets/ladrillo3d.jpg": { archivo: "ladrillo3d.jpg", tipo: "image/jpeg" },
        "/client/assets/celosia3d.jpg": { archivo: "celosia3d.jpg", tipo: "image/jpeg" },
        "/client/assets/cesped3d.jpg": { archivo: "cesped3d.jpg", tipo: "image/jpeg" },
        "/client/assets/concreto3d.jpg": { archivo: "concreto3d.jpg", tipo: "image/jpeg" },
        "/client/assets/listones3d.jpg": { archivo: "listones3d.jpg", tipo: "image/jpeg" },
        "/client/assets/fachadaGraciel3d.jpg": { archivo: "fachadaGraciel3d.jpg", tipo: "image/jpeg" },
        "/client/assets/fachadaBanesco3d.jpg": { archivo: "fachadaBanesco3d.jpg", tipo: "image/jpeg" },
        "/client/assets/fachadaQuiosco3d.jpg": { archivo: "fachadaQuiosco3d.jpg", tipo: "image/jpeg" },
        "/client/assets/objetosCasa3d.png": { archivo: "objetosCasa3d.png", tipo: "image/png" },
      };
      const recurso = imagenSala[ruta];
      if (recurso !== undefined) {
        try {
          const bytes = readFileSync(new URL(`../../../client/assets/${recurso.archivo}`, import.meta.url));
          respuesta.writeHead(200, { "content-type": recurso.tipo, "cache-control": "public, max-age=86400" });
          respuesta.end(bytes);
        } catch {
          respuesta.writeHead(404);
          respuesta.end();
        }
        return;
      }
      if (ruta === "/favicon.ico") {
        respuesta.writeHead(204);
        respuesta.end();
        return;
      }

      if (ruta === "/" || ruta === "/client/index.html") {
        const html = leerArchivoProyecto("client/index.html");
        if (html !== null) {
          responderArchivo(respuesta, "text/html", html);
          return;
        }
      }

      if (
        (ruta.startsWith("/dist/client/src/") ||
          ruta.startsWith("/dist/shared/src/")) &&
        ruta.endsWith(".js") &&
        !ruta.includes("..") &&
        !ruta.includes("\\")
      ) {
        const script = leerArchivoProyecto(ruta.slice(1));
        if (script !== null) {
          responderArchivo(respuesta, "text/javascript", script);
          return;
        }
      }
    }

    if (
      pedido.method !== "POST" ||
      ![
        rutaRegistro,
        rutaInicioSesion,
        rutaCerrarSesion,
        rutaPerfil,rutaApariencia,rutaRecompensa,
      ].includes(ruta)
    ) {
      responder(
        respuesta,
        404,
        {
          ok: false,
          error:
            "solicitudInvalida",
        },
      );

      return;
    }

    const texto =
      await leerCuerpo(pedido);

    if (ruta === rutaPerfil) {
      aspectos.interceptarHttpProtegido(
        rutaPerfil,
        "perfil",
        texto,
        false,
        () => responder(respuesta, 401, crearMensaje("perfil", "servidor", "campus", { error: "sesionInvalida" })),
        ({ sesion }) => {
          const perfil = opciones.persistencia.recuperarPerfil(Number(sesion.usuarioId));
          if (perfil === null) {
            responder(respuesta, 404, crearMensaje("perfil", "servidor", "campus", { error: "perfilInexistente" }));
            return;
          }
          responder(respuesta, 200, crearMensaje("perfil", "servidor", "campus", {
            avatar: perfil.avatar,
            monedas: perfil.monedas,
            inventario: perfil.inventario,
          }));
        },
      );
      return;
    }
    if (ruta === rutaApariencia) {
      aspectos.interceptarHttpProtegido(
        rutaApariencia,
        "apariencia",
        texto,
        false,
        () => responder(
          respuesta,
          401,
          crearMensaje("apariencia", "servidor", "campus", { ok: false, error: "sesionInvalida" }),
        ),
        ({ sesion, mensaje }) => {
          const resultado = opciones.persistencia.guardarApariencia(
            Number(sesion.usuarioId),
            mensaje.carga,
          );
          if (resultado.ok) {
            aplicar(actualizarAparienciaJugador(estado, sesion.usuarioId, resultado.apariencia));
          }
          const estadoHttp = resultado.ok
            ? 200
            : resultado.error === "perfilInexistente"
              ? 404
              : 400;
          responder(
            respuesta,
            estadoHttp,
            crearMensaje("apariencia", "servidor", "campus", resultado),
          );
        },
      );
      return;
    }
    if (ruta === rutaRecompensa) {
      aspectos.interceptarHttpProtegido(
        rutaRecompensa,
        "monedas",
        texto,
        true,
        () => responder(
          respuesta,
          401,
          crearMensaje("monedas", "servidor", "campus", {
            ok: false,
            error: "sesionInvalida",
          }),
        ),
        ({ sesion, mensaje }) => {
          const resultado = opciones.persistencia.acreditarRecompensa(
            Number(sesion.usuarioId),
            mensaje.carga,
          );
          if (!resultado.ok) {
            const estadoHttp =
              resultado.error === "partidaDuplicada"
                ? 409
                : resultado.error === "usuarioInexistente"
                  ? 404
                  : 400;
            responder(
              respuesta,
              estadoHttp,
              crearMensaje("monedas", "servidor", "campus", {
                ok: false,
                error: resultado.error,
              }),
            );
            return;
          }
          responder(
            respuesta,
            200,
            crearMensaje("monedas", "servidor", "campus", {
              ok: true,
              partidaId: resultado.partida.partidaId,
              salaId: resultado.partida.salaId,
              rondaId: resultado.partida.rondaId,
              aciertos: resultado.partida.aciertos,
              monedasGanadas: resultado.monedasGanadas,
              monedasTotales: resultado.monedasTotales,
            }),
          );
        },
      );
      return;
    }
    if (
      ruta === rutaCerrarSesion
    ) {
      let ficha:
        string | null = null;

      try {
        ficha =
          texto === null
            ? null
            : leerFicha(
                JSON.parse(
                  texto,
                ) as unknown,
              );
      } catch {
        // Cuerpo inválido.
      }

      if (
        ficha === null ||
        sesiones.consultar(
          ficha,
        ) === null
      ) {
        responder(
          respuesta,
          401,
          {
            ok: false,
            error:
              "sesionInvalida",
          },
        );

        return;
      }

      sesiones.cerrar(ficha);

      for (
        const [
          conexionId,
          fichaActiva,
        ]
        of fichasConexion
      ) {
        if (
          fichaActiva === ficha
        ) {
          conexiones
            .get(conexionId)
            ?.cerrar();

          alCerrar(conexionId);
        }
      }

      responder(
        respuesta,
        200,
        {
          ok: true,
        },
      );

      return;
    }

    const solicitud =
      texto === null
        ? null
        : leerSolicitud(texto);

    if (
      solicitud === null
    ) {
      responder(
        respuesta,
        400,
        {
          ok: false,
          error:
            "solicitudInvalida",
        },
      );

      return;
    }

    if (
      ruta ===
      rutaInicioSesion
    ) {
      const acceso =
        sesiones.iniciar(
          solicitud.nombre,
          solicitud.clave,
        );

      if (
        acceso === null
      ) {
        responder(
          respuesta,
          401,
          {
            ok: false,
            error:
              "credencialesInvalidas",
          },
        );

        return;
      }

      responder(
        respuesta,
        200,
        {
          ok: true,
          cuenta: {
            usuarioId:
              Number(
                acceso.sesion
                  .usuarioId,
              ),
            nombre:
              acceso.sesion
                .nombre,
            ficha:
              acceso.ficha,
            venceEn:
              acceso.sesion
                .venceEn,
          },
        },
      );

      return;
    }

    const resultado =
      registrarUsuario(
        opciones.persistencia,
        solicitud,
      );

    if (
      !resultado.ok
    ) {
      const estadoHttp =
        resultado.error ===
        "usuarioDuplicado"
          ? 409
          : 400;

      responder(
        respuesta,
        estadoHttp,
        resultado,
      );

      return;
    }

    sesiones.emitir(
      resultado.cuenta.usuarioId,
      resultado.cuenta.nombre,
      resultado.cuenta.ficha,
    );

    responder(
      respuesta,
      201,
      resultado,
    );
  }

  http.on(
    "upgrade",
    (
      pedido,
      socket,
      cabeza,
    ) => {
      if (
        rutaDe(pedido.url) !==
        rutaSocket
      ) {
        socket.destroy();
        return;
      }

      siguienteConexion += 1;

      const conexionId =
        `conexion-${siguienteConexion}`;

      const canal =
        abrirSocketTexto(
          pedido,
          socket,
          cabeza,
          (texto) =>
            alTexto(
              conexionId,
              texto,
            ),
          () =>
            alCerrar(
              conexionId,
            ),
        );

      if (
        canal === null
      ) {
        return;
      }

      conexiones.set(
        conexionId,
        canal,
      );
    },
  );

  return {
    // Abre el puerto. Cero pide uno libre, útil para las pruebas.
    escuchar(
      puerto: number,
    ): Promise<number> {
      return new Promise(
        (
          resolver,
          rechazar,
        ) => {
          http.on(
            "error",
            rechazar,
          );

          http.listen(
            puerto,
            () => {
              const direccion =
                http.address();

              if (
                direccion ===
                  null ||
                typeof direccion ===
                  "string"
              ) {
                rechazar(
                  new Error(
                    "sin puerto",
                  ),
                );

                return;
              }

              resolver(
                direccion.port,
              );
            },
          );
        },
      );
    },

    // Cierra los sockets, limpia la presencia y suelta el puerto.
    cerrar(): Promise<void> {
      actividad.cerrarTodas();
      for (
        const conexion
        of [
          ...conexiones.values(),
        ]
      ) {
        conexion.cerrar();
      }

      return new Promise(
        (resolver) => {
          http.close(
            () => resolver(),
          );

          http
            .closeAllConnections();
        },
      );
    },

    // Expone la bitácora inmutable de accesos y tiempos registrada por los interceptores.
    consultarBitacora(): readonly EntradaBitacora[] {
      return aspectos.consultarBitacora();
    },
  };
}

// Arranca el campus solo cuando este archivo es el programa principal.
function esArranqueDirecto(): boolean {
  const argumento =
    process.argv[1];

  if (
    argumento === undefined
  ) {
    return false;
  }

  return (
    import.meta.url ===
    pathToFileURL(
      argumento,
    ).href
  );
}

if (
  esArranqueDirecto()
) {
  mkdirSync(
    "datos",
    {
      recursive: true,
    },
  );

  const persistencia =
    abrirPersistencia(
      "datos/campus.sqlite",
    );

  const servidor =
    crearServidor({
      persistencia,
    });

  void servidor
    .escuchar(
      puertoServidor,
    )
    .then(
      (puerto) => {
        console.log(
          `Campus en http://127.0.0.1:${puerto}`,
        );
      },
      (
        error: unknown,
      ) => {
        console.error(
          error,
        );
      },
    );
}
