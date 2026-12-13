import "server-only";
import { MAX_BYTES_AUDIO, coincideFirma, recortarTranscripcion, validarAudio } from "@/domain/audio";
import type { Transcriptor } from "@/domain/voz";
import { errorJson, tipoDeError } from "@/server/errores";
import { leerCuerpoAcotado } from "@/server/http/cuerpo";

export interface DependenciasTranscribir {
  /** null si no hay proveedor configurado (sin clave). */
  readonly transcriptor: () => Transcriptor | null;
  readonly log: (mensaje: string) => void;
  readonly timeoutMs?: number;
}

/** Igual al máximo de /api/orientar. */
const MAX_TEXTO = 2000;
/**
 * Vercel corta en 4,5 MB con su propio 413 (sin JSON): el servidor corta antes, en 4 MB de audio más la
 * holgura de las cabeceras del multipart, para que el mensaje seguro sea el nuestro.
 */
export const MAX_AUDIO_SERVIDOR = Math.min(MAX_BYTES_AUDIO, 4 * 1024 * 1024);
export const MAX_CUERPO = MAX_AUDIO_SERVIDOR + 64 * 1024;
/** El texto dictado nunca se guarda en cachés intermedias (R6). */
const SIN_CACHE = { "cache-control": "no-store" };

const MENSAJES = {
  vacio: ["No recibimos audio. Intente grabar de nuevo.", 400],
  grande: ["La grabación es muy larga. Intente con un mensaje más corto.", 413],
  formato: ["Ese formato de audio no sirve. Intente grabar de nuevo.", 415],
  lento: ["La conexión está muy lenta. Intente de nuevo.", 408],
} as const;

function fallo(motivo: keyof typeof MENSAJES): Response {
  const [mensaje, status] = MENSAJES[motivo];
  return errorJson(mensaje, status, SIN_CACHE);
}

export function crearPostTranscribir({ transcriptor, log, timeoutMs = 20_000 }: DependenciasTranscribir) {
  return async function POST(request: Request): Promise<Response> {
    const proveedor = transcriptor();
    if (!proveedor) return errorJson("La voz no está disponible. Puede escribir su caso.", 501, SIN_CACHE);

    // Se cuenta lo que llega: Content-Length puede faltar (chunked) o mentir.
    const cuerpo = await leerCuerpoAcotado(request, MAX_CUERPO);
    if (!cuerpo.ok) return fallo(cuerpo.motivo);

    let audio: FormDataEntryValue | null;
    try {
      const tipo = request.headers.get("content-type") ?? "";
      audio = (await new Response(cuerpo.bytes, { headers: { "content-type": tipo } }).formData()).get("audio");
    } catch {
      return errorJson("Envíe el audio como formulario (campo 'audio').", 400, SIN_CACHE);
    }
    if (!(audio instanceof Blob)) return errorJson("Envíe el audio en el campo 'audio'.", 400, SIN_CACHE);

    const validacion = validarAudio({ mime: audio.type, bytes: audio.size });
    if (!validacion.ok) return fallo(validacion.motivo);

    const datos = new Uint8Array(await audio.arrayBuffer());
    // El MIME lo declara el cliente: si los bytes no son de ese formato, no se gasta en el proveedor.
    if (!coincideFirma(audio.type, datos)) return fallo("formato");

    try {
      const texto = await proveedor.transcribir({ datos, mime: audio.type }, AbortSignal.timeout(timeoutMs));
      const limpio = recortarTranscripcion(texto, MAX_TEXTO);
      if (!limpio) return errorJson("No le entendimos. Intente de nuevo o escriba su caso.", 422, SIN_CACHE);
      return Response.json({ texto: limpio }, { headers: SIN_CACHE });
    } catch (error) {
      // Solo el tipo de error: nunca el audio ni lo dictado (R6).
      log(`[transcribir] Falló la transcripción: ${tipoDeError(error)}`);
      return errorJson("No pudimos pasar su voz a texto. Intente de nuevo o escriba su caso.", 503, SIN_CACHE);
    }
  };
}
