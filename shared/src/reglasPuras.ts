// Representa la parte mínima de un inventario que necesita la regla de monedas.
export type InventarioConMonedas = Readonly<{
  monedas: number;
}>;

// Define una colección inmutable de términos que deben ocultarse antes de mostrar un texto.
export type PalabrasProhibidas = readonly string[];

// Catálogo base de moderación aplicado por defecto al chat de las salas del campus.
export const palabrasProhibidasBase: PalabrasProhibidas = [
  "idiota",
  "imbecil",
  "imbécil",
  "estupido",
  "estúpido",
  "mierda",
  "maldito",
  "maldita",
  "basura",
  "groseria",
  "grosería",
  "insulto",
];

// Describe un elemento coleccionable dentro de las reglas puras del inventario.
export interface ObjetoColeccionable {
  readonly id: string;
  readonly nombre: string;
  readonly cantidad: number;
}

// Representa el mapa inmutable de puntajes acumulados por sala o actividad.
export type MapaPuntajes = Readonly<Record<string, number>>;

// Conserva los demás datos del inventario y devuelve uno nuevo con las monedas actualizadas.
export function sumarMonedas<T extends InventarioConMonedas>(
  inventario: T,
  cantidad: number
): Omit<T, "monedas"> & InventarioConMonedas {
  return {
    ...inventario,
    monedas: inventario.monedas + cantidad
  };
}

// Devuelve una nueva lista de inventario sumando el objeto hallado u obtenido sin mutar la entrada.
export function agregarObjetoInventario(
  inventario: readonly ObjetoColeccionable[],
  objetoNuevo: ObjetoColeccionable,
): readonly ObjetoColeccionable[] {
  if (objetoNuevo.cantidad <= 0) {
    return inventario.map((elemento) => ({ ...elemento }));
  }
  const yaExiste = inventario.some((elemento) => elemento.id === objetoNuevo.id);
  if (!yaExiste) {
    return [
      ...inventario.map((elemento) => ({ ...elemento })),
      { ...objetoNuevo },
    ];
  }
  return inventario.map((elemento) =>
    elemento.id === objetoNuevo.id
      ? { ...elemento, cantidad: elemento.cantidad + objetoNuevo.cantidad }
      : { ...elemento },
  );
}

// Devuelve un nuevo registro de puntajes acumulando los aciertos de la sala sin mutar el anterior.
export function sumarPuntajeSala(
  puntajes: MapaPuntajes,
  salaId: string,
  puntosGanados: number,
): MapaPuntajes {
  const clave = salaId.trim();
  if (clave.length === 0 || puntosGanados <= 0) {
    return { ...puntajes };
  }
  const acumuladoAnterior = puntajes[clave] ?? 0;
  return {
    ...puntajes,
    [clave]: acumuladoAnterior + puntosGanados,
  };
}

// Escapa caracteres especiales para utilizarlos de forma segura en una expresión regular.
function escaparExpresionRegular(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Devuelve una copia censurada del texto sin modificar el mensaje original ni la lista recibida.
export function filtrarPalabras(
  texto: string,
  palabrasProhibidas: PalabrasProhibidas
): string {
  return palabrasProhibidas.reduce((textoFiltrado, palabra) => {
    const termino = palabra.trim();

    if (termino.length === 0) {
      return textoFiltrado;
    }

    const patron = new RegExp(
      escaparExpresionRegular(termino),
      "gi"
    );

    return textoFiltrado.replace(
      patron,
      coincidencia => "*".repeat(coincidencia.length)
    );
  }, texto);
}