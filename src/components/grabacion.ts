/** Lógica pura de la grabación (sin navegador), para poder probarla. */

const PREFERIDOS = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"] as const;

/** Primer formato que soporta el MediaRecorder del navegador, o null si no hay ninguno. */
export function elegirMimeGrabacion(soporta: (mime: string) => boolean): string | null {
  return PREFERIDOS.find((m) => soporta(m)) ?? null;
}

export type ResultadoTranscripcion =
  | { readonly tipo: "texto"; readonly texto: string }
  | { readonly tipo: "sin_servidor" }
  /** 429: se pasó el límite de peticiones; no se reintenta, se pasa al teclado. */
  | { readonly tipo: "limite" }
  | { readonly tipo: "error"; readonly mensaje: string };

const MENSAJE_GENERICO = "No pudimos pasar su voz a texto. Intente de nuevo o escriba su caso.";

export function interpretarTranscripcion(status: number, cuerpo: unknown): ResultadoTranscripcion {
  if (status === 501) return { tipo: "sin_servidor" };
  if (status === 429) return { tipo: "limite" };
  const datos = (cuerpo ?? {}) as { texto?: unknown; error?: unknown };
  if (status === 200 && typeof datos.texto === "string" && datos.texto.trim()) {
    return { tipo: "texto", texto: datos.texto };
  }
  if (status !== 200 && typeof datos.error === "string") return { tipo: "error", mensaje: datos.error };
  return { tipo: "error", mensaje: MENSAJE_GENERICO };
}
