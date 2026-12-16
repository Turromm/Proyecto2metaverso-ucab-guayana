import { catalogoSalas, type IdSala } from "../../shared/src/catalogoSalas.js";

import { planoCampus, type PuntoPlano } from "./planoCampus.js";

// Huella simplificada de un recinto identificable en las referencias.
export interface ZonaMapa {
  readonly id: IdSala;
  readonly contorno: readonly PuntoPlano[];
}

// La proporción del lienzo conserva la escala relativa del trazado al redimensionarlo.
export const anchoMapa = 960;
// El mismo alto se usa para dibujar y convertir entradas del navegador.
export const altoPlano = 1140;
// Reserva espacio dentro del visor para los destinos sin huella geográfica confirmada.
export const altoMapa = 1290;

// El radio coincide con el marcador visible de los lugares registrados como un punto.
export const radioHito = 12;

// Las áreas seleccionables se obtienen del extracto que también pinta el plano.
const huellasCampus: readonly ZonaMapa[] = planoCampus.flatMap(([, contorno, id]) =>
  id === undefined ? [] : [{ id, contorno }],
);

// Las fichas permiten seleccionar todos los destinos sin adjudicarles edificios al azar.
export const zonasSinUbicacion: readonly ZonaMapa[] = catalogoSalas
  .filter(({ id }) => !huellasCampus.some((zona) => zona.id === id))
  .map(({ id }, indice) => {
    const izquierda = 24 + indice * 184;
    const derecha = izquierda + 176;
    return { id, contorno: [[izquierda, 1192], [derecha, 1192], [derecha, 1266], [izquierda, 1266]] };
  });

// El orden corresponde a las huellas pintadas y después a las fichas del visor.
export const zonasMapa = [...huellasCampus, ...zonasSinUbicacion];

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
