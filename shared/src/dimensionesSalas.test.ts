import { equal, ok } from "node:assert/strict";
import { test } from "node:test";
import {
  altoSala,
  anchoSala,
  escenaCabeEnLienzo,
  escenaCasaEstudiante,
  escenaComunicacionSocial,
} from "./dimensionesSalas.js";

test("publica las medidas de las dos salas y sus rincones", () => {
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
    "NO,Planta baja,Baños,Planta baja,Rampa,Plataforma,Escaleras,Entrada 1,Cantina,Banesco,Entrada 2,Entrada 3,Entrada 4",
  );
  equal(escenaComunicacionSocial.ancho, anchoSala);
  equal(escenaCasaEstudiante.alto, altoSala);
});
