import { equal, ok } from "node:assert/strict";
import { test } from "node:test";
import {
  ajustarDestinoCasaEstudiante,
  altoSala,
  anchoSala,
  escenaCabeEnLienzo,
  escenaCasaEstudiante,
  escenaComunicacionSocial,
  esPuntoTransitableCasaEstudiante,
  plantaCasaEstudiante,
  puntoEnPoligonoSala,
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
