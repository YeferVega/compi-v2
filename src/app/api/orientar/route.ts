import { z } from "zod";
import { MAX_PREGUNTAS } from "@/domain/clasificacion";
import { orientar } from "@/domain/orientar";
import { aRespuestaPublica } from "@/domain/respuesta-publica";
import { leerCuerpoAcotado } from "@/server/http/cuerpo";
import { claveIp } from "@/server/http/limite";
import { describirError } from "@/server/ia";
import { dependenciasOrientar } from "@/server/orientacion";

/** 2 × 25 s del SDK de Claude + margen. */
export const maxDuration = 60;

const Entrada = z.object({
  texto: z.string().trim().min(3, "Cuéntenos un poco más").max(2000, "El texto es muy largo"),
  respuestas: z
    .array(
      z.object({
        pregunta: z.string().max(500),
        respuesta: z.string().trim().min(1).max(500),
      }),
    )
    .max(MAX_PREGUNTAS)
    .default([]),
});

/** Texto (2000) + 2 respuestas (2 × 1000) con holgura para JSON y UTF-8. */
const MAX_BYTES = 16 * 1024;
const DEMASIADO_GRANDE = () => Response.json({ error: "El mensaje es demasiado largo" }, { status: 413 });

export async function POST(request: Request): Promise<Response> {
  // Content-Length puede faltar (chunked) o mentir: se cuenta lo que llega y se corta a tiempo.
  const leido = await leerCuerpoAcotado(request, MAX_BYTES);
  if (!leido.ok) {
    return leido.motivo === "grande"
      ? DEMASIADO_GRANDE()
      : Response.json({ error: "La conexión está muy lenta. Intente de nuevo." }, { status: 408 });
  }

  let cuerpo: unknown;
  try {
    cuerpo = JSON.parse(new TextDecoder().decode(leido.bytes));
  } catch {
    return Response.json({ error: "El cuerpo debe ser JSON" }, { status: 400 });
  }

  const entrada = Entrada.safeParse(cuerpo);
  if (!entrada.success) {
    return Response.json({ error: entrada.error.issues[0]?.message ?? "Datos no válidos" }, { status: 400 });
  }

  try {
    return Response.json(aRespuestaPublica(await orientar(entrada.data, dependenciasOrientar(claveIp(request)))));
  } catch (error) {
    // Solo el tipo de error: nunca el relato (R6).
    console.error(`[orientar] Error inesperado: ${describirError(error)}`);
    return Response.json({ error: "No pudimos orientarle ahora. Intente de nuevo." }, { status: 500 });
  }
}
