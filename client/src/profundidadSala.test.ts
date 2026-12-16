import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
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
      save() {}, restore() {}, clearRect() {}, fillRect() {}, strokeRect() {},
      beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, clip() {}, fill() {}, stroke() {}, fillText() {},
      arc(x: number, y: number, radio: number) {
        if (x === 625 && radio === 10 && (y === 302 || y === 362)) orden.push("avatar");
      },
      drawImage(_imagen: unknown, origenX: number) {
        if (origenX === 524) orden.push("mesa");
      },
    } as unknown as CanvasRenderingContext2D;
    const base = { ...crearEstadoSalaLocal("casaEstudiante"), npcs: [] };
    dibujarSalaLocal(contexto, { ...base, posicion: { x: 625, y: 290 } });
    deepEqual(orden, ["avatar", "mesa"]);
    orden.length = 0;
    dibujarSalaLocal(contexto, { ...base, posicion: { x: 625, y: 350 } });
    deepEqual(orden, ["mesa", "avatar"]);
  } finally {
    globalThis.Image = imagenOriginal;
  }
});
