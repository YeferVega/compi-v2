import "server-only";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { clasificadorSinIA } from "@/domain/clasificador-sin-ia";
import type { Clasificador } from "@/domain/clasificacion";
import { MATRIZ } from "@/domain/matriz";
import type { Matriz } from "@/domain/rutas";
import type { Dependencias } from "@/domain/orientar";
import {
  clasificadorConRespaldo,
  crearClasificadorClaude,
  esquemaClasificacionIA,
  type LlamarModelo,
} from "@/server/clasificador-claude";
import { BETAS, MODELO, clienteIA, iaDisponible } from "@/server/ia";

/** Llamada real a Claude con salida estructurada validada por Zod. */
export function crearLlamarClaude(matriz: Matriz): LlamarModelo {
  const formato = betaZodOutputFormat(esquemaClasificacionIA(matriz));
  return async (sistema, mensaje) => {
    const respuesta = await clienteIA().beta.messages.parse({
      model: MODELO,
      // La salida es un JSON corto; un tope bajo limita el costo por petición (abuso).
      max_tokens: 1000,
      betas: BETAS,
      fallbacks: "default",
      output_config: { effort: "low", format: formato },
      system: [{ type: "text", text: sistema, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: mensaje }],
    });
    return { stop_reason: respuesta.stop_reason, parsed_output: respuesta.parsed_output };
  };
}

/** Clasificador de producción: Claude con respaldo, o palabras clave si no hay IA. */
export function clasificadorProduccion(matriz: Matriz = MATRIZ): Clasificador {
  if (!iaDisponible()) return clasificadorSinIA(matriz);
  return clasificadorConRespaldo(crearClasificadorClaude(matriz, crearLlamarClaude(matriz)), matriz, console.error);
}

export function dependenciasOrientar(): Dependencias {
  return { clasificador: clasificadorProduccion(), matriz: MATRIZ, reloj: () => performance.now() };
}
