import { deepEqual, ok } from "node:assert/strict";
import { test } from "node:test";
import { altoSala, anchoSala } from "../../shared/src/dimensionesSalas.js";
import {
  dibujarCasaEstudiante,
  dibujarComunicacionSocial,
} from "./dibujarEscenas.js";

// Lienzo de prueba que recuerda rectángulos y textos pintados con su posición.
function lienzoFalso(): {
  contexto: CanvasRenderingContext2D;
  rectangulos: number[][];
  textos: string[];
  ubicacionesTexto: Record<string, readonly [number, number]>;
} {
  const rectangulos: number[][] = [];
  const textos: string[] = [];
  const ubicacionesTexto: Record<string, readonly [number, number]> = {};
  const contexto = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    save() {
      return undefined;
    },
    restore() {
      return undefined;
    },
    fillRect(x: number, y: number, ancho: number, alto: number) {
      rectangulos.push([x, y, ancho, alto]);
    },
    strokeRect() {
      return undefined;
    },
    beginPath() {
      return undefined;
    },
    moveTo() {
      return undefined;
    },
    lineTo() {
      return undefined;
    },
    closePath() {
      return undefined;
    },
    fill() {
      return undefined;
    },
    stroke() {
      return undefined;
    },
    clip() {
      return undefined;
    },
    setLineDash() {
      return undefined;
    },
    fillText(texto: string, x: number, y: number) {
      textos.push(texto);
      ubicacionesTexto[texto] = [x, y];
    },
  } as unknown as CanvasRenderingContext2D;
  return { contexto, rectangulos, textos, ubicacionesTexto };
}

test("dibuja las escenas de comunicacion social y de la casa del estudiante fieles al croquis", () => {
  const comunicacion = lienzoFalso();
  dibujarComunicacionSocial(comunicacion.contexto);
  deepEqual(comunicacion.rectangulos[0], [0, 0, anchoSala, altoSala]);
  ok(comunicacion.textos.includes("Escuela de Comunicación Social"));
  ok(comunicacion.textos.includes("Redacción"));
  ok(comunicacion.textos.includes("Cabina"));
  ok(comunicacion.textos.includes("Estudio"));

  const cafetin = lienzoFalso();
  dibujarCasaEstudiante(cafetin.contexto);
  deepEqual(cafetin.rectangulos[0], [0, 0, anchoSala, altoSala]);
  ok(cafetin.textos.includes("Casa del Estudiante"));
  ok(cafetin.textos.includes("1"));
  ok(cafetin.textos.includes("2"));
  ok(cafetin.textos.includes("3"));
  ok(cafetin.textos.includes("4"));
  ok(cafetin.textos.includes("CDE"));
  ok(cafetin.textos.includes("Cantina"));
  ok(cafetin.textos.includes("Banesco"));
  ok(cafetin.textos.includes("Escaleras"));
  ok(cafetin.textos.includes("Plataforma"));
  ok(cafetin.textos.includes("Rampa"));
  ok(cafetin.textos.includes("Baños"));
  ok(cafetin.textos.includes("B"));
  ok(cafetin.textos.includes("NO"));
  ok(cafetin.textos.includes("Planta baja"));
  ok(cafetin.textos.includes("Nivel de suelo"));

  // Verifica coherencia espacial de los rótulos respecto a la foto.
  const u = cafetin.ubicacionesTexto;
  ok(u["NO"]![0] < u["Planta baja"]![0]);
  ok(u["Banesco"]![0] < u["CDE"]![0]);
  ok(u["CDE"]![0] < u["1"]![0]);
  ok(u["1"]![1] < u["2"]![1]);
  ok(u["B"]![1] > u["CDE"]![1]);
  ok(u["3"]![0] < u["4"]![0]);
});
