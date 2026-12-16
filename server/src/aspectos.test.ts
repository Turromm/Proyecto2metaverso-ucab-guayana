import { equal } from "node:assert/strict";
import { test } from "node:test";
import { crearMensaje, mensajeATexto } from "../../shared/src/mensaje.js";
import { aparienciaInicial } from "../../shared/src/apariencia.js";
import { crearEnvoltorioAspectos } from "./aspectos.js";

// Arma un envoltorio con sesiones y actividad simuladas para probar solo los interceptores.
function crearPrueba() {
  const salidas: string[] = [];
  const aspectos = crearEnvoltorioAspectos({
    sesiones: {
      consultar: (ficha) => (ficha === "ok" ? { usuarioId: "7", nombre: "Ana", venceEn: 1e15 } : null),
    },
    actividad: {
      registrarEntrada: () => 1,
      registrarSalida: (conexionId) => { salidas.push(conexionId); return null; },
    },
  });
  return { aspectos, salidas };
}

test("el interceptor HTTP deniega fichas inválidas y registra la auditoría", () => {
  const { aspectos } = crearPrueba();
  let denegado = 0;
  let ejecutado = 0;
  const cuerpo = (ficha: string) => mensajeATexto(crearMensaje("perfil", "7", "campus", { ficha }));
  aspectos.interceptarHttpProtegido("/perfil", "perfil", cuerpo("mala"), false, () => { denegado += 1; }, () => { ejecutado += 1; });
  aspectos.interceptarHttpProtegido("/perfil", "perfil", cuerpo("ok"), false, () => { denegado += 1; }, () => { ejecutado += 1; });
  equal(denegado, 1);
  equal(ejecutado, 1);
  const bitacora = aspectos.consultarBitacora();
  equal(bitacora.map((entrada) => entrada.resultado).join(","), "denegado,permitido");
  equal(bitacora[1]?.usuarioId, "7");
});

test("el interceptor de sala cierra tramos de actividad y anota la salida", () => {
  const { aspectos, salidas } = crearPrueba();
  aspectos.registrarSalidaConexion("c1", { conexionId: "c1", jugadorId: "7", nombre: "Ana", apariencia: aparienciaInicial, salaId: "casaEstudiante" });
  equal(salidas.join(","), "c1");
  equal(aspectos.consultarBitacora()[0]?.resultado, "cerrado");
});
