"use client";

import { useLeerRuta } from "@/components/useVoz";
import type { RutaPublica } from "@/domain/respuesta-publica";
import { claseBoton } from "./boton";
import { Pictograma } from "./Pictograma";

/**
 * "Léamelo": voz del servidor (/api/voz) y, si falla o no hay, la del teléfono (R13).
 * El texto sale solo de la ruta validada. Sin ninguna de las dos voces, no aparece.
 */
export function BotonLeer({ ruta, extra }: { readonly ruta: RutaPublica; readonly extra?: string }) {
  const lectura = useLeerRuta(ruta);
  if (!lectura.disponible) return null;
  return (
    <button
      type="button"
      onClick={() => (lectura.leyendo ? lectura.detener() : void lectura.leer())}
      aria-pressed={lectura.leyendo}
      className={claseBoton({ variante: "contorno", tamano: "franja", ancho: "auto", hueco: 2, extra })}
    >
      <Pictograma nombre="escuchar" tamano={24} />
      {lectura.leyendo ? "Parar la lectura" : "Léamelo"}
    </button>
  );
}
