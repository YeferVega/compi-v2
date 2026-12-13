import type { Ruta } from "@/domain/rutas";

/** Puerto: audio → texto. `signal` permite cortar la llamada al proveedor. */
export interface Transcriptor {
  transcribir(audio: { readonly datos: Uint8Array; readonly mime: string }, signal?: AbortSignal): Promise<string>;
}

/** Puerto: texto → audio MP3. */
export interface Locutor {
  locutar(texto: string, signal?: AbortSignal): Promise<ArrayBuffer>;
}

function lista(items: ReadonlyArray<string>): string {
  return items.map((i) => i.replace(/[.\s]+$/, "")).join(". ");
}

/**
 * Texto que se lee en voz alta, en el orden de la tarjeta. Sale solo de la ruta
 * validada (R1, R13): nunca de la persona ni del modelo.
 */
export function textoParaLeer(
  ruta: Pick<Ruta, "autoridad" | "pasos" | "documentos" | "conciliacion_texto" | "por_que" | "normas"> & {
    readonly mensaje_empatico?: string | undefined;
  },
): string {
  const partes = [
    ruta.mensaje_empatico ? ruta.mensaje_empatico : null,
    `Vaya a: ${ruta.autoridad}`,
    `Qué hacer: ${lista(ruta.pasos)}.`,
    ruta.documentos.length ? `Qué llevar: ${lista(ruta.documentos)}.` : null,
    ruta.conciliacion_texto ? `Antes de demandar: ${ruta.conciliacion_texto}` : null,
    `Por qué: ${ruta.por_que}`,
    ruta.normas.length ? `Normas: ${lista(ruta.normas.map((n) => n.cita))}.` : null,
    "Si tiene dudas, hable con una persona en una Casa de Justicia o un consultorio jurídico.",
  ];
  return partes.filter((p): p is string => p !== null).join("\n");
}
