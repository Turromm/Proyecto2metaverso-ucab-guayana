import { equal, ok } from "node:assert/strict";
import { test } from "node:test";
import {
  ajustarDestinoCasaAmpliada,
  ajustarDestinoCasaEstudiante,
  altoSala,
  anexosCroquisCasa,
  anchoSala,
  enRecintoCasaAmpliada,
  esPuntoTransitableCasaAmpliada,
  esPuntoTransitableCasaEstudiante,
  escenaCabeEnLienzo,
  escenaCasaEstudiante,
  escenaComunicacionSocial,
  factorMundoCasa,
  guiasPodotactilesCasa,
  plantaCasaEstudiante,
  puntoEnObstaculoCasa,
  puntoEnPoligonoSala,
  seccionCasaAmpliadaEnPunto,
  seccionCasaEstudianteEnPunto,
} from "./dimensionesSalas.js";

test("publica las medidas de las dos salas y la disposición coherente del croquis", () => {
  equal(anchoSala, 960);
  equal(altoSala, 540);
  ok(escenaCabeEnLienzo(escenaComunicacionSocial));
  ok(escenaCabeEnLienzo(escenaCasaEstudiante));
  equal(
    escenaComunicacionSocial.zonas.map((zona) => zona.nombre).join(","),
    "Redacción,Cabina,Estudio",
  );
  equal(
    escenaCasaEstudiante.zonas.map((zona) => zona.nombre).join(","),
    "NO,Banesco,Cantina (CDE),Entrada 1,Planta baja,Rampa,Plataforma,Escaleras,Entrada 3,Entrada 4,Entrada 2,Baños",
  );

  // Coherencia espacial respecto a la foto: NO a la izquierda, Banesco y CDE arriba junto a puerta 1,
  // puerta 2 junto a Baños abajo a la derecha, puertas 3 y 4 abajo a la izquierda con escaleras y plataforma.
  const porId = Object.fromEntries(escenaCasaEstudiante.zonas.map((zona) => [zona.id, zona]));
  ok(porId.areaNo!.x < porId.planta!.x);
  ok(porId.banesco!.x < porId.cantina!.x);
  ok(porId.cantina!.x < porId.entrada1!.x);
  ok(porId.entrada1!.y < porId.entrada2!.y);
  ok(porId.banos!.y > porId.cantina!.y);
  ok(porId.entrada3!.x < porId.entrada4!.x);
  ok(porId.escaleras!.y > porId.plataforma!.y);
});

test("mantiene transitable el salón, escaleras, plataforma y rampa sin invadir el área NO", () => {
  const centroPlanta = { x: anchoSala / 2, y: altoSala / 2 };
  ok(esPuntoTransitableCasaEstudiante(centroPlanta));
  equal(seccionCasaEstudianteEnPunto(centroPlanta), "Planta baja (nivel de suelo)");

  // El área morada NO y el exterior no son transitables y se corrigen al borde interior.
  const puntoEnNo = { x: 230, y: 220 };
  ok(puntoEnPoligonoSala(plantaCasaEstudiante.areaNo, puntoEnNo));
  equal(esPuntoTransitableCasaEstudiante(puntoEnNo), false);
  equal(seccionCasaEstudianteEnPunto(puntoEnNo), "Área NO (restringida)");

  const ajustadoDesdeNo = ajustarDestinoCasaEstudiante(puntoEnNo);
  equal(puntoEnPoligonoSala(plantaCasaEstudiante.areaNo, ajustadoDesdeNo), false);
  ok(puntoEnPoligonoSala(plantaCasaEstudiante.contorno, ajustadoDesdeNo));

  const ajustadoExterior = ajustarDestinoCasaEstudiante({ x: 20, y: 20 });
  ok(puntoEnPoligonoSala(plantaCasaEstudiante.contorno, ajustadoExterior));
  equal(puntoEnPoligonoSala(plantaCasaEstudiante.areaNo, ajustadoExterior), false);
});

function centroDe(poligono: readonly (readonly [number, number])[]): { x: number; y: number } {
  let sumaX = 0;
  let sumaY = 0;
  for (const [x, y] of poligono) {
    sumaX += x;
    sumaY += y;
  }
  return { x: sumaX / poligono.length, y: sumaY / poligono.length };
}

function aLaDerecha(
  origen: { x: number; y: number },
  hacia: { x: number; y: number },
  punto: { x: number; y: number },
): number {
  const fx = hacia.x - origen.x;
  const fy = hacia.y - origen.y;
  return (punto.x - origen.x) * -fy + (punto.y - origen.y) * fx;
}

test("la terraza baja y el jardín este se caminan, el césped no, y las cuatro puertas y muros son exactos", () => {
  equal(factorMundoCasa, 5);
  const terraza = { x: 280 * factorMundoCasa, y: 640 * factorMundoCasa };
  ok(esPuntoTransitableCasaAmpliada(terraza));
  equal(seccionCasaAmpliadaEnPunto(terraza), "Terraza baja");

  const jardin1 = { x: 760 * factorMundoCasa, y: 245 * factorMundoCasa };
  ok(esPuntoTransitableCasaAmpliada(jardin1));
  equal(seccionCasaAmpliadaEnPunto(jardin1), "Jardín Entrada 1");

  const cesped = { x: 120 * factorMundoCasa, y: 800 * factorMundoCasa };
  equal(enRecintoCasaAmpliada(cesped), false);
  equal(esPuntoTransitableCasaAmpliada(cesped), false);

  // Impide atravesar detrás de las paredes de Banesco y Graciel Café hacia el exterior norte.
  for (const detrasDeMuro of [{ x: 495, y: 115 }, { x: 605, y: 145 }]) {
    equal(esPuntoTransitableCasaEstudiante(detrasDeMuro), false);
    equal(esPuntoTransitableCasaAmpliada({ x: detrasDeMuro.x * factorMundoCasa, y: detrasDeMuro.y * factorMundoCasa }), false);
  }

  for (const [poligono, esperado] of [
    [plantaCasaEstudiante.entrada1, "Entrada 1"],
    [plantaCasaEstudiante.entrada2, "Entrada 2"],
    [plantaCasaEstudiante.entrada3, "Entrada 3"],
    [plantaCasaEstudiante.entrada4, "Entrada 4"],
  ] as const) {
    const c = centroDe(poligono);
    equal(seccionCasaEstudianteEnPunto(c), esperado);
    equal(seccionCasaAmpliadaEnPunto({ x: c.x * factorMundoCasa, y: c.y * factorMundoCasa }), esperado);
  }
  equal(puntoEnPoligonoSala(plantaCasaEstudiante.areaNo, { x: 230, y: 220 }), true);
});

test("desde cada puerta el frente coincide con la foto", () => {
  const puerta1 = centroDe(plantaCasaEstudiante.entrada1);
  const mostrador = centroDe([
    [546, 156],
    [648, 176],
    [640, 188],
    [538, 168],
  ]);
  ok(aLaDerecha(puerta1, { x: 520, y: 250 }, mostrador) > 0);

  const puerta2 = centroDe(plantaCasaEstudiante.entrada2);
  for (const avance of [0.18, 0.32]) {
    const punto = {
      x: (puerta2.x + (520 - puerta2.x) * avance) * factorMundoCasa,
      y: (puerta2.y + (280 - puerta2.y) * avance) * factorMundoCasa,
    };
    equal(puntoEnObstaculoCasa(punto), false, `${punto.x},${punto.y}`);
  }

  for (const guia of guiasPodotactilesCasa) {
    const medio = guia.puntos[Math.floor(guia.puntos.length / 2)];
    ok(medio !== undefined);
    if (medio === undefined) continue;
    ok(puntoEnPoligonoSala(plantaCasaEstudiante.rampaContorno, { x: medio[0], y: medio[1] }));
    equal(puntoEnObstaculoCasa({ x: medio[0] * factorMundoCasa, y: medio[1] * factorMundoCasa }), false);
  }

  const puerta4 = centroDe(plantaCasaEstudiante.entrada4);
  const banesco = centroDe(plantaCasaEstudiante.banesco);
  const terraza = centroDe(anexosCroquisCasa.terrazaBaja);
  const haciaElSalon = { x: 520, y: 260 };
  ok(aLaDerecha(puerta4, haciaElSalon, banesco) < 0);
  ok(aLaDerecha(puerta4, haciaElSalon, terraza) > 0);
});

test("un destino sobre una mesa se corrige al borde caminable", () => {
  const mesa = {
    x: 558 * factorMundoCasa,
    y: 220 * factorMundoCasa,
  };
  ok(puntoEnObstaculoCasa(mesa));
  const ajustado = ajustarDestinoCasaAmpliada(mesa);
  equal(puntoEnObstaculoCasa(ajustado), false);
  ok(esPuntoTransitableCasaAmpliada(ajustado));
});
