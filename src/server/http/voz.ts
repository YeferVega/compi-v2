import "server-only";
import type { Matriz } from "@/domain/rutas";
import { textoParaLeer, type Locutor } from "@/domain/voz";
import { errorJson, tipoDeError } from "@/server/errores";

/** Límite de entrada de la API de locución. */
export const MAX_TEXTO_LOCUCION = 4096;

export interface DependenciasVoz {
  /** null si no hay proveedor configurado (sin clave). */
  readonly locutor: () => Locutor | null;
  readonly matriz: Matriz;
  readonly log: (mensaje: string) => void;
  readonly timeoutMs?: number;
}

const SIN_CACHE = { "cache-control": "no-store" };

/**
 * Lee en voz alta la tarjeta de una ruta. Solo contenido de la matriz (R13):
 * no acepta texto del cliente, así que no sirve como TTS libre y se puede cachear.
 */
export function crearGetVoz({ locutor, matriz, log, timeoutMs = 20_000 }: DependenciasVoz) {
  // Un MP3 por ruta mientras viva el proceso: el tamaño lo acota el número de rutas.
  // Se guarda la promesa para que peticiones simultáneas compartan una sola llamada.
  const memoria = new Map<string, Promise<ArrayBuffer>>();

  return async function GET(request: Request): Promise<Response> {
    const proveedor = locutor();
    if (!proveedor) return errorJson("La lectura en voz alta del servidor no está disponible.", 501, SIN_CACHE);

    const url = new URL(request.url);
    const id = url.searchParams.get("ruta");
    if (!id) return errorJson("Falta el parámetro 'ruta'.", 400, SIN_CACHE);

    const ruta = matriz.porId(id);
    if (!ruta) return errorJson("No conocemos esa ruta.", 404, SIN_CACHE);

    // Una sola URL por ruta: parámetros extra no crean llaves nuevas en el CDN.
    if ([...url.searchParams.keys()].length !== 1) {
      const canonica = new URL(url.pathname, url.origin);
      canonica.searchParams.set("ruta", ruta.id);
      return Response.redirect(canonica.toString(), 308);
    }

    try {
      let pendiente = memoria.get(ruta.id);
      if (!pendiente) {
        pendiente = proveedor.locutar(textoParaLeer(ruta).slice(0, MAX_TEXTO_LOCUCION), AbortSignal.timeout(timeoutMs));
        memoria.set(ruta.id, pendiente);
        // Un fallo no se guarda: el siguiente intento vuelve a llamar.
        pendiente.catch(() => memoria.delete(ruta.id));
      }
      const audio = await pendiente;
      return new Response(audio.slice(0), {
        status: 200,
        headers: {
          "content-type": "audio/mpeg",
          // El contenido solo cambia cuando se despliega una matriz nueva: un día en el CDN.
          "cache-control": "public, max-age=3600, s-maxage=86400",
        },
      });
    } catch (error) {
      log(`[voz] Falló la locución: ${tipoDeError(error)}`);
      return errorJson("No pudimos preparar el audio. Use el botón de lectura del teléfono.", 503, SIN_CACHE);
    }
  };
}
