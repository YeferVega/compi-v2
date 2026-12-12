/** Unos 60 s de voz comprimida caben de sobra (R8). */
export const MAX_BYTES_AUDIO = 5 * 1024 * 1024;

/** Formatos que producen MediaRecorder (Chrome/Firefox: webm/ogg; Safari: mp4) y archivos comunes. */
const MIME_PERMITIDOS = new Set(["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav", "audio/x-wav"]);

export type ValidacionAudio = { readonly ok: true } | { readonly ok: false; readonly motivo: "vacio" | "grande" | "formato" };

export function validarAudio({ mime, bytes }: { mime: string; bytes: number }): ValidacionAudio {
  const base = mime.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!MIME_PERMITIDOS.has(base)) return { ok: false, motivo: "formato" };
  if (bytes <= 0) return { ok: false, motivo: "vacio" };
  if (bytes > MAX_BYTES_AUDIO) return { ok: false, motivo: "grande" };
  return { ok: true };
}

const empiezaCon = (bytes: Uint8Array, firma: ReadonlyArray<number>, offset = 0) =>
  bytes.length >= offset + firma.length && firma.every((b, i) => bytes[offset + i] === b);
const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));

/** Firmas de archivo ("magic bytes") por formato: el MIME lo declara el cliente y puede mentir. */
const FIRMAS: Record<string, (bytes: Uint8Array) => boolean> = {
  "audio/webm": (x) => empiezaCon(x, [0x1a, 0x45, 0xdf, 0xa3]),
  "audio/ogg": (x) => empiezaCon(x, ascii("OggS")),
  "audio/mp4": (x) => empiezaCon(x, ascii("ftyp"), 4),
  "audio/wav": (x) => empiezaCon(x, ascii("RIFF")) && empiezaCon(x, ascii("WAVE"), 8),
  "audio/x-wav": (x) => empiezaCon(x, ascii("RIFF")) && empiezaCon(x, ascii("WAVE"), 8),
  // ID3 o un marco MPEG (11 bits de sincronía en 1).
  "audio/mpeg": (x) => empiezaCon(x, ascii("ID3")) || (x.length >= 2 && x[0] === 0xff && ((x[1] ?? 0) & 0xe0) === 0xe0),
};

/** true si los primeros bytes corresponden al formato declarado. */
export function coincideFirma(mime: string, bytes: Uint8Array): boolean {
  const base = mime.split(";")[0]?.trim().toLowerCase() ?? "";
  return FIRMAS[base]?.(bytes) ?? false;
}

/** Recorta en el último espacio antes del máximo para que /api/orientar acepte el texto. */
export function recortarTranscripcion(texto: string, maximo: number): string {
  const limpio = texto.trim();
  if (limpio.length <= maximo) return limpio;
  const corte = limpio.slice(0, maximo);
  const espacio = corte.lastIndexOf(" ");
  return (espacio > 0 ? corte.slice(0, espacio) : corte).trimEnd();
}
