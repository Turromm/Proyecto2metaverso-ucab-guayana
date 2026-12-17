import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { aparienciaInicial } from "../../shared/src/apariencia.js";
import { crearMensaje, textoAMensaje } from "../../shared/src/mensaje.js";
import { conectarSala } from "./clienteMultijugador.js";
import { actualizarAnimacionesRemotas, ampliarPuntoCasa, desproyectarPuntoSala, pasoRemoto, proyectarPuntoSala, reducirPuntoCasa } from "./movimiento.js";
import { crearEstadoSalaLocal, dibujarSalaLocal, establecerDestinoSala, obtenerDestinoSalaDesdeEvento } from "./salaCliente.js";

// Simula el canal para comprobar el contrato del cliente sin abrir conexiones reales.
class SocketFalso extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static ultimo: SocketFalso;
  readyState = SocketFalso.CONNECTING;
  enviados: string[] = [];
  constructor(_url: string) { super(); SocketFalso.ultimo = this; }
  send(texto: string): void { this.enviados.push(texto); }
  close(): void { this.readyState = 3; }
}

test("la vista inclinada conserva las coordenadas de interacción al proyectar y volver", () => {
  for (const punto of [{ x: 0, y: 0 }, { x: 230, y: 150 }, { x: 960, y: 540 }]) {
    const recuperado = desproyectarPuntoSala(proyectarPuntoSala(punto));
    equal(Math.abs(recuperado.x - punto.x) < 0.000001, true);
    equal(Math.abs(recuperado.y - punto.y) < 0.000001, true);
  }
});

test("un clic en la guía proyectada abre su diálogo", () => {
  const estado = crearEstadoSalaLocal("comunicacionSocial");
  const guia = estado.npcs.find((npc) => npc.esGuia)!;
  const visible = proyectarPuntoSala(guia.posicion);
  const lienzo = { getBoundingClientRect: () => ({ left: 30, top: 20, width: 480, height: 270 }) } as HTMLCanvasElement;
  const evento = { clientX: 30 + visible.x / 2, clientY: 20 + visible.y / 2 } as MouseEvent;
  const destino = obtenerDestinoSalaDesdeEvento(evento, lienzo, "comunicacionSocial");
  equal(establecerDestinoSala(estado, destino).npcs.find((npc) => npc.esGuia)?.dialogoVisible, true);
});

test("la Casa ampliada separa los espacios y conserva los clics sobre la guía", () => {
  const estado = crearEstadoSalaLocal("casaEstudiante");
  const guia = estado.npcs.find((npc) => npc.esGuia)!;
  const origen = { x: 400, y: 200 };
  const extremo = { x: 600, y: 200 };
  equal(ampliarPuntoCasa(extremo).x - ampliarPuntoCasa(origen).x, 260);
  const visible = ampliarPuntoCasa(guia.posicion);
  equal(Math.abs(reducirPuntoCasa(visible).x - guia.posicion.x) < 0.000001, true);
  const lienzo = { getBoundingClientRect: () => ({ left: 30, top: 20, width: 480, height: 270 }) } as HTMLCanvasElement;
  const evento = { clientX: 30 + visible.x / 2, clientY: 20 + visible.y / 2 } as MouseEvent;
  const destino = obtenerDestinoSalaDesdeEvento(evento, lienzo, "casaEstudiante");
  equal(establecerDestinoSala(estado, destino).npcs.find((npc) => npc.esGuia)?.dialogoVisible, true);
});

test("anima y orienta a estudiantes remotos sin alterar sus posiciones", () => {
  const anteriores = { "2": { x: 100, y: 100 }, "3": { x: 50, y: 50 } };
  const actuales = { "2": { x: 120, y: 90 } };
  const animaciones = actualizarAnimacionesRemotas(anteriores, actuales, {}, 1000);
  deepEqual(animaciones["2"]?.direccion, { x: 20, y: -10 });
  equal(animaciones["3"], undefined);
  equal(pasoRemoto(animaciones["2"], 1100) !== 0, true);
  equal(pasoRemoto(animaciones["2"], 1351), 0);
  const quietas = actualizarAnimacionesRemotas(actuales, actuales, animaciones, 1400);
  deepEqual(quietas["2"]?.direccion, { x: 20, y: -10 });
  equal(pasoRemoto(quietas["2"], 1400), 0);
  deepEqual(anteriores["2"], { x: 100, y: 100 });
  deepEqual(actuales["2"], { x: 120, y: 90 });
});

test("el cliente envía chat autenticado y acepta solo eventos válidos de su sala", () => {
  const original = globalThis.WebSocket;
  globalThis.WebSocket = SocketFalso as unknown as typeof WebSocket;
  try {
    const recibidos: string[][] = [];
    const gestos: string[][] = [];
    const control = conectarSala(
      { usuarioId: 1, nombre: "Ana", ficha: "ficha", venceEn: null },
      "comunicacionSocial", () => ({ x: 20, y: 30 }), () => {}, () => {},
      (jugador, texto) => recibidos.push([jugador, texto]),
      (jugador, gesto) => gestos.push([jugador, gesto]),
    );
    const socket = SocketFalso.ultimo;
    equal(control.enviarChat("antes"), false);
    socket.readyState = SocketFalso.OPEN;
    socket.dispatchEvent(new Event("open"));
    equal(control.enviarChat("  "), false);
    equal(control.enviarChat("Hola"), true);
    deepEqual(textoAMensaje(socket.enviados[2]!), crearMensaje("chat", "1", "comunicacionSocial", { texto: "Hola" }));
    for (const mensaje of [
      crearMensaje("chat", "2", "casaEstudiante", { texto: "otra sala" }),
      crearMensaje("chat", "2", "comunicacionSocial", { texto: 4 }),
      crearMensaje("chat", "2", "comunicacionSocial", { texto: "Hola Ana" }),
    ]) socket.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(mensaje) }));
    deepEqual(recibidos, [["2", "Hola Ana"]]);
    equal(control.enviarEmote("saludar"), true);
    deepEqual(textoAMensaje(socket.enviados[3]!), crearMensaje("emote", "1", "comunicacionSocial", { gesto: "saludar" }));
    for (const mensaje of [
      crearMensaje("emote", "2", "casaEstudiante", { gesto: "bailar" }),
      crearMensaje("emote", "2", "comunicacionSocial", { gesto: "correr" }),
      crearMensaje("emote", "2", "comunicacionSocial", { gesto: "sentarse" }),
    ]) socket.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(mensaje) }));
    deepEqual(gestos, [["2", "sentarse"]]);
    control.cerrar();
    equal(control.enviarEmote("bailar"), false);
    equal(control.enviarChat("después"), false);
  } finally {
    globalThis.WebSocket = original;
  }
});

test("dibuja las burbujas de cada jugador junto a su propio avatar", () => {
  const textos: Array<{ texto: string; x: number; y: number }> = [];
  const contexto = new Proxy({
    canvas: { width: 960, height: 540 },
    measureText(texto: string) { return { width: texto.length * 7 }; },
    fillText(texto: string, x: number, y: number) { textos.push({ texto, x, y }); },
  }, {
    get(objetivo, propiedad, receptor) {
      const valor = Reflect.get(objetivo, propiedad, receptor);
      if (valor !== undefined) return valor;
      if (propiedad === "createLinearGradient" || propiedad === "createRadialGradient" || propiedad === "createPattern") {
        return () => ({ addColorStop() {} });
      }
      return () => undefined;
    },
  }) as unknown as CanvasRenderingContext2D;
  const estado = { ...crearEstadoSalaLocal("comunicacionSocial"), posicion: { x: 100, y: 200 } };
  dibujarSalaLocal(contexto, estado, { "2": { x: 400, y: 250 } }, "1", { "1": "Hola", "2": "Saludos" });
  deepEqual(textos.find((entrada) => entrada.texto === "Hola"), { texto: "Hola", x: 100, y: 163 });
  deepEqual(textos.find((entrada) => entrada.texto === "Saludos"), { texto: "Saludos", x: 400, y: 213 });
  dibujarSalaLocal(contexto, estado, { "2": { x: 400, y: 250 } }, "1", {}, { "1": "bailar", "2": "saludar" });
  deepEqual(textos.find((entrada) => entrada.texto === "Baila"), { texto: "Baila", x: 100, y: 218 });
  deepEqual(textos.find((entrada) => entrada.texto === "Saluda"), { texto: "Saluda", x: 400, y: 268 });
  dibujarSalaLocal(
    contexto,
    estado,
    { "2": { x: 400, y: 250 } },
    "1",
    {},
    { "1": "bailar", "2": "saludar" },
    {
      "1": { nombre: "Ana", apariencia: aparienciaInicial },
      "2": {
        nombre: "Luis",
        apariencia: { color: "#3d2314", ropa: "uniforme", accesorio: "gafas" },
      },
    },
  );
  deepEqual(textos.find((entrada) => entrada.texto === "Ana"), { texto: "Ana", x: 100, y: 218 });
  deepEqual(textos.find((entrada) => entrada.texto === "Luis"), { texto: "Luis", x: 400, y: 268 });
  deepEqual(textos.find((entrada) => entrada.texto === "camiseta"), { texto: "camiseta", x: 100, y: 232 });
  deepEqual(textos.find((entrada) => entrada.texto === "uniforme, gafas"), { texto: "uniforme, gafas", x: 400, y: 282 });
  deepEqual(textos.find((entrada) => entrada.texto === "Baila" && entrada.y === 250), { texto: "Baila", x: 100, y: 250 });
  deepEqual(textos.find((entrada) => entrada.texto === "Saluda" && entrada.y === 300), { texto: "Saluda", x: 400, y: 300 });
});

test("lee la apariencia anidada que anuncia el servidor al entrar o cambiar de aspecto", () => {
  const original = globalThis.WebSocket;
  globalThis.WebSocket = SocketFalso as unknown as typeof WebSocket;
  try {
    const vistos: Array<Readonly<Record<string, { nombre: string; apariencia: { color: string; ropa: string; accesorio: string } }>>> = [];
    conectarSala(
      { usuarioId: 1, nombre: "Ana", ficha: "ficha", venceEn: null },
      "casaEstudiante", () => ({ x: 20, y: 30 }), () => {}, () => {}, () => {}, () => {},
      (aspectos) => vistos.push(aspectos),
    );
    SocketFalso.ultimo.dispatchEvent(new MessageEvent("message", {
      data: JSON.stringify(crearMensaje("entrarSala", "2", "casaEstudiante", {
        jugadorId: "2",
        nombre: "Luis",
        apariencia: { color: "#3d2314", ropa: "uniforme", accesorio: "gafas" },
      })),
    }));
    deepEqual(vistos.at(-1)?.["2"]?.apariencia, { color: "#3d2314", ropa: "uniforme", accesorio: "gafas" });
  } finally {
    globalThis.WebSocket = original;
  }
});

test("los gestos animan al avatar local y remoto sin cambiar sus posiciones", () => {
  const rectangulos: Array<[number, number, number, number]> = [];
  const circulos: Array<[number, number, number]> = [];
  const contexto = new Proxy({
    canvas: { width: 960, height: 540 },
    fillRect(x: number, y: number, ancho: number, alto: number) {
      rectangulos.push([x, y, ancho, alto]);
    },
    arc(x: number, y: number, radio: number) { circulos.push([x, y, radio]); },
    measureText(texto: string) { return { width: texto.length * 7 }; },
  }, {
    get(objetivo, propiedad, receptor) {
      const valor = Reflect.get(objetivo, propiedad, receptor);
      if (valor !== undefined) return valor;
      if (propiedad === "createLinearGradient" || propiedad === "createRadialGradient" || propiedad === "createPattern") {
        return () => ({ addColorStop() {} });
      }
      return () => undefined;
    },
  }) as unknown as CanvasRenderingContext2D;
  const estado = { ...crearEstadoSalaLocal("comunicacionSocial"), posicion: { x: 100, y: 200 } };
  const remotos = { "2": { x: 400, y: 250 } };
  dibujarSalaLocal(contexto, estado, remotos, "1", {}, { "1": "bailar", "2": "saludar" }, {}, undefined, 0);
  const primerCuadro = circulos.slice();
  rectangulos.length = 0;
  circulos.length = 0;
  dibujarSalaLocal(contexto, estado, remotos, "1", {}, { "1": "bailar", "2": "saludar" }, {}, undefined, 220);
  equal(primerCuadro.some(([x, y, radio]) => x === 416 && y === 243 && radio === 3.8), true);
  equal(circulos.some(([x, y, radio]) => x === 416 && y !== 243 && radio === 3.8), true);
  equal(rectangulos.some(([x]) => x > 94 && x < 100 && !Number.isInteger(x)), true);
  deepEqual(estado.posicion, { x: 100, y: 200 });
  deepEqual(remotos, { "2": { x: 400, y: 250 } });
});

test("conserva el usuario de quien entra a la sala y lo retira al salir", () => {
  const original = globalThis.WebSocket;
  globalThis.WebSocket = SocketFalso as unknown as typeof WebSocket;
  try {
    const vistos: Array<Readonly<Record<string, { nombre: string; apariencia: { color: string; ropa: string; accesorio: string } }>>> = [];
    conectarSala(
      { usuarioId: 1, nombre: "Ana", ficha: "ficha", venceEn: null },
      "comunicacionSocial",
      () => ({ x: 20, y: 30 }),
      () => {},
      () => {},
      () => {},
      () => {},
      (nombres) => vistos.push(nombres),
    );
    deepEqual(vistos[0], { "1": { nombre: "Ana", apariencia: aparienciaInicial } });
    const socket = SocketFalso.ultimo;
    socket.dispatchEvent(new MessageEvent("message", {
      data: JSON.stringify(crearMensaje("entrarSala", "2", "comunicacionSocial", {
        jugadorId: "2",
        nombre: "Luis",
        color: "#3d2314",
        ropa: "uniforme",
        accesorio: "gafas",
      })),
    }));
    socket.dispatchEvent(new MessageEvent("message", {
      data: JSON.stringify(crearMensaje("entrarSala", "3", "casaEstudiante", {
        jugadorId: "3",
        nombre: "Otra",
        color: "#f1c27d",
        ropa: "camiseta",
        accesorio: "ninguno",
      })),
    }));
    deepEqual(vistos.at(-1), {
      "1": { nombre: "Ana", apariencia: aparienciaInicial },
      "2": { nombre: "Luis", apariencia: { color: "#3d2314", ropa: "uniforme", accesorio: "gafas" } },
    });
    socket.dispatchEvent(new MessageEvent("message", {
      data: JSON.stringify(crearMensaje("salirSala", "2", "comunicacionSocial", { jugadorId: "2" })),
    }));
    deepEqual(vistos.at(-1), { "1": { nombre: "Ana", apariencia: aparienciaInicial } });
  } finally {
    globalThis.WebSocket = original;
  }
});
