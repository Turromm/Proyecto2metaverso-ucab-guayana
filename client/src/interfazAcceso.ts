import {
  cerrarSesion as cerrarSesionRemota,
  exigirSesion,
  iniciarSesion,
  registrar,
  sesionDisponible,
  type SesionCliente,
} from "./acceso.js";

/**
 * Expone el estado de autenticación al resto del cliente sin permitir
 * modificar directamente la sesión activa.
 */
export interface ControlAcceso {
  obtenerSesion(): SesionCliente | null;
  exigirSesionActual(): SesionCliente;
  soltarSesion(): void;
}

/**
 * Notifica a la aplicación cuando cambia la cuenta autenticada.
 */
export type AlCambiarSesion = (
  sesion: SesionCliente | null,
) => void;

/**
 * Busca un elemento obligatorio de la interfaz y falla claramente si
 * el documento no contiene el contrato esperado por el cliente.
 */
function obtenerElemento<T extends Element>(
  selector: string,
): T {
  const elemento = document.querySelector<T>(selector);

  if (elemento === null) {
    throw new Error(`No se encontró ${selector}.`);
  }

  return elemento;
}

/**
 * Lee los valores de un formulario de acceso sin conservar la contraseña
 * fuera del instante necesario para enviar la solicitud.
 */
function leerCredenciales(
  nombre: HTMLInputElement,
  clave: HTMLInputElement,
): {
  readonly nombre: string;
  readonly clave: string;
} {
  return {
    nombre: nombre.value.trim(),
    clave: clave.value,
  };
}

/**
 * Limpia únicamente el campo sensible después de utilizarlo.
 */
function limpiarClave(
  campo: HTMLInputElement,
): void {
  campo.value = "";
}

/**
 * Inicializa los formularios de registro e inicio de sesión y conserva
 * conserva la ficha para recuperar la sesión tras recargar la página.
 */
export function iniciarInterfazAcceso(
  alCambiarSesion: AlCambiarSesion,
): ControlAcceso {
  const formularioRegistro =
    obtenerElemento<HTMLFormElement>("#formRegistro");

  const registroNombre =
    obtenerElemento<HTMLInputElement>("#registroNombre");

  const registroClave =
    obtenerElemento<HTMLInputElement>("#registroClave");

  const formularioSesion =
    obtenerElemento<HTMLFormElement>("#formSesion");

  const sesionNombre =
    obtenerElemento<HTMLInputElement>("#sesionNombre");

  const sesionClave =
    obtenerElemento<HTMLInputElement>("#sesionClave");

  const botonCerrar =
    obtenerElemento<HTMLButtonElement>("#cerrarSesion");

  const estadoAcceso =
    obtenerElemento<HTMLElement>("#estadoAcceso");

  const usuarioActual =
    obtenerElemento<HTMLElement>("#usuarioActual");

  let sesionActual: SesionCliente | null = null;
  const claveSesion = "campusSesion";

  // El almacenamiento puede estar bloqueado y no debe impedir el acceso normal.
  function recuperarSesion(): SesionCliente | null {
    try {
      const valor: unknown = JSON.parse(localStorage.getItem(claveSesion) ?? "null");
      if (valor === null || typeof valor !== "object") return null;
      const datos = valor as Record<string, unknown>;
      if (!Number.isSafeInteger(datos.usuarioId) || (datos.usuarioId as number) <= 0 ||
          typeof datos.nombre !== "string" || datos.nombre.trim() === "" ||
          typeof datos.ficha !== "string" || datos.ficha === "" ||
          !(datos.venceEn === null || (typeof datos.venceEn === "number" && Number.isFinite(datos.venceEn)))) return null;
      const sesion = datos as unknown as SesionCliente;
      return sesionDisponible(sesion) ? sesion : null;
    } catch {
      return null;
    }
  }

  // Evita que una ficha vencida o revocada reaparezca después de cerrar sesión.
  function guardarSesion(sesion: SesionCliente | null): void {
    try {
      if (sesion === null) localStorage.removeItem(claveSesion);
      else localStorage.setItem(claveSesion, JSON.stringify(sesion));
    } catch {
      // El navegador puede rechazar el almacenamiento sin afectar la sesión actual.
    }
  }

  /**
   * Cambia la sesión visible y comunica el nuevo estado a la aplicación.
   */
  function establecerSesion(
    sesion: SesionCliente | null,
  ): void {
    sesionActual = sesion;
    guardarSesion(sesion);

    if (sesion === null) {
      usuarioActual.textContent = "Sin sesión iniciada.";
      botonCerrar.disabled = true;
    } else {
      usuarioActual.textContent =
        `Sesión activa: ${sesion.nombre}`;
      botonCerrar.disabled = false;
    }

    alCambiarSesion(sesion);
  }

  formularioRegistro.addEventListener(
    "submit",
    (evento) => {
      evento.preventDefault();

      const credenciales = leerCredenciales(
        registroNombre,
        registroClave,
      );

      estadoAcceso.textContent = "Creando cuenta...";

      void registrar(
        credenciales.nombre,
        credenciales.clave,
      ).then((resultado) => {
        limpiarClave(registroClave);

        if (!resultado.ok) {
          estadoAcceso.textContent = resultado.mensaje;
          return;
        }

        establecerSesion(resultado.sesion);

        estadoAcceso.textContent =
          "Cuenta creada y sesión iniciada.";
      });
    },
  );

  formularioSesion.addEventListener(
    "submit",
    (evento) => {
      evento.preventDefault();

      const credenciales = leerCredenciales(
        sesionNombre,
        sesionClave,
      );

      estadoAcceso.textContent = "Iniciando sesión...";

      void iniciarSesion(
        credenciales.nombre,
        credenciales.clave,
      ).then((resultado) => {
        limpiarClave(sesionClave);

        if (!resultado.ok) {
          estadoAcceso.textContent = resultado.mensaje;
          return;
        }

        establecerSesion(resultado.sesion);

        estadoAcceso.textContent =
          "Inicio de sesión correcto.";
      });
    },
  );

  botonCerrar.addEventListener(
    "click",
    () => {
      if (!sesionDisponible(sesionActual)) {
        establecerSesion(null);
        estadoAcceso.textContent =
          "No había una sesión válida.";
        return;
      }

      const sesion = exigirSesion(sesionActual);

      estadoAcceso.textContent = "Cerrando sesión...";

      void cerrarSesionRemota(sesion).then(
        (cerrada) => {
          establecerSesion(null);

          estadoAcceso.textContent = cerrada
            ? "Sesión cerrada."
            : "La sesión local fue cerrada.";
        },
      );
    },
  );

  document.querySelector<HTMLButtonElement>("#mostrarRegistro")!.addEventListener("click", () => {
    formularioSesion.hidden = true;
    formularioRegistro.hidden = false;
    estadoAcceso.textContent = "";
    registroNombre.focus();
  });
  document.querySelector<HTMLButtonElement>("#mostrarSesion")!.addEventListener("click", () => {
    formularioRegistro.hidden = true;
    formularioSesion.hidden = false;
    estadoAcceso.textContent = "";
    sesionNombre.focus();
  });
  const sesionGuardada = recuperarSesion();
  // El llamador termina de crear el control antes de recibir la sesión recuperada.
  queueMicrotask(() => establecerSesion(sesionGuardada));

  return {
    /**
     * Devuelve la sesión únicamente mientras siga siendo utilizable.
     */
    obtenerSesion(): SesionCliente | null {
      if (!sesionDisponible(sesionActual)) {
        if (sesionActual !== null) {
          establecerSesion(null);
        }

        return null;
      }

      return sesionActual;
    },

    /**
     * Protege las acciones del campus que requieren autenticación.
     */
    exigirSesionActual(): SesionCliente {
      return exigirSesion(sesionActual);
    },

    /**
     * Olvida la ficha local cuando el servidor ya no la reconoce.
     */
    soltarSesion(): void {
      if (sesionActual === null) {
        return;
      }

      establecerSesion(null);
      estadoAcceso.textContent =
        "La sesión ya no es válida. Inicia sesión de nuevo.";
    },
  };
}
