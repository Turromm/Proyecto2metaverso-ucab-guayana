import { deepEqual, equal, ok } from "node:assert/strict";
import { test } from "node:test";
import { altoSala, anchoSala } from "../../shared/src/dimensionesSalas.js";
import {
  dibujarCasaEstudiante,
  dibujarComunicacionSocial,
} from "./dibujarEscenas.js";
import { mueblesDeSala } from "./recursosGraficos.js";

function lienzoCasaRecursos(): {
  contexto: CanvasRenderingContext2D;
  rectangulos: number[][];
  textos: string[];
} {
  const rectangulos: number[][] = [];
  const textos: string[] = [];
  const lienzo = {
    canvas: { width: anchoSala, height: altoSala },
    fillRect(...rectangulo: number[]) { rectangulos.push(rectangulo); },
    fillText(texto: string) { textos.push(texto); },
    createLinearGradient() { return { addColorStop() {} }; },
  };
  const contexto = new Proxy(lienzo, {
    get(objetivo, propiedad, receptor) {
      const valor = Reflect.get(objetivo, propiedad, receptor);
      return valor === undefined ? () => undefined : valor;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { contexto, rectangulos, textos };
}

test("dibuja la escuela completa en el diorama y la Casa solo con sus recursos gráficos", () => {
  const comunicacion = lienzoCasaRecursos();
  dibujarComunicacionSocial(comunicacion.contexto);
  ok(comunicacion.rectangulos.some(([, , ancho, alto]) => ancho === 1000 && alto === 560));
  ok(comunicacion.textos.includes("MEDIOS"));
  ok(comunicacion.textos.includes("CONSTRUYE"));
  deepEqual(mueblesDeSala("comunicacionSocial"), []);

  const cafetin = lienzoCasaRecursos();
  dibujarCasaEstudiante(cafetin.contexto);
  ok(cafetin.textos.includes("Banesco"));
  ok(cafetin.textos.includes("Graciel Café"));
  equal(cafetin.textos.includes("Casa del Estudiante"), false);
  equal(cafetin.textos.includes("Planta baja"), false);
  ok(cafetin.rectangulos.some(([, , ancho, alto]) => ancho === 1000 && alto === 560));
});
