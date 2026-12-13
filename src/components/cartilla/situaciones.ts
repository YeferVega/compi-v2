import type { NombrePictograma } from "./Pictograma";

export interface Situacion {
  readonly etiqueta: string;
  readonly pictograma: NombrePictograma;
}

/**
 * Situaciones en palabras cotidianas. Tocar una envía este mismo texto a /api/orientar (1 a 2000 caracteres),
 * igual que si la persona lo escribiera. Cada pictograma tiene un solo significado en todo el flujo.
 * Si el texto de "daño" no sale urgente sin IA, se ajusta el texto, nunca el clasificador (CA74).
 */
export const SITUACIONES: readonly Situacion[] = [
  { etiqueta: "Me deben plata", pictograma: "plata" },
  { etiqueta: "Problema con el arriendo", pictograma: "casa" },
  { etiqueta: "No me pagan la cuota de alimentos de mi hijo", pictograma: "familia" },
  { etiqueta: "El vecino hace mucho ruido", pictograma: "ruido" },
];

export const SITUACION_DANO: Situacion = {
  etiqueta: "Alguien de mi casa me hace daño o me da miedo",
  pictograma: "ayuda",
};

/** La pregunta abre con el pictograma de la situación elegida; si la persona escribió, con la puerta. */
export function pictogramaDeSituacion(texto: string): NombrePictograma {
  return [...SITUACIONES, SITUACION_DANO].find((s) => s.etiqueta === texto.trim())?.pictograma ?? "puerta";
}

const PICTOGRAMA_RUTA: Readonly<Record<string, NombrePictograma>> = {
  arriendo_vivienda: "casa",
  deuda_me_deben: "plata",
  alimentos: "familia",
  convivencia_vecinos: "ruido",
};

/** El mismo dibujo de la situación vuelve en la tarjeta de su ruta; el resto usa la puerta. */
export const pictogramaDeRuta = (id: string): NombrePictograma => PICTOGRAMA_RUTA[id] ?? "puerta";
