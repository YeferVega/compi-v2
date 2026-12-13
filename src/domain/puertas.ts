/**
 * Puertas: la autoridad a la que la persona acude. Las 6 principales son las de la justicia
 * formal y alternativa para conflictos cotidianos; las otras cubren rutas que ya existen.
 */
export const PUERTAS_PRINCIPALES = [
  "comisaria",
  "inspeccion",
  "centro_conciliacion",
  "conciliador_equidad",
  "juez_paz",
  "juez",
] as const;

export const PUERTAS = [...PUERTAS_PRINCIPALES, "fiscalia", "sic", "otra"] as const;

export type Puerta = (typeof PUERTAS)[number];

/** Nombre de cada puerta en lenguaje claro, para la tarjeta y la evaluación. */
export const ETIQUETA_PUERTA: Readonly<Record<Puerta, string>> = {
  comisaria: "Comisaría de Familia",
  inspeccion: "Inspección de Policía",
  centro_conciliacion: "Centro de conciliación",
  conciliador_equidad: "Conciliador en equidad",
  juez_paz: "Juez de paz",
  juez: "Juez",
  fiscalia: "Fiscalía",
  sic: "Superintendencia de Industria y Comercio",
  otra: "Orientación con una persona",
};
