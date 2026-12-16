import type { IdSala } from "../../shared/src/catalogoSalas.js";

import { planoCampus, type PuntoPlano } from "./planoCampus.js";

// Huella simplificada de un recinto identificable en las referencias.
export interface ZonaMapa {
  readonly id: IdSala;
  readonly contorno: readonly PuntoPlano[];
}

// La proporción del lienzo conserva la escala relativa del trazado al redimensionarlo.
export const anchoMapa = 960;
// El mismo alto se usa para dibujar y convertir entradas del navegador.
export const altoMapa = 1140;

// El radio coincide con el marcador visible de los lugares registrados como un punto.
export const radioHito = 12;

// Las áreas seleccionables se obtienen del extracto que también pinta el plano.
export const zonasMapa: readonly ZonaMapa[] = planoCampus.flatMap(([, contorno, id]) =>
  id === undefined ? [] : [{ id, contorno }],
);

// La regla par-impar excluye las esquinas vacías del rectángulo que contiene cada edificio.
export function contienePunto(contorno: readonly PuntoPlano[], x: number, y: number): boolean {
  let dentro = false;
  for (const [indice, [inicioX, inicioY]] of contorno.entries()) {
    const siguiente = contorno[(indice + 1) % contorno.length];
    if (siguiente === undefined) continue;
    const [finX, finY] = siguiente;
    if ((inicioY > y) !== (finY > y) && x < inicioX + (y - inicioY) * (finX - inicioX) / (finY - inicioY)) {
      dentro = !dentro;
    }
  }
  return dentro;
}

// Devuelve el destino visible bajo el cursor, incluso si la sala está en construcción.
export function buscarZonaEnPunto(x: number, y: number): ZonaMapa | undefined {
  const hito = zonasMapa.find(({ contorno }) => {
    const punto = contorno[0];
    return contorno.length === 1 && punto !== undefined &&
      Math.hypot(punto[0] - x, punto[1] - y) <= radioHito;
  });
  return hito ?? zonasMapa.find(({ contorno }) => contienePunto(contorno, x, y));
}
