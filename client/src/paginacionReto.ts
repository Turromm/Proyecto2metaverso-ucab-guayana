// Muestra una decisión a la vez sin retirar los controles del formulario ni sus respuestas.
export function iniciarPaginacionReto(formulario: HTMLFormElement, preguntas: HTMLElement): () => void {
  const grupos = Array.from(preguntas.querySelectorAll<HTMLFieldSetElement>("fieldset"));
  const navegacion = document.createElement("div");
  navegacion.className = "navegacionPreguntas";
  const anterior = document.createElement("button");
  anterior.type = "button";
  anterior.textContent = "← Anterior";
  const progreso = document.createElement("output");
  progreso.setAttribute("aria-live", "polite");
  const siguiente = document.createElement("button");
  siguiente.type = "button";
  siguiente.textContent = "Siguiente →";
  navegacion.append(anterior, progreso, siguiente);
  preguntas.after(navegacion);
  const comprobar = formulario.querySelector<HTMLButtonElement>('button[type="submit"]');
  let indice = 0;
  function actualizar(): void {
    grupos.forEach((grupo, posicion) => { grupo.hidden = posicion !== indice; });
    anterior.disabled = indice === 0;
    siguiente.hidden = indice === grupos.length - 1;
    if (comprobar !== null) comprobar.hidden = indice !== grupos.length - 1;
    progreso.textContent = `Pregunta ${indice + 1} de ${grupos.length}`;
  }
  anterior.addEventListener("click", () => { if (indice > 0) { indice -= 1; actualizar(); } });
  siguiente.addEventListener("click", () => { if (indice < grupos.length - 1) { indice += 1; actualizar(); } });
  actualizar();
  return () => { indice = 0; actualizar(); };
}
