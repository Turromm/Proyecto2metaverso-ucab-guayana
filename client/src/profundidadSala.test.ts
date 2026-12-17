import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { mesaReferenciaCasa } from "./escenaCasaDetalle.js";
import { cargarRecursosGraficos } from "./recursosGraficos.js";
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
    const orden: string[] = [];
    const contexto = {
      save() {}, restore() {}, clearRect() {}, strokeRect() {},
      beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, clip() {}, fill() {}, stroke() {}, fillText() {},
      arc(x: number, y: number, radio: number) {
        const mesa = mesaReferenciaCasa;
        if (x === mesa.x && radio === 10 && (y === mesa.y - 19 || y === mesa.y + 41)) orden.push("avatar");
      },
      fillRect(x: number, y: number, ancho: number, alto: number) {
        const mesa = mesaReferenciaCasa;
        if (x === mesa.x - 20 && y === mesa.y - 16 && ancho === 40 && alto === 6) orden.push("mesa");
      },
    } as unknown as CanvasRenderingContext2D;
    const base = { ...crearEstadoSalaLocal("casaEstudiante"), npcs: [] };
    const mesa = mesaReferenciaCasa;
    dibujarSalaLocal(contexto, { ...base, posicion: { x: mesa.x, y: mesa.y - 31 } });
    deepEqual(orden, ["avatar", "mesa"]);
    orden.length = 0;
    dibujarSalaLocal(contexto, { ...base, posicion: { x: mesa.x, y: mesa.y + 29 } });
    deepEqual(orden, ["mesa", "avatar"]);
  } finally {
    globalThis.Image = imagenOriginal;
  }
});
