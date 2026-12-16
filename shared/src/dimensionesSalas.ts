import type { IdSala } from "./catalogoSalas.js";

// Identifica un rincón dibujado dentro de Comunicación Social o de la Casa del Estudiante.
export type IdZonaEscena =
  | "redaccion"
  | "cabina"
  | "estudio"
  | "areaNo"
  | "banos"
  | "planta"
  | "recinto"
  | "rampa"
  | "plataforma"
  | "escaleras"
  | "cantina"
  | "banesco"
  | "entrada1"
  | "entrada2"
  | "entrada3"
  | "entrada4";

// Rectángulo de un rincón, en píxeles, dentro del lienzo de la sala.
export interface ZonaEscena {
  id: IdZonaEscena;
  nombre: string;
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

// Lienzo de una sala jugable y los rincones que el estudiante puede ver.
export interface EscenaSala {
  salaId: IdSala;
  nombre: string;
  ancho: number;
  alto: number;
  zonas: readonly ZonaEscena[];
}

// Ancho común de las dos salas, para que el mapa interior y el movimiento coincidan.
export const anchoSala = 960;

// Alto común de las dos salas. La franja superior queda libre para el título.
export const altoSala = 540;

// Escuela de Comunicación Social: redacción, cabina de grabación y estudio.
export const escenaComunicacionSocial: EscenaSala = {
  salaId: "comunicacionSocial",
  nombre: "Escuela de Comunicación Social",
  ancho: anchoSala,
  alto: altoSala,
  zonas: [
    { id: "redaccion", nombre: "Redacción", x: 16, y: 48, ancho: 440, alto: 476 },
    { id: "cabina", nombre: "Cabina", x: 472, y: 48, ancho: 220, alto: 220 },
    { id: "estudio", nombre: "Estudio", x: 472, y: 284, ancho: 472, alto: 240 },
  ],
};

// Casa del Estudiante, planta del croquis: entradas, cantina, escaleras y suelo.
// La rampa va encima del hall. Desde la plataforma hacia adentro, el piso es a nivel de suelo.
export const escenaCasaEstudiante: EscenaSala = {
  salaId: "casaEstudiante",
  nombre: "Casa del Estudiante",
  ancho: anchoSala,
  alto: altoSala,
  zonas: [
    { id: "areaNo", nombre: "NO", x: 16, y: 48, ancho: 240, alto: 188 },
    { id: "planta", nombre: "Planta baja", x: 256, y: 48, ancho: 424, alto: 188 },
    { id: "banos", nombre: "Baños", x: 680, y: 48, ancho: 264, alto: 140 },
    { id: "recinto", nombre: "Planta baja", x: 680, y: 188, ancho: 264, alto: 336 },
    { id: "rampa", nombre: "Rampa", x: 560, y: 62, ancho: 64, alto: 160 },
    { id: "plataforma", nombre: "Plataforma", x: 16, y: 236, ancho: 664, alto: 120 },
    { id: "escaleras", nombre: "Escaleras", x: 16, y: 356, ancho: 664, alto: 88 },
    { id: "entrada1", nombre: "Entrada 1", x: 16, y: 444, ancho: 100, alto: 80 },
    { id: "cantina", nombre: "Cantina", x: 116, y: 444, ancho: 150, alto: 80 },
    { id: "banesco", nombre: "Banesco", x: 266, y: 444, ancho: 120, alto: 80 },
    { id: "entrada2", nombre: "Entrada 2", x: 386, y: 444, ancho: 90, alto: 80 },
    { id: "entrada3", nombre: "Entrada 3", x: 476, y: 444, ancho: 90, alto: 80 },
    { id: "entrada4", nombre: "Entrada 4", x: 566, y: 444, ancho: 114, alto: 80 },
  ],
};

// Las dos salas que el equipo abre. El resto del campus sigue en construcción.
export const escenasAsignadas: readonly EscenaSala[] = [
  escenaComunicacionSocial,
  escenaCasaEstudiante,
];

// Comprueba que cada rincón cabe en el lienzo publicado de su sala.
export function escenaCabeEnLienzo(escena: EscenaSala): boolean {
  if (escena.ancho !== anchoSala || escena.alto !== altoSala) {
    return false;
  }
  for (const zona of escena.zonas) {
    if (zona.ancho <= 0 || zona.alto <= 0) {
      return false;
    }
    if (zona.x < 0 || zona.y < 0) {
      return false;
    }
    if (zona.x + zona.ancho > escena.ancho) {
      return false;
    }
    if (zona.y + zona.alto > escena.alto) {
      return false;
    }
  }
  return true;
}
