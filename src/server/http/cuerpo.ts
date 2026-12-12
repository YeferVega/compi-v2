import "server-only";

export type CuerpoLeido =
  | { readonly ok: true; readonly bytes: Uint8Array<ArrayBuffer> }
  | { readonly ok: false; readonly motivo: "grande" | "lento" };

/**
 * Lee el cuerpo en streaming y corta en cuanto pasa `maxBytes` o tarda más de `timeoutMs`.
 * No confía en Content-Length (puede faltar o mentir con chunked): cuenta lo que llega.
 */
export async function leerCuerpoAcotado(request: Request, maxBytes: number, timeoutMs = 15_000): Promise<CuerpoLeido> {
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) return { ok: false, motivo: "grande" };
  if (!request.body) return { ok: true, bytes: new Uint8Array(0) };

  const lector = request.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const vencido = new Promise<"lento">((resolve) => {
    temporizador = setTimeout(() => resolve("lento"), timeoutMs);
  });

  try {
    for (;;) {
      const paso = await Promise.race([lector.read(), vencido]);
      if (paso === "lento") {
        void lector.cancel().catch(() => {});
        return { ok: false, motivo: "lento" };
      }
      if (paso.done) break;
      total += paso.value.byteLength;
      if (total > maxBytes) {
        void lector.cancel().catch(() => {});
        return { ok: false, motivo: "grande" };
      }
      partes.push(paso.value);
    }
  } finally {
    clearTimeout(temporizador);
  }

  const bytes = new Uint8Array(total);
  let posicion = 0;
  for (const parte of partes) {
    bytes.set(parte, posicion);
    posicion += parte.byteLength;
  }
  return { ok: true, bytes };
}
