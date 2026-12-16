import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import {
  agregarObjetoInventario,
  filtrarPalabras,
  palabrasProhibidasBase,
  sumarPuntajeSala,
} from "./reglasPuras.js";

test("el catálogo base censura sin distinguir mayúsculas", () => {
  equal(filtrarPalabras("Eres IDIOTA", palabrasProhibidasBase), "Eres ******");
});

test("agregar objetos suma cantidades sin mutar el inventario original", () => {
  const original = [{ id: "termo-ods12", nombre: "Termo", cantidad: 1 }] as const;
  const copia = JSON.stringify(original);
  const sumado = agregarObjetoInventario(original, { id: "termo-ods12", nombre: "Termo", cantidad: 2 });
  const nuevo = agregarObjetoInventario(original, { id: "libro", nombre: "Libro", cantidad: 1 });
  equal(sumado[0]?.cantidad, 3);
  equal(nuevo.length, 2);
  equal(JSON.stringify(original), copia);
});

test("sumar puntaje acumula por sala sin mutar y rechaza puntos no positivos", () => {
  const base = { casaEstudiante: 5 } as const;
  deepEqual(sumarPuntajeSala(base, "casaEstudiante", 5), { casaEstudiante: 10 });
  deepEqual(sumarPuntajeSala(base, "comunicacionSocial", 5), { casaEstudiante: 5, comunicacionSocial: 5 });
  deepEqual(sumarPuntajeSala(base, "casaEstudiante", 0), base);
  deepEqual(base, { casaEstudiante: 5 });
});
