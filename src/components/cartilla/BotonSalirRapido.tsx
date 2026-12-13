"use client";

import { claseBoton } from "./boton";
import { salirRapido } from "./salir";

/** Siempre visible en la franja. Su nombre accesible empieza por "Emergencia". */
export function BotonSalirRapido() {
  return (
    <button
      type="button"
      className={claseBoton({ variante: "franja", extra: "shrink-0" })}
      aria-label="Emergencia: salir rápido de Compi"
      onClick={() => salirRapido()}
    >
      Salir rápido
    </button>
  );
}
