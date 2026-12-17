import { equal, ok } from "node:assert/strict";
import { test } from "node:test";
import { cargarRecursosGraficos, mueblesDeSala } from "./recursosGraficos.js";
import { crearEstadoSalaLocal, dibujarSalaLocal } from "./salaCliente.js";

// Comprueba que el jugador puede quedar tanto detrás como delante de una mesa.
test("ordena los muebles y el avatar por su apoyo en el suelo", async () => {
  const imagenOriginal = globalThis.Image;
  class ImagenFalsa {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_valor: string) { queueMicrotask(() => this.onload?.()); }
  }
  globalThis.Image = ImagenFalsa as unknown as typeof Image;
  try {
    equal(await cargarRecursosGraficos(), true);
    const mesas = mueblesDeSala("casaEstudiante");
    const mesa = mesas.find((mueble) => mueble.pieza === "mesa");
    if (mesa === undefined) throw new Error("La Casa no tiene una mesa para ordenar.");
    const orden: string[] = [];
    let ultimoTrazo = { x: 0, y: 0 };
    const marcar = (tipo: string) => {
      if (orden.at(-1) !== tipo) orden.push(tipo);
    };
    const contexto = new Proxy({
      canvas: { width: 960, height: 540 },
      moveTo(x: number, y: number) { ultimoTrazo = { x, y }; },
      arc(x: number, _y: number, radio: number) {
        if (radio === 10 && x === mesa.x) marcar("avatar");
      },
      stroke() {
        const cerca = mesas.some((mueble) => Math.hypot(ultimoTrazo.x - mueble.x, ultimoTrazo.y - mueble.y) < 36);
        if (cerca) marcar(`mesa:${mesas.find((mueble) => Math.hypot(ultimoTrazo.x - mueble.x, ultimoTrazo.y - mueble.y) < 36)?.y}`);
      },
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
    const base = { ...crearEstadoSalaLocal("casaEstudiante"), npcs: [] };
    const marcaMesa = `mesa:${mesa.y}`;
    dibujarSalaLocal(contexto, { ...base, posicion: { x: mesa.x, y: mesa.y - 30 } });
    ok(orden.indexOf("avatar") >= 0 && orden.indexOf("avatar") < orden.indexOf(marcaMesa));
    orden.length = 0;
    dibujarSalaLocal(contexto, { ...base, posicion: { x: mesa.x, y: mesa.y + 30 } });
    ok(orden.indexOf(marcaMesa) >= 0 && orden.indexOf(marcaMesa) < orden.indexOf("avatar"));
  } finally {
    globalThis.Image = imagenOriginal;
  }
});
