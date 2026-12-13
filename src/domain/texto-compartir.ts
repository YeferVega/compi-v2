import { ETIQUETA_PUERTA } from "@/domain/puertas";
import type { RutaPublica } from "@/domain/respuesta-publica";

/** Solo estos campos de la ruta pueden entrar al texto que sale de Compi: nunca lo que la persona contó. */
export interface RutaParaCompartir {
  readonly autoridad: string;
  readonly puerta: RutaPublica["puerta"];
  readonly pasos: readonly string[];
  readonly documentos: readonly string[];
  readonly costo: string;
}

export const TITULO_DISCRETO = "Datos de contacto";
export const AVISO_TELEFONO_COMPARTIDO = "Si alguien más usa este teléfono, puede ver lo que guarde.";

/** Texto de WhatsApp: la ruta general y el enlace. */
export function textoWhatsApp(ruta: RutaParaCompartir, enlace: string): string {
  const lineas = ["Mi ruta en Compi", `Vaya a: ${ruta.autoridad}`, `Costo: ${ruta.costo}`, "Qué hacer:"];
  ruta.pasos.forEach((p, i) => lineas.push(`${i + 1}. ${p}`));
  if (ruta.documentos.length > 0) {
    lineas.push("Qué llevar:");
    for (const d of ruta.documentos) lineas.push(`- ${d}`);
  }
  lineas.push(`Vea la ruta completa: ${enlace}`);
  return lineas.join("\n");
}

/** Versión discreta: solo la entidad y las líneas de ayuda, sin decir el motivo. */
export function textoDiscreto(ruta: RutaParaCompartir, enlace: string): string {
  return [
    TITULO_DISCRETO,
    ETIQUETA_PUERTA[ruta.puerta],
    "Línea 155 (orientación gratis)",
    "Emergencias: 123",
    enlace,
  ].join("\n");
}

export function enlaceWhatsApp(texto: string): string {
  return `https://wa.me/?text=${encodeURIComponent(texto)}`;
}
