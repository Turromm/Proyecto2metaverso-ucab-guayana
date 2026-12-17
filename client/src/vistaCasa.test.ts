import { equal, ok } from "node:assert/strict";
import { test } from "node:test";
import {
  enRecintoCasaAmpliada,
  esPuntoTransitableCasaAmpliada,
  factorMundoCasa,
  obstaculosCroquisCasa,
  plantaCasaEstudiante,
  puntoEnPoligonoSala,
  seccionCasaAmpliadaEnPunto,
  seccionCasaEstudianteEnPunto,
} from "../../shared/src/dimensionesSalas.js";
import { alturaVisualCasa, apoyosCasaEstudiante, pendonesNavidadVisibles, piezasCasaEstudiante } from "./escenaCasaDetalle.js";
import { desproyectarPuntoCasa, proyectarPuntoCasa } from "./movimiento.js";
import { obtenerDestinoSalaDesdeEvento } from "./salaCliente.js";
import type { Punto } from "../../shared/src/movimiento.js";

function centro(poligono: readonly (readonly [number, number])[]): Punto {
  let sumaX = 0;
  let sumaY = 0;
  for (const [x, y] of poligono) {
    sumaX += x;
    sumaY += y;
  }
  return { x: sumaX / poligono.length, y: sumaY / poligono.length };
}

test("la cámara de la Casa vuelve al mismo punto del plano", () => {
  const camara = { x: 520, y: 280 };
  for (const punto of [{ x: 258, y: 358 }, { x: 690, y: 194 }, { x: 960, y: 540 }, camara]) {
    const recuperado = desproyectarPuntoCasa(proyectarPuntoCasa(punto, camara), camara);
    equal(Math.abs(recuperado.x - punto.x) < 0.000001, true);
    equal(Math.abs(recuperado.y - punto.y) < 0.000001, true);
  }
});

test("un clic en cada entrada numerada cae en esa entrada", () => {
  const entradas = [
    [plantaCasaEstudiante.entrada1, "Entrada 1"],
    [plantaCasaEstudiante.entrada2, "Entrada 2"],
    [plantaCasaEstudiante.entrada3, "Entrada 3"],
    [plantaCasaEstudiante.entrada4, "Entrada 4"],
  ] as const;
  const lienzo = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 540 }) } as HTMLCanvasElement;
  for (const [poligono, nombre] of entradas) {
    const punto = centro(poligono);
    ok(puntoEnPoligonoSala(poligono, punto));
    const visible = proyectarPuntoCasa(punto, punto);
    const evento = { clientX: visible.x, clientY: visible.y } as MouseEvent;
    const destino = obtenerDestinoSalaDesdeEvento(evento, lienzo, "casaEstudiante", punto);
    equal(seccionCasaEstudianteEnPunto(destino), nombre);
  }
});

test("las 16 mesas y 5 columnas apoyan dentro del recinto, no se pueden pisar y la rampa eleva en 2.5D", () => {
  const mesas = obstaculosCroquisCasa.filter((o) => o.clase === "mesa");
  const columnas = obstaculosCroquisCasa.filter((o) => o.clase === "columna");
  equal(mesas.length, 16);
  equal(columnas.length, 5);
  for (const apoyo of apoyosCasaEstudiante()) {
    ok(enRecintoCasaAmpliada(apoyo), `${apoyo.x},${apoyo.y}`);
    equal(esPuntoTransitableCasaAmpliada(apoyo), false);
  }
  equal(alturaVisualCasa({ x: 540 * factorMundoCasa, y: 240 * factorMundoCasa }), 0);
  ok(alturaVisualCasa({ x: 304 * factorMundoCasa, y: 387 * factorMundoCasa }) > 12);
  const c3 = centro(plantaCasaEstudiante.entrada3);
  const mundo3 = { x: c3.x * factorMundoCasa, y: c3.y * factorMundoCasa };
  const vis3 = proyectarPuntoCasa(mundo3, mundo3);
  const lienzo = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 540 }) } as HTMLCanvasElement;
  const destino3 = obtenerDestinoSalaDesdeEvento({ clientX: vis3.x, clientY: vis3.y } as MouseEvent, lienzo, "casaEstudiante", mundo3);
  equal(seccionCasaAmpliadaEnPunto(destino3), "Entrada 3");
});

test("los pendones de Navidad solo se muestran en diciembre", () => {
  equal(pendonesNavidadVisibles(new Date(2026, 11, 16)), true);
  equal(pendonesNavidadVisibles(new Date(2026, 5, 1)), false);
});

test("el texto de Navidad no se pinta fuera de diciembre", () => {
  const textos: string[] = [];
  const contexto = {
    save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {},
    clip() {}, fill() {}, stroke() {}, arc() {}, strokeRect() {},
    fillRect() {},
    translate() {},
    rotate() {},
    fillText(texto: string) { textos.push(texto); },
  } as unknown as CanvasRenderingContext2D;
  const identidad = (punto: Punto): Punto => punto;
  for (const pieza of piezasCasaEstudiante(identidad, false)) pieza.dibujar(contexto);
  equal(textos.includes("Navidad"), false);
  textos.length = 0;
  for (const pieza of piezasCasaEstudiante(identidad, true)) pieza.dibujar(contexto);
  equal(textos.includes("Navidad"), true);
});
