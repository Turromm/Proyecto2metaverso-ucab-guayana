
import { esSalaJugable } from "../../shared/src/catalogoSalas.js";
import type { IdSala } from "../../shared/src/catalogoSalas.js";
import { buscarZonaEnPunto } from "./zonasMapa.js";

/** Representa la posición del cursor o jugador dentro del mapa del campus. */
export interface PuntoMapa {
  readonly x: number;
  readonly y: number;
}

/** Describe si una selección permite entrar a una sala o informa que está en construcción. */
export type ResultadoSeleccionSala =
  | { readonly tipo: "entrar"; readonly salaId: IdSala }
  | { readonly tipo: "construccion" };

/** Aplica el mismo permiso a un destino del directorio o del plano. */
export function elegirDestino(salaId: IdSala | undefined): ResultadoSeleccionSala {
  return salaId !== undefined && esSalaJugable(salaId)
    ? { tipo: "entrar", salaId }
    : { tipo: "construccion" };
}

/** Resuelve qué destino corresponde al punto seleccionado en el plano. */
export function elegirSala(punto: PuntoMapa): ResultadoSeleccionSala {
  return elegirDestino(buscarZonaEnPunto(punto.x, punto.y)?.id);
}
