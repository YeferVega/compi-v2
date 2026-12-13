/** Textos fijos del encabezado de la tarjeta (lo jurídico sale siempre de la ruta, R1). */
export const TEXTOS_TARJETA = {
  entendimos: "Entendimos que su caso es:",
  puerta: "Puerta:",
  tambienPuedeIr: "También puede ir a:",
  noEsSuCaso: "¿No es su caso? Cuéntelo otra vez",
  hableConPersona: "Hable con una persona",
  revisada: "Información revisada el",
} as const;

export const ID_AYUDA_PERSONA = "habla-con-una-persona";

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
] as const;

/** "2026-12-13" -> "13 de diciembre de 2026". Solo parsea el texto; devuelve null si no es válido. */
export function fechaEnPalabras(aaaammdd: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(aaaammdd);
  if (!m) return null;
  const mes = MESES[Number(m[2]) - 1];
  const dia = Number(m[3]);
  if (!mes || dia < 1 || dia > 31) return null;
  return `${dia} de ${mes} de ${m[1]}`;
}
