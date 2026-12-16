import { catalogoSalas } from "../../shared/src/catalogoSalas.js";
import { elegirDestino, elegirSala } from "./elegirSala.js";
import { convertirPuntoVisibleAMapa } from "./main.js";
import { altoMapa, anchoMapa, buscarZonaEnPunto, zonasMapa, zonasSinUbicacion } from "./zonasMapa.js";

/** Detiene la prueba cuando una condición esperada no se cumple. */
function exigir(condicion: boolean, mensaje: string): void {
  if (!condicion) {
    throw new Error(mensaje);
  }
}

/** Comprueba las dos salas jugables, construcción, exterior y escalado del canvas. */
function ejecutarPruebasSeleccion(): void {
  for (const zona of zonasMapa) {
    exigir(zona.contorno.every(([x, y]) => x >= 0 && x <= anchoMapa && y >= 0 && y <= altoMapa),
      `La huella de ${zona.id} debe caber en el mapa.`);
  }
  for (const { id } of catalogoSalas) {
    exigir(zonasMapa.some((zona) => zona.id === id), `El visor debe ofrecer el destino ${id}.`);
  }
  for (const ficha of zonasSinUbicacion) {
    const inicio = ficha.contorno[0];
    exigir(inicio !== undefined && buscarZonaEnPunto(inicio[0] + 12, inicio[1] + 12)?.id === ficha.id,
      `La ficha de ${ficha.id} debe poder seleccionarse dentro del visor.`);
  }
  const comunicacion = elegirSala({ x: 344, y: 877 });
  exigir(
    comunicacion.tipo === "entrar" &&
      comunicacion.salaId === "comunicacionSocial",
    "Comunicación Social debe ser jugable.",
  );

  const casaEstudiante = elegirSala({ x: 435, y: 828 });
  exigir(
    casaEstudiante.tipo === "entrar" &&
      casaEstudiante.salaId === "casaEstudiante",
    "Casa del Estudiante debe ser jugable.",
  );

  const biblioteca = elegirSala({ x: 558, y: 799 });
  exigir(
    biblioteca.tipo === "construccion",
    "Biblioteca debe estar en construcción.",
  );

  exigir(buscarZonaEnPunto(40, 100) === undefined,
    "Un punto fuera de las huellas no debe seleccionar un destino.");

  const fuera = elegirSala({ x: 950, y: 1100 });
  exigir(
    fuera.tipo === "construccion",
    "Un punto fuera de las zonas no debe permitir entrar.",
  );

  const puntoEscalado = convertirPuntoVisibleAMapa(
    279,
    399.5,
    {
      left: 0,
      top: 0,
      width: 480,
      height: altoMapa / 2,
    },
    anchoMapa,
    altoMapa,
  );

  exigir(
    puntoEscalado.x === 558 && puntoEscalado.y === 799,
    "El clic debe convertirse correctamente cuando el canvas está escalado.",
  );

  const seleccionEscalada = buscarZonaEnPunto(puntoEscalado.x, puntoEscalado.y);

  exigir(
    seleccionEscalada?.id === "biblioteca",
    "El canvas escalado debe conservar la selección correcta.",
  );

  exigir(buscarZonaEnPunto(567, 767)?.id === "constanzaVerolini",
    "El marcador del auditorio debe poder seleccionarse sobre el edificio.");
  exigir(elegirDestino("comunicacionSocial").tipo === "entrar",
    "El directorio debe conservar el acceso a la sala.");

  console.log("Pruebas de selección del mapa superadas.");
}

ejecutarPruebasSeleccion();
