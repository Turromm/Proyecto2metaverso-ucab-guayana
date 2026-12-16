import { rutaApariencia, rutaPerfil, type PerfilInventario } from "../../shared/src/contratoServidor.js";
import {
  accesoriosAvatar,
  coloresAvatar,
  ropasAvatar,
  validarApariencia,
  type AparienciaAvatar,
} from "../../shared/src/apariencia.js";
import { crearMensaje, leerMensaje } from "../../shared/src/mensaje.js";
import { origenServidor, sesionDisponible, type SesionCliente } from "./acceso.js";

// Comprueba los datos recibidos antes de mostrarlos en el inventario.
export function leerPerfilInventario(valor: unknown): PerfilInventario | null {
  if (valor === null || typeof valor !== "object") return null;
  const campos = valor as Record<string, unknown>;
  const apariencia = validarApariencia(campos.avatar);
  if (!apariencia.ok || !Number.isSafeInteger(campos.monedas) ||
      (campos.monedas as number) < 0 || !Array.isArray(campos.inventario)) return null;
  const inventario = [];
  for (const valorObjeto of campos.inventario as unknown[]) {
    if (valorObjeto === null || typeof valorObjeto !== "object") return null;
    const objeto = valorObjeto as Record<string, unknown>;
    if (typeof objeto.id !== "string" || typeof objeto.nombre !== "string" ||
        !Number.isSafeInteger(objeto.cantidad) || (objeto.cantidad as number) < 0) return null;
    inventario.push({ id: objeto.id, nombre: objeto.nombre, cantidad: objeto.cantidad as number });
  }
  return { avatar: apariencia.apariencia, monedas: campos.monedas as number, inventario };
}

// Llena un selector con un catálogo cerrado del avatar, sin opciones libres.
function llenarOpciones(selector: HTMLSelectElement, valores: readonly string[]): void {
  selector.replaceChildren();
  for (const valor of valores) {
    const opcion = document.createElement("option");
    opcion.value = valor;
    opcion.textContent = valor;
    selector.append(opcion);
  }
}

// Vincula el panel a la sesión, permite guardar la apariencia y avisa si el servidor ya no reconoce la ficha.
export function iniciarInventario(
  alSesionRechazada: () => void,
  alCambiarApariencia: (apariencia: AparienciaAvatar | null) => void = () => {},
): (sesion: SesionCliente | null) => void {
  const panel = document.querySelector<HTMLElement>("#panelInventario")!;
  const datos = document.querySelector<HTMLElement>("#datosInventario")!;
  const estado = document.querySelector<HTMLElement>("#estadoInventario")!;
  const monedas = document.querySelector<HTMLElement>("#monedasInventario")!;
  const objetos = document.querySelector<HTMLElement>("#objetosInventario")!;
  const vacio = document.querySelector<HTMLElement>("#inventarioVacio")!;
  const apariencia = document.querySelector<HTMLElement>("#aparienciaInventario")!;
  const actualizar = document.querySelector<HTMLButtonElement>("#actualizarInventario")!;
  const formulario = document.querySelector<HTMLFormElement>("#formApariencia")!;
  const colores = document.querySelector<HTMLFieldSetElement>("#aparienciaColor")!;
  const ropa = document.querySelector<HTMLSelectElement>("#aparienciaRopa")!;
  const accesorio = document.querySelector<HTMLSelectElement>("#aparienciaAccesorio")!;
  let sesionActual: SesionCliente | null = null;
  let generacion = 0;

  const nombresColores = ["Dorado", "Claro", "Miel", "Canela", "Marrón", "Marrón oscuro"];
  coloresAvatar.forEach((valor, indice) => {
    const etiqueta = document.createElement("label");
    etiqueta.style.cssText = "display:inline-flex;align-items:center;gap:0.35rem;margin:0.35rem;cursor:pointer";
    const opcion = document.createElement("input");
    opcion.type = "radio";
    opcion.name = "colorAvatar";
    opcion.value = valor;
    opcion.required = true;
    const muestra = document.createElement("span");
    muestra.style.cssText = `display:inline-block;width:1.5rem;height:1.5rem;border:1px solid #555;border-radius:50%;background-color:${valor}`;
    muestra.setAttribute("aria-hidden", "true");
    etiqueta.append(opcion, muestra, document.createTextNode(nombresColores[indice] ?? "Tono"));
    colores.append(etiqueta);
  });
  llenarOpciones(ropa, ropasAvatar);
  llenarOpciones(accesorio, accesoriosAvatar);

  // Avisa al acceso y corta esta consulta cuando la ficha ya no existe en el proceso.
  function rechazarSiHaceFalta(solicitud: number, estadoHttp: number): boolean {
    if (estadoHttp !== 401 || solicitud !== generacion) return false;
    alSesionRechazada();
    return true;
  }

  // Vuelve a consultar el perfil para reflejar cambios de monedas, objetos o apariencia.
  async function cargar(): Promise<void> {
    const sesion = sesionActual;
    const solicitud = ++generacion;
    datos.hidden = true;
    if (!sesionDisponible(sesion) || sesion === null) {
      estado.textContent = "La sesión no está disponible. Inicia sesión de nuevo.";
      return;
    }
    estado.textContent = "Cargando inventario...";
    try {
      const respuesta = await fetch(`${origenServidor}${rutaPerfil}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(crearMensaje("perfil", String(sesion.usuarioId), "campus", { ficha: sesion.ficha })),
      });
      if (rechazarSiHaceFalta(solicitud, respuesta.status)) return;
      const mensaje = leerMensaje(await respuesta.json() as unknown);
      const perfil = respuesta.ok && mensaje?.tipo === "perfil" ? leerPerfilInventario(mensaje.carga) : null;
      if (solicitud !== generacion) return;
      if (perfil === null || !sesionDisponible(sesion)) throw new Error("Perfil no disponible");
      monedas.textContent = String(perfil.monedas);
      objetos.replaceChildren();
      for (const objeto of perfil.inventario) {
        const elemento = document.createElement("li");
        elemento.textContent = `${objeto.nombre} × ${objeto.cantidad}`;
        objetos.append(elemento);
      }
      vacio.hidden = perfil.inventario.length !== 0;
      apariencia.textContent = `Color: ${nombresColores[coloresAvatar.indexOf(perfil.avatar.color)]}; ropa: ${perfil.avatar.ropa}; accesorio: ${perfil.avatar.accesorio}.`;
      const colorSeleccionado = colores.querySelector<HTMLInputElement>(`input[value="${perfil.avatar.color}"]`);
      if (colorSeleccionado !== null) colorSeleccionado.checked = true;
      alCambiarApariencia(perfil.avatar);
      ropa.value = perfil.avatar.ropa;
      accesorio.value = perfil.avatar.accesorio;
      datos.hidden = false;
      estado.textContent = "";
    } catch {
      if (solicitud === generacion) estado.textContent = "No se pudo cargar el inventario. Inténtalo de nuevo.";
    }
  }

  // Envía color, ropa y accesorio de la sesión activa y vuelve a leer el perfil guardado.
  async function guardar(evento: Event): Promise<void> {
    evento.preventDefault();
    const sesion = sesionActual;
    const solicitud = generacion;
    if (!sesionDisponible(sesion) || sesion === null) {
      alSesionRechazada();
      return;
    }
    const elegida = validarApariencia({
      color: colores.querySelector<HTMLInputElement>('input[name="colorAvatar"]:checked')?.value,
      ropa: ropa.value,
      accesorio: accesorio.value,
    });
    if (!elegida.ok) {
      estado.textContent = "Esa apariencia no pertenece al catálogo del campus.";
      return;
    }
    estado.textContent = "Guardando apariencia...";
    try {
      const respuesta = await fetch(`${origenServidor}${rutaApariencia}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(crearMensaje("apariencia", String(sesion.usuarioId), "campus", {
          ficha: sesion.ficha,
          ...elegida.apariencia,
        })),
      });
      if (solicitud !== generacion) return;
      if (rechazarSiHaceFalta(solicitud, respuesta.status)) return;
      const mensaje = leerMensaje(await respuesta.json() as unknown);
      const carga = mensaje?.carga;
      const guardada = carga !== null && typeof carga === "object" && (carga as { ok?: unknown }).ok === true;
      if (!respuesta.ok || mensaje?.tipo !== "apariencia" || !guardada) {
        estado.textContent = "No se pudo guardar la apariencia.";
        return;
      }
      await cargar();
    } catch {
      if (solicitud === generacion) estado.textContent = "No se pudo guardar la apariencia.";
    }
  }

  actualizar.addEventListener("click", () => { void cargar(); });
  formulario.addEventListener("submit", (evento) => { void guardar(evento); });
  return (sesion) => {
    sesionActual = sesion;
    generacion += 1;
    if (sesion === null) alCambiarApariencia(null);
    panel.hidden = sesion === null;
    datos.hidden = true;
    objetos.replaceChildren();
    monedas.textContent = "";
    apariencia.textContent = "";
    estado.textContent = "";
    if (sesion !== null) void cargar();
  };
}
